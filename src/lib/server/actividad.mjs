import { AcademiaError } from './academia.mjs';
import { getAnalyticsSubject } from './observaciones.mjs';

function mergeRanges(stored, observed) {
  const merged = [];
  const sorted = [...stored, ...observed].map(([from, to]) => [from, to]).sort((a, b) => a[0] - b[0]);
  for (const interval of sorted) {
    const last = merged.at(-1);
    if (!last || interval[0] > last[1]) merged.push(interval);
    else last[1] = Math.max(last[1], interval[1]);
  }
  return merged;
}

function progressInput(input, duration) {
  const { resumeSeconds, intervals, started, ended } = input;
  if (!Number.isFinite(resumeSeconds) || resumeSeconds < 0 || !Array.isArray(intervals) || intervals.length > 64 ||
      (started !== undefined && typeof started !== 'boolean') || typeof ended !== 'boolean') {
    throw new AcademiaError(400, 'El progreso recibido no es válido.');
  }
  const ranges = [];
  for (const interval of intervals) {
    if (!Array.isArray(interval) || interval.length !== 2 ||
        !interval.every(Number.isFinite) || interval[0] < 0 || interval[1] <= interval[0]) {
      throw new AcademiaError(400, 'El intervalo de reproducción no es válido.');
    }
    if (interval[0] < duration) ranges.push([interval[0], Math.min(interval[1], duration)]);
  }
  return { resumeSeconds: Math.min(resumeSeconds, duration), ranges, started: started === true, ended };
}

function observationInput(batch, duration) {
  const validId = typeof batch?.id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu.test(batch.id);
  if (!validId) throw new AcademiaError(400, 'Observación de vídeo no válida.');
  const { pauses, seeks, replays, rates, visibleSeconds, hiddenSeconds, idleSeconds } = batch;
  if (![pauses, seeks, replays].every((count) => Number.isInteger(count) && count >= 0 && count <= 600) ||
      !Array.isArray(rates) || rates.length > 12 || !rates.every((rate) => Number.isFinite(rate) && rate > 0 && rate <= 16) ||
      ![visibleSeconds, hiddenSeconds, idleSeconds].every((seconds) => Number.isFinite(seconds) && seconds >= 0 && seconds <= 300) ||
      idleSeconds > visibleSeconds) {
    throw new AcademiaError(400, 'Observación de vídeo no válida.');
  }
  const { resumeSeconds, ranges, started, ended } = progressInput(batch, duration);
  return { resumeSeconds, intervals: ranges, started, ended, pauses, seeks, replays,
    rates: [...new Set(rates)], visibleSeconds, hiddenSeconds, idleSeconds };
}

async function saveObservations(tx, userId, video, batches) {
  if (batches === undefined) return;
  if (!Array.isArray(batches) || batches.length > 8) throw new AcademiaError(400, 'Observaciones de vídeo no válidas.');
  if (!batches.length) return;
  const subject = await getAnalyticsSubject(tx, userId);
  for (const batch of batches) {
    const observation = observationInput(batch, video.durationSeconds);
    await tx.query(
      `INSERT INTO academy.video_observation_batches (subject_id, video_id, batch_id, observation)
       VALUES ($1,$2,$3,$4::jsonb) ON CONFLICT DO NOTHING`, [subject, video.id, batch.id, JSON.stringify(observation)],
    );
  }
}

async function lockProgress(tx, userId, videoId, revision) {
  await tx.query(
    'INSERT INTO academy.video_progress (user_id, video_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [userId, videoId],
  );
  const { rows: [current] } = await tx.query(
    `SELECT seen, seen_origin, intervals, seen_intervals, revision
       FROM academy.video_progress WHERE user_id = $1 AND video_id = $2 FOR UPDATE`,
    [userId, videoId],
  );
  if (!Number.isInteger(revision) || current.revision !== revision) {
    throw new AcademiaError(409, 'El estado del vídeo cambió en otra sesión. Vuelve a abrirlo.');
  }
  return current;
}

export async function saveProgress(tx, userId, video, input) {
  const { resumeSeconds, ranges, started, ended } = progressInput(input, video.durationSeconds);
  const current = await lockProgress(tx, userId, video.id, input.revision);
  const history = mergeRanges(current.intervals, ranges);
  const seenRanges = mergeRanges(current.seen_intervals, ranges);
  const covered = seenRanges.reduce((total, [from, to]) => total + to - from, 0);
  const autoSeen = !current.seen && ended && covered >= video.durationSeconds * 0.9;
  const { rows: [result] } = await tx.query(
    `UPDATE academy.video_progress
        SET resume_seconds = $3, intervals = $4::jsonb, seen_intervals = $5::jsonb,
            last_started_at = CASE WHEN $6 THEN now() ELSE last_started_at END,
            seen = $7, seen_origin = $8, updated_at = now(),
            seen_changed_at = CASE WHEN $9 THEN now() ELSE seen_changed_at END
      WHERE user_id = $1 AND video_id = $2
      RETURNING resume_seconds AS "resumeSeconds", seen, seen_origin AS "seenOrigin", revision`,
    [userId, video.id, resumeSeconds, JSON.stringify(history), JSON.stringify(seenRanges),
      started, current.seen || autoSeen, autoSeen ? 'automatic' : current.seen_origin, autoSeen],
  );
  await saveObservations(tx, userId, video, input.observations);
  return result;
}

export async function saveSeen(tx, userId, videoId, { seen, revision }) {
  if (typeof seen !== 'boolean') throw new AcademiaError(400, 'Indica si el vídeo está visto.');
  await lockProgress(tx, userId, videoId, revision);
  const { rows: [result] } = await tx.query(
    `UPDATE academy.video_progress
        SET seen = $3, seen_origin = 'manual', seen_changed_at = now(), updated_at = now(),
            seen_intervals = CASE WHEN $3 THEN seen_intervals ELSE '[]'::jsonb END,
            revision = revision + 1
      WHERE user_id = $1 AND video_id = $2
      RETURNING resume_seconds AS "resumeSeconds", seen, seen_origin AS "seenOrigin", revision`,
    [userId, videoId, seen],
  );
  return result;
}

export async function saveQuestionsPreference(tx, userId, enabled) {
  if (typeof enabled !== 'boolean') throw new AcademiaError(400, 'La preferencia debe estar activada o desactivada.');
  await tx.query(
    `INSERT INTO academy.question_preferences (user_id, enabled) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET enabled = EXCLUDED.enabled`,
    [userId, enabled],
  );
  return { questionsEnabled: enabled };
}

export async function answerQuestion(tx, userId, videoId, { questionId, optionId }) {
  if (typeof questionId !== 'string' || typeof optionId !== 'string') {
    throw new AcademiaError(400, 'Selecciona una opción de la pregunta.');
  }
  const { rows: [question] } = await tx.query(
    'SELECT options, correct_option_id, feedback FROM academy.questions WHERE id = $1 AND video_id = $2',
    [questionId, videoId],
  );
  if (!question) throw new AcademiaError(404, 'Pregunta no encontrada.');
  if (!question.options.some((option) => option.id === optionId)) {
    throw new AcademiaError(400, 'La opción no está disponible.');
  }
  await tx.query(
    `INSERT INTO academy.question_answers (user_id, question_id, option_id) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, question_id) DO NOTHING`,
    [userId, questionId, optionId],
  );
  const { rows: [answer] } = await tx.query(
    'SELECT option_id FROM academy.question_answers WHERE user_id = $1 AND question_id = $2',
    [userId, questionId],
  );
  return { correct: answer.option_id === question.correct_option_id, feedback: question.feedback };
}
