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
    SELECT id, version, questions, pass_percent, source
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
  return publishVersion(tx, courseId, kind, previous, cleaned, passPercent, 'manual');
}

async function publishVersion(tx, courseId, kind, previous, questions, passPercent, source) {
  const id = randomUUID();
  await tx.query(`
    INSERT INTO academy.assessment_versions (id, course_id, kind, version, questions, pass_percent, source)
    VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)`,
  [id, courseId, kind, (previous?.version ?? 0) + 1, JSON.stringify(questions), passPercent, source]);
  return id;
}

async function learningSettings(tx, courseId) {
  const { rows: [settings] } = await tx.query(
    'SELECT * FROM academy.course_learning_settings WHERE course_id = $1', [courseId],
  );
  return settings;
}

async function poolQuestions(tx, courseId) {
  const { rows } = await tx.query(`
    SELECT q.id, q.version, v.difficulty, v.competency, v.prompt, v.options, v.correct_option_id
    FROM academy.video_bank_questions q
    JOIN academy.video_question_banks b ON b.id = q.bank_id
    JOIN academy.video_bank_question_versions v ON v.question_id = q.id AND v.version = q.version
    WHERE b.course_id = $1 AND q.archived_at IS NULL AND v.reviewed
    ORDER BY v.difficulty, q.id`, [courseId]);
  return rows.map(({ id, version, difficulty, competency, prompt, options, correct_option_id: correctId }) => ({
    questionId: id, questionVersion: version, difficulty, competency, prompt,
    options: options.map(({ text }) => text), correct: options.findIndex(({ id: optionId }) => optionId === correctId),
  })).filter(({ correct }) => correct >= 0);
}

function selectQuestions(pool, maxDifficulty) {
  return pool.filter(({ difficulty }) => difficulty <= maxDifficulty).slice(0, limits.questions);
}

const between = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export async function saveLearningSettings(tx, courseId, input) {
  const { revision, initialEnabled, initialDifficulty, finalDifficulty, finalAttempts, minimumScore,
    certificateRule, comparable } = input;
  if (!between(initialDifficulty, 1, 5) || !between(finalDifficulty, 1, 5) || !between(finalAttempts, 1, 10) ||
      !between(minimumScore, 0, 100) || !['none', 'videos', 'final'].includes(certificateRule)) {
    throw new AcademiaError(400, 'Revisa la dificultad, los intentos y los requisitos del certificado.');
  }
  const previous = await learningSettings(tx, courseId);
  if (revision !== (previous?.revision ?? 0)) throw new AcademiaError(409, 'El curso ya tiene una configuración más reciente.');

  const pool = await poolQuestions(tx, courseId);
  const initialQuestions = initialEnabled ? selectQuestions(pool, initialDifficulty) : [];
  const finalQuestions = selectQuestions(pool, finalDifficulty);
  if (initialEnabled && !initialQuestions.length) {
    throw new AcademiaError(400, 'Añade preguntas de la dificultad indicada antes de activar el test inicial.');
  }
  if (certificateRule === 'final' && !finalQuestions.length) {
    throw new AcademiaError(400, 'El requisito de nota necesita preguntas disponibles para el test final.');
  }
  if (comparable && (!initialQuestions.length || !finalQuestions.length)) {
    throw new AcademiaError(400, 'Para comparar resultados, publica preguntas en las dos evaluaciones.');
  }

  const initialId = await publishVersion(tx, courseId, 'initial', await currentVersion(tx, courseId, 'initial'),
    initialQuestions, null, 'pool');
  const finalId = await publishVersion(tx, courseId, 'final', await currentVersion(tx, courseId, 'final'),
    finalQuestions, minimumScore, 'pool');
  if (comparable) await tx.query(`
    INSERT INTO academy.assessment_comparisons (course_id, initial_version_id, final_version_id) VALUES ($1, $2, $3)`,
  [courseId, initialId, finalId]);
  await tx.query(`
    INSERT INTO academy.course_learning_settings
      (course_id, revision, initial_enabled, initial_max_difficulty, final_max_difficulty,
       final_attempt_limit, final_min_score, certificate_rule)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    ON CONFLICT (course_id) DO UPDATE SET revision = excluded.revision, initial_enabled = excluded.initial_enabled,
      initial_max_difficulty = excluded.initial_max_difficulty, final_max_difficulty = excluded.final_max_difficulty,
      final_attempt_limit = excluded.final_attempt_limit, final_min_score = excluded.final_min_score,
      certificate_rule = excluded.certificate_rule`,
  [courseId, revision + 1, initialEnabled, initialDifficulty, finalDifficulty, finalAttempts, minimumScore, certificateRule]);
  return { initialId, finalId };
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
      v.pass_percent, v.questions, v.source
    FROM academy.assessment_attempts a
    JOIN academy.assessment_versions v ON v.id = a.version_id
    WHERE a.user_id = $1 AND a.course_id = $2
    ORDER BY a.attempt_number`, [userId, courseId]);
  const initial = rows.find((row) => row.kind === 'initial');
  const finals = rows.filter((row) => row.kind === 'final');
  const best = finals.reduce((highest, row) => !highest || row.score_bps > highest.score_bps ? row : highest, null);
  const settings = await learningSettings(tx, courseId);
  const attemptLimit = settings?.final_attempt_limit ?? finalLimit;
  let comparableFinal = null;
  if (initial && finals.length) {
    const { rows: comparisons } = await tx.query(`
      SELECT final_version_id FROM academy.assessment_comparisons WHERE course_id = $1 AND initial_version_id = $2`,
    [courseId, initial.version_id]);
    const comparableVersions = new Set(comparisons.map(({ final_version_id }) => final_version_id));
    comparableFinal = finals.find((row) => new Date(initial.created_at) <= new Date(row.created_at) &&
      comparableVersions.has(row.version_id)) ?? null;
    if (!comparableFinal && initial.source === 'manual' && best.source === 'manual' &&
        new Date(initial.created_at) <= new Date(best.created_at) && JSON.stringify(initial.questions) === JSON.stringify(best.questions)) {
      comparableFinal = best;
    }
  }
  return {
    initial: initial ? attemptView(initial) : null,
    final: {
      attempts: finals.map(attemptView),
      bestScore: best ? best.score_bps / 100 : null,
      remaining: Math.max(0, attemptLimit - finals.length),
      limit: attemptLimit,
      passed: finals.some((row) => row.passed),
    },
    improvement: comparableFinal ? (comparableFinal.score_bps - initial.score_bps) / 100 : null,
  };
}

async function initialState(tx, userId, courseId, version) {
  if (!version?.questions.length) return 'unavailable';
  const { rows: [row] } = await tx.query(`
    SELECT EXISTS (SELECT 1 FROM academy.assessment_attempts WHERE user_id = $1 AND course_id = $2 AND kind = 'initial') AS attempted,
      EXISTS (SELECT 1 FROM academy.initial_assessment_closures WHERE user_id = $1 AND course_id = $2)
        OR academy.first_unit_completed($1, $2) AS closed`, [userId, courseId]);
  if (row.attempted) return 'submitted';
  return row.closed ? 'closed' : 'available';
}

async function certificateStatus(tx, userId, courseId) {
  const { rows: [row] } = await tx.query(`
    SELECT EXISTS (SELECT 1 FROM academy.certificates WHERE user_id = $1 AND course_id = $2) AS issued`, [userId, courseId]);
  const settings = await learningSettings(tx, courseId);
  const rule = settings?.certificate_rule;
  if (!rule || rule === 'none') return row.issued ? { issued: true } : null;
  if (rule === 'videos') {
    const { rows: [videos] } = await tx.query(`
      SELECT count(*)::integer AS total, count(*) FILTER (WHERE p.seen)::integer AS seen
      FROM academy.videos v LEFT JOIN academy.video_progress p ON p.user_id = $1 AND p.video_id = v.id
      WHERE v.course_id = $2`, [userId, courseId]);
    return { issued: row.issued, rule, eligible: videos.total > 0 && videos.seen === videos.total,
      totalVideos: videos.total, seenVideos: videos.seen };
  }
  const { rows: [best] } = await tx.query(`
    SELECT id, score_bps FROM academy.assessment_attempts
    WHERE user_id = $1 AND course_id = $2 AND kind = 'final'
    ORDER BY score_bps DESC, attempt_number LIMIT 1`, [userId, courseId]);
  return { issued: row.issued, rule, minimumScore: settings.final_min_score,
    eligible: Boolean(best) && best.score_bps >= settings.final_min_score * 100,
    attemptId: best?.id ?? null };
}

export async function getLearningCourseStatus(tx, course, userId) {
  const version = await currentVersion(tx, course.id, 'initial');
  const status = await initialState(tx, userId, course.id, version);
  const certificate = await certificateStatus(tx, userId, course.id);
  if (certificate) delete certificate.attemptId;
  return { initial: status === 'unavailable' ? null : { status }, certificate };
}

async function lockLearning(tx, userId, courseId) {
  await tx.query("SELECT pg_advisory_xact_lock(hashtext('academy.assessments:' || $1), hashtext($2))", [userId, courseId]);
}

export async function solicitarCertificado(tx, userId, courseId) {
  await lockLearning(tx, userId, courseId);
  const certificate = await certificateStatus(tx, userId, courseId);
  if (certificate?.issued) return;
  if (!certificate?.eligible) throw new AcademiaError(409, 'Aún no cumples el requisito del certificado.');
  await issueCertificate(tx, { userId, courseId, attemptId: certificate.attemptId, source: certificate.rule });
}

export async function getAssessmentPage(tx, course, userId) {
  const progress = await getAssessmentProgress(tx, userId, course.id);
  const tests = {};
  const learning = await getLearningCourseStatus(tx, course, userId);
  for (const kind of kinds) {
    const version = await currentVersion(tx, course.id, kind);
    tests[kind] = version?.questions.length && (kind === 'final' || learning.initial?.status === 'available') ? {
      id: version.id,
      requestId: randomUUID(),
      threshold: version.pass_percent,
      questions: version.questions.map(({ prompt, options }) => ({ prompt, options })),
    } : null;
  }
  return { course, tests, progress, learning };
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
  const settings = await learningSettings(tx, course.id);
  const pool = await poolQuestions(tx, course.id);
  const { rows: [comparison] } = await tx.query(`
    SELECT 1 FROM academy.assessment_comparisons
    WHERE course_id = $1 AND initial_version_id = $2 AND final_version_id = $3`,
  [course.id, tests.initial.id, tests.final.id]);
  return { course, tests, limits, poolDifficulties: pool.map(({ difficulty }) => difficulty), settings: {
    revision: settings?.revision ?? 0,
    initialEnabled: settings?.initial_enabled ?? false,
    initialDifficulty: settings?.initial_max_difficulty ?? 3,
    finalDifficulty: settings?.final_max_difficulty ?? 5,
    finalAttempts: settings?.final_attempt_limit ?? finalLimit,
    minimumScore: settings?.final_min_score ?? tests.final.threshold,
    certificateRule: settings?.certificate_rule ?? 'none',
    comparable: Boolean(comparison),
  } };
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
  await lockLearning(tx, userId, courseId);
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
  if (kind === 'initial' && await initialState(tx, userId, courseId, version) === 'closed') {
    throw new AcademiaError(409, 'El test inicial se cerró al completar el primer contenido del curso.');
  }
  const options = validateAnswers(version.questions, answers);
  const { rows: [{ count }] } = await tx.query(`
    SELECT count(*)::integer AS count FROM academy.assessment_attempts
    WHERE user_id = $1 AND course_id = $2 AND kind = $3`, [userId, courseId, kind]);
  const settings = await learningSettings(tx, courseId);
  if (count >= (kind === 'initial' ? 1 : settings?.final_attempt_limit ?? finalLimit)) {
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
  if (passed && !settings) await issueCertificate(tx, { userId, courseId, attemptId });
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
