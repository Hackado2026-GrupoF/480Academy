import { randomUUID } from 'node:crypto';
import { AcademiaError } from './academia.mjs';

function text(value, min, max, message) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (clean.length < min || clean.length > max) throw new AcademiaError(400, message);
  return clean;
}

async function requireBank(tx, courseId, bankId) {
  const { rows } = await tx.query(
    'SELECT id FROM academy.video_question_banks WHERE id = $1 AND course_id = $2', [bankId, courseId],
  );
  if (!rows.length) throw new AcademiaError(404, 'Banco de preguntas no disponible.');
}

export async function questionEditor(tx, course) {
  const { rows: banks } = await tx.query(
    'SELECT id, name FROM academy.video_question_banks WHERE course_id = $1 ORDER BY name, id', [course.id],
  );
  const { rows: questions } = await tx.query(
    `SELECT q.id, q.bank_id AS "bankId", q.version, v.prompt, v.options,
            v.correct_option_id AS "correctOptionId", v.feedback
       FROM academy.video_bank_questions q
       JOIN academy.video_question_banks b ON b.id = q.bank_id
       JOIN academy.video_bank_question_versions v ON v.question_id = q.id AND v.version = q.version
      WHERE b.course_id = $1 AND q.archived_at IS NULL
      ORDER BY q.id`, [course.id],
  );
  const { rows: cues } = await tx.query(
    `SELECT c.id, c.bank_id AS "bankId", c.at_seconds AS "atSeconds", c.every_seconds AS "everySeconds",
            c.segment_start_seconds AS "segmentStart", c.segment_end_seconds AS "segmentEnd",
            coalesce(v.title, t.title) AS target, c.video_id AS "videoId", c.topic_id AS "topicId"
       FROM academy.video_question_cues c
       LEFT JOIN academy.videos v ON v.id = c.video_id
       LEFT JOIN academy.topics t ON t.id = c.topic_id
      WHERE c.course_id = $1 AND c.archived_at IS NULL
      ORDER BY target, c.at_seconds, c.id`, [course.id],
  );
  const { rows: videos } = await tx.query(
    'SELECT id, title, duration_seconds AS "durationSeconds" FROM academy.videos WHERE course_id = $1 ORDER BY position, id',
    [course.id],
  );
  const { rows: topics } = await tx.query(
    'SELECT id, title FROM academy.topics WHERE course_id = $1 ORDER BY position, id', [course.id],
  );
  return { course, banks, questions, cues, videos, topics };
}

export async function createQuestionBank(tx, course, name) {
  const id = randomUUID();
  await tx.query('INSERT INTO academy.video_question_banks (id, course_id, name) VALUES ($1,$2,$3)',
    [id, course.id, text(name, 1, 120, 'Indica un nombre de hasta 120 caracteres para el banco.')]);
  return id;
}

export async function saveBankQuestion(tx, course, input) {
  const { bankId, questionId, expectedVersion, correct } = input;
  const prompt = text(input.prompt, 1, 500, 'Indica una pregunta de hasta 500 caracteres.');
  const feedback = text(input.feedback, 0, 500, 'El comentario puede tener hasta 500 caracteres.');
  if (!Array.isArray(input.options) || input.options.length < 2 || input.options.length > 6 ||
      !Number.isInteger(correct) || correct < 1 || correct > input.options.length) {
    throw new AcademiaError(400, 'Añade entre dos y seis opciones e indica el número de la correcta.');
  }
  const options = input.options.map((option, index) => ({
    id: String(index + 1), text: text(option, 1, 220, 'Cada opción debe tener entre 1 y 220 caracteres.'),
  }));
  if (new Set(options.map((option) => option.text.toLowerCase())).size !== options.length) {
    throw new AcademiaError(400, 'Las opciones deben ser distintas.');
  }
  await requireBank(tx, course.id, bankId);

  const id = questionId || randomUUID();
  let version = 1;
  if (questionId) {
    const { rows: [updated] } = await tx.query(
      `UPDATE academy.video_bank_questions SET version = version + 1
        WHERE id = $1 AND bank_id = $2 AND archived_at IS NULL AND version = $3
        RETURNING version`, [id, bankId, Number.isInteger(expectedVersion) ? expectedVersion : 0],
    );
    if (!updated) throw new AcademiaError(409, 'La pregunta ha cambiado. Actualiza la página para volver a editarla.');
    version = updated.version;
  } else {
    await tx.query('INSERT INTO academy.video_bank_questions (id, bank_id) VALUES ($1,$2)', [id, bankId]);
  }
  await tx.query(
    `INSERT INTO academy.video_bank_question_versions (question_id, version, prompt, options, correct_option_id, feedback)
     VALUES ($1,$2,$3,$4::jsonb,$5,$6)`, [id, version, prompt, JSON.stringify(options), String(correct), feedback],
  );
  return id;
}

export async function archiveBankQuestion(tx, course, questionId, expectedVersion) {
  const { rows: [updated] } = await tx.query(
    `UPDATE academy.video_bank_questions q SET archived_at = coalesce(q.archived_at, now())
       FROM academy.video_question_banks b
      WHERE b.course_id = $1 AND b.id = q.bank_id AND q.id = $2 AND q.version = $3
      RETURNING q.id`, [course.id, questionId, Number.isInteger(expectedVersion) ? expectedVersion : 0],
  );
  if (!updated) throw new AcademiaError(409, 'La pregunta ha cambiado o ya no está disponible en el curso.');
}

export async function createQuestionCue(tx, course, input) {
  const { bankId, videoId = null, topicId = null, atSeconds, everySeconds = null,
    segmentStart = null, segmentEnd = null } = input;
  if (!Number.isFinite(atSeconds) || atSeconds < 0 || Boolean(videoId) === Boolean(topicId) ||
      (everySeconds !== null && (!Number.isFinite(everySeconds) || everySeconds < 1))) {
    throw new AcademiaError(400, 'Selecciona un vídeo o tema y unos tiempos válidos.');
  }
  const { rows: [target] } = videoId
    ? await tx.query('SELECT duration_seconds FROM academy.videos WHERE id = $1 AND course_id = $2', [videoId, course.id])
    : await tx.query('SELECT id FROM academy.topics WHERE id = $1 AND course_id = $2', [topicId, course.id]);
  if (!target) throw new AcademiaError(404, 'El vídeo o tema no pertenece al curso.');
  if (videoId && atSeconds >= target.duration_seconds) {
    throw new AcademiaError(400, 'El punto de aparición debe quedar antes del final del vídeo.');
  }
  if ((segmentStart !== null || segmentEnd !== null) && (
    !videoId || !Number.isFinite(segmentStart) || !Number.isFinite(segmentEnd) ||
    segmentStart < 0 || segmentEnd > target.duration_seconds || atSeconds < segmentStart || atSeconds >= segmentEnd
  )) {
    throw new AcademiaError(400, 'El segmento debe incluir el instante de aparición y estar dentro del vídeo.');
  }
  await requireBank(tx, course.id, bankId);
  const id = randomUUID();
  await tx.query(
    `INSERT INTO academy.video_question_cues (id, course_id, bank_id, video_id, topic_id, at_seconds,
       every_seconds, segment_start_seconds, segment_end_seconds) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id, course.id, bankId, videoId, topicId, atSeconds, everySeconds, segmentStart, segmentEnd],
  );
  return id;
}

export async function archiveQuestionCue(tx, course, cueId) {
  const { rows } = await tx.query(
    `UPDATE academy.video_question_cues SET archived_at = coalesce(archived_at, now())
      WHERE id = $1 AND course_id = $2 RETURNING id`, [cueId, course.id],
  );
  if (!rows.length) throw new AcademiaError(404, 'Punto de aparición no disponible.');
}

export async function videoQuestionCues(tx, video) {
  const { rows } = await tx.query(
    `SELECT c.id, c.at_seconds AS "atSeconds", c.every_seconds AS "everySeconds",
            least(coalesce(c.segment_end_seconds, $4), $4) AS "untilSeconds"
       FROM academy.video_question_cues c
      WHERE c.course_id = $1 AND (c.video_id = $2 OR c.topic_id = $3)
        AND c.archived_at IS NULL AND c.at_seconds < $4
        AND EXISTS (SELECT 1 FROM academy.video_bank_questions q WHERE q.bank_id = c.bank_id AND q.archived_at IS NULL)
      ORDER BY c.at_seconds, c.id`, [video.courseId, video.id, video.topicId, video.durationSeconds],
  );
  return rows;
}
