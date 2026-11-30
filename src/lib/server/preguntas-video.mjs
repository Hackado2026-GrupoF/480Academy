import { randomUUID } from 'node:crypto';
import { AcademiaError } from './academia.mjs';
import { getAnalyticsSubject } from './observaciones.mjs';
import { setReputationSource } from './reputacion.mjs';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
const videoPointCap = 3;

export async function startVideoQuestion(tx, userId, video, { cueId, requestId }) {
  if (typeof cueId !== 'string' || cueId.length > 240 || typeof requestId !== 'string' || !uuid.test(requestId)) {
    throw new AcademiaError(400, 'Punto de aparición no válido.');
  }
  const subjectId = await getAnalyticsSubject(tx, userId);
  const find = () => tx.query(
    `SELECT a.id, a.video_id, a.cue_id, v.prompt, v.options
       FROM academy.video_question_appearances a
       JOIN academy.video_bank_question_versions v ON v.question_id = a.question_id AND v.version = a.version
      WHERE a.subject_id = $1 AND a.request_id = $2`, [subjectId, requestId],
  );
  let { rows: [appearance] } = await find();
  if (!appearance) {
    await tx.query(
      `INSERT INTO academy.video_question_appearances (id, subject_id, request_id, video_id, cue_id, question_id, version)
       SELECT $1, $2, $3, $4, c.id, q.id, q.version
         FROM academy.video_question_cues c
         JOIN academy.video_question_banks b ON b.id = c.bank_id AND b.usage = 'playback'
         JOIN academy.video_bank_questions q ON q.bank_id = c.bank_id AND q.archived_at IS NULL
         JOIN academy.video_bank_question_versions v ON v.question_id = q.id AND v.version = q.version AND v.reviewed
        WHERE c.id = $5 AND c.course_id = $6 AND (c.video_id = $4 OR c.topic_id = $7)
          AND c.archived_at IS NULL AND c.at_seconds < $8
        ORDER BY random() LIMIT 1 ON CONFLICT (subject_id, request_id) DO NOTHING`,
      [randomUUID(), subjectId, requestId, video.id, cueId, video.courseId, video.topicId, video.durationSeconds],
    );
    ({ rows: [appearance] } = await find());
  }
  if (!appearance || appearance.video_id !== video.id || appearance.cue_id !== cueId) {
    throw new AcademiaError(404, 'Ya no hay preguntas disponibles en este punto.');
  }
  return { id: appearance.id, prompt: appearance.prompt,
    options: appearance.options.map(({ id, text }) => ({ id, text })) };
}

export async function answerVideoQuestion(tx, userId, video, { appearanceId, optionId }) {
  if (typeof appearanceId !== 'string' || !uuid.test(appearanceId) || typeof optionId !== 'string') {
    throw new AcademiaError(400, 'Selecciona una opción válida para la pregunta.');
  }
  const subjectId = await getAnalyticsSubject(tx, userId);
  // The cap needs to serialize different appearances of the same video too.
  await tx.query('SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext($2::text))', [subjectId, video.id]);
  const { rows: [appearance] } = await tx.query(
    `SELECT a.correct, a.points, v.options, v.correct_option_id, v.feedback
       FROM academy.video_question_appearances a
       JOIN academy.video_bank_question_versions v ON v.question_id = a.question_id AND v.version = a.version
      WHERE a.id = $1 AND a.subject_id = $2 AND a.video_id = $3 FOR UPDATE OF a`, [appearanceId, subjectId, video.id],
  );
  if (!appearance) throw new AcademiaError(404, 'Pregunta no disponible.');
  if (!appearance.options.some((option) => option.id === optionId)) {
    throw new AcademiaError(400, 'La opción no está disponible.');
  }
  if (appearance.correct !== null) {
    return { correct: appearance.correct, feedback: appearance.feedback, points: appearance.points };
  }

  const correct = optionId === appearance.correct_option_id;
  let points = 0;
  if (correct) {
    const { rows: [earned] } = await tx.query(
      `SELECT count(*)::integer AS points FROM academy.video_question_appearances
        WHERE subject_id = $1 AND video_id = $2 AND points = 1`, [subjectId, video.id],
    );
    if (earned.points < videoPointCap) {
      await setReputationSource(tx, { userId, kind: 'video_question', sourceId: appearanceId, points: 1 });
      points = 1;
    }
  }
  await tx.query(
    `UPDATE academy.video_question_appearances SET option_id = $2, correct = $3, points = $4, answered_at = now()
      WHERE id = $1`, [appearanceId, optionId, correct, points],
  );
  return { correct, feedback: appearance.feedback, points };
}
