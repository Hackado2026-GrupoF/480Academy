import { randomUUID } from 'node:crypto';
import { AcademiaError } from './academia.mjs';
import { issueCertificate } from './certificados.mjs';

const kinds = ['initial', 'final'];
const limits = { questions: 20, options: 5, promptLength: 300, optionLength: 200 };
const thresholdDefault = 70;
const finalLimit = 2;
const requestIdPattern = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

function requireKind(kind) {
  if (!kinds.includes(kind)) throw new AcademiaError(400, 'Elige una evaluación válida.');
}

function normalizeQuestions(input) {
  if (!Array.isArray(input) || input.length > limits.questions) {
    throw new AcademiaError(400, `La evaluación admite hasta ${limits.questions} preguntas.`);
  }
  return input.map((question, index) => {
    const prompt = typeof question?.prompt === 'string' ? question.prompt.trim() : '';
    const options = Array.isArray(question?.options)
      ? question.options.map((option) => typeof option === 'string' ? option.trim() : '') : [];
    if (!prompt || prompt.length > limits.promptLength || options.length < 2 || options.length > limits.options ||
        options.some((option) => !option || option.length > limits.optionLength) ||
        new Set(options).size !== options.length || !Number.isInteger(question.correct) ||
        question.correct < 0 || question.correct >= options.length) {
      throw new AcademiaError(400, `Revisa el enunciado, las opciones y la respuesta correcta de la pregunta ${index + 1}.`);
    }
    return { prompt, options, correct: question.correct };
  });
}

async function currentVersion(tx, courseId, kind) {
  const { rows: [version] } = await tx.query(`
    SELECT id, version, questions, pass_percent
    FROM academy.assessment_versions
    WHERE course_id = $1 AND kind = $2
    ORDER BY version DESC LIMIT 1`, [courseId, kind]);
  return version;
}

export async function saveAssessment(tx, courseId, { kind, versionId, questions, threshold }) {
  requireKind(kind);
  const cleaned = normalizeQuestions(questions);
  const passPercent = kind === 'final' ? threshold : null;
  if (kind === 'final' && (!Number.isInteger(passPercent) || passPercent < 0 || passPercent > 100)) {
    throw new AcademiaError(400, 'Indica una nota mínima entera entre 0 y 100.');
  }

  const previous = await currentVersion(tx, courseId, kind);
  if ((previous?.id ?? '') !== versionId) {
    throw new AcademiaError(409, 'Hay una versión más reciente. Revisa la evaluación antes de guardar.');
  }

  const id = randomUUID();
  await tx.query(`
    INSERT INTO academy.assessment_versions (id, course_id, kind, version, questions, pass_percent)
    VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
  [id, courseId, kind, (previous?.version ?? 0) + 1, JSON.stringify(cleaned), passPercent]);
  return id;
}

function attemptView(row) {
  return {
    id: row.id,
    number: row.attempt_number,
    score: row.score_bps / 100,
    threshold: row.pass_percent,
    passed: row.passed,
    versionId: row.version_id,
    submittedAt: new Date(row.created_at).toISOString(),
  };
}

export async function getAssessmentProgress(tx, userId, courseId) {
  const { rows } = await tx.query(`
    SELECT a.id, a.kind, a.attempt_number, a.score_bps, a.passed, a.version_id, a.created_at,
      v.pass_percent, v.questions
    FROM academy.assessment_attempts a
    JOIN academy.assessment_versions v ON v.id = a.version_id
    WHERE a.user_id = $1 AND a.course_id = $2
    ORDER BY a.attempt_number`, [userId, courseId]);
  const initial = rows.find((row) => row.kind === 'initial');
  const finals = rows.filter((row) => row.kind === 'final');
  const best = finals.reduce((highest, row) => !highest || row.score_bps > highest.score_bps ? row : highest, null);
  const comparable = initial && best && new Date(initial.created_at) <= new Date(best.created_at) &&
    JSON.stringify(initial.questions) === JSON.stringify(best.questions);
  return {
    initial: initial ? attemptView(initial) : null,
    final: {
      attempts: finals.map(attemptView),
      bestScore: best ? best.score_bps / 100 : null,
      remaining: finalLimit - finals.length,
      passed: finals.some((row) => row.passed),
    },
    improvement: comparable ? (best.score_bps - initial.score_bps) / 100 : null,
  };
}

export async function getAssessmentPage(tx, course, userId) {
  const progress = await getAssessmentProgress(tx, userId, course.id);
  const tests = {};
  for (const kind of kinds) {
    const version = await currentVersion(tx, course.id, kind);
    tests[kind] = version?.questions.length ? {
      id: version.id,
      requestId: randomUUID(),
      threshold: version.pass_percent,
      questions: version.questions.map(({ prompt, options }) => ({ prompt, options })),
    } : null;
  }
  return { course, tests, progress };
}

export async function getAssessmentEditor(tx, course) {
  const tests = {};
  for (const kind of kinds) {
    const version = await currentVersion(tx, course.id, kind);
    tests[kind] = {
      id: version?.id ?? '',
      version: version?.version ?? 0,
      threshold: version?.pass_percent ?? thresholdDefault,
      questions: version?.questions ?? [],
    };
  }
  return { course, tests, limits };
}

function validateAnswers(questions, input) {
  if (!Array.isArray(input) || input.length !== questions.length || questions.some(({ options }, index) => {
    const answer = input[index];
    return !Number.isInteger(answer) || answer < 0 || answer >= options.length;
  })) {
    throw new AcademiaError(400, 'Selecciona una opción válida en cada pregunta.');
  }
  return input;
}

export async function submitAssessment(tx, userId, courseId, { kind, versionId, requestId, answers }) {
  requireKind(kind);
  if (typeof versionId !== 'string' || versionId.length < 1 || versionId.length > 100 ||
      typeof requestId !== 'string' || !requestIdPattern.test(requestId)) {
    throw new AcademiaError(400, 'Vuelve a abrir la evaluación antes de enviar tus respuestas.');
  }

  const submissionId = requestId.toLowerCase();
  // withCourseAccess holds a course read lock so the active version cannot change here.
  await tx.query("SELECT pg_advisory_xact_lock(hashtext('academy.assessments:' || $1), hashtext($2))", [userId, courseId]);
  const { rows: [existing] } = await tx.query(`
    SELECT a.*, v.pass_percent
    FROM academy.assessment_attempts a
    JOIN academy.assessment_versions v ON v.id = a.version_id
    WHERE a.user_id = $1 AND a.course_id = $2 AND a.kind = $3 AND a.request_id = $4`,
  [userId, courseId, kind, submissionId]);
  if (existing) {
    if (existing.version_id !== versionId || JSON.stringify(answers) !== JSON.stringify(existing.answers)) {
      throw new AcademiaError(409, 'Este envío ya se ha utilizado. Vuelve a abrir la evaluación.');
    }
    return attemptView(existing);
  }

  const version = await currentVersion(tx, courseId, kind);
  if (!version?.questions.length || version.id !== versionId) {
    throw new AcademiaError(409, 'La evaluación ha cambiado. Vuelve a abrirla antes de responder.');
  }
  const options = validateAnswers(version.questions, answers);
  const { rows: [{ count }] } = await tx.query(`
    SELECT count(*)::integer AS count FROM academy.assessment_attempts
    WHERE user_id = $1 AND course_id = $2 AND kind = $3`, [userId, courseId, kind]);
  if (count >= (kind === 'initial' ? 1 : finalLimit)) {
    throw new AcademiaError(409, 'Ya has utilizado los intentos de esta evaluación.');
  }

  const correct = version.questions.filter((question, index) => question.correct === options[index]).length;
  const passed = kind === 'final' ? correct * 100 >= version.pass_percent * version.questions.length : null;
  const attemptId = randomUUID();
  const { rows: [stored] } = await tx.query(`
    INSERT INTO academy.assessment_attempts
      (id, user_id, course_id, kind, version_id, request_id, attempt_number, answers, score_bps, passed)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10) RETURNING *`,
  [attemptId, userId, courseId, kind, versionId, submissionId, count + 1,
    JSON.stringify(options), Math.round(correct * 10000 / version.questions.length), passed]);
  if (passed) await issueCertificate(tx, { userId, courseId, attemptId });
  return attemptView({ ...stored, pass_percent: version.pass_percent });
}

const demoQuestions = [
  { prompt: '¿Qué muestra el vídeo del curso?', options: ['La creación de una pintura', 'Una escultura terminada', 'El montaje de una cámara'], correct: 0 },
  { prompt: '¿Qué puedes comparar al volver a observar dos etapas?', options: ['La fecha de publicación', 'Los cambios en las formas y el color', 'El coste del equipo'], correct: 1 },
  { prompt: '¿Qué acción ayuda a revisar un detalle del proceso?', options: ['Cerrar el curso', 'Cambiar el nombre del vídeo', 'Pausar y retomar en ese punto'], correct: 2 },
  { prompt: '¿Qué describe un resultado observado?', options: ['Las formas que aparecen en el lienzo', 'Lo que piensa cada persona al mirar', 'La reacción de todos los espectadores'], correct: 0 },
];

export async function seedDemoAssessments(tx) {
  for (const kind of kinds) {
    await tx.query(`
      INSERT INTO academy.assessment_versions (id, course_id, kind, version, questions, pass_percent)
      VALUES ($1, 'pintura', $2, 1, $3::jsonb, $4) ON CONFLICT DO NOTHING`,
    [`pintura-${kind}-demo`, kind, JSON.stringify(demoQuestions), kind === 'final' ? thresholdDefault : null]);
  }
}
