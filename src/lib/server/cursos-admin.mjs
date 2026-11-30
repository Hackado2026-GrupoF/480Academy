import { pilotCourses } from '../fixtures/cursos-demostrativos.mjs';
import { AcademiaError } from './academia.mjs';
import { createQuestionBank, createQuestionCue, saveBankQuestion } from './bancos-preguntas.mjs';
import { publishCourse } from './edicion.mjs';
import { saveLearningSettings } from './evaluaciones.mjs';

async function requireDemoParticipant(tx, userId, role) {
  if (!userId) return;
  const { rows } = await tx.query(
    'SELECT id FROM academy.users WHERE id = $1 AND role = $2 AND pending_delete_at IS NULL FOR SHARE',
    [userId, role],
  );
  if (!rows.length) throw new AcademiaError(409, 'Una de las cuentas seleccionadas ya no está disponible para ese rol.');
}

async function addVideos(tx, course, topicId, videos) {
  for (const [index, video] of videos.entries()) {
    await tx.query(`
      INSERT INTO academy.videos (id, course_id, topic_id, title, position, src, source_url, mime,
        creator, width, height, duration_seconds, license, license_url)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [video.id, course.id, topicId, video.title, index + 1, video.src, video.sourceUrl, video.mime,
      video.creator, video.width, video.height, video.durationSeconds, video.license, video.licenseUrl]);
    const bankId = await createQuestionBank(tx, course, video.title, 'playback');
    await saveBankQuestion(tx, course, { bankId, ...video.question });
    await createQuestionCue(tx, course, { bankId, videoId: video.id, atSeconds: video.cue });
  }
}

export async function importPilotCourses(tx, actorId, { teacherId, learnerId }) {
  await requireDemoParticipant(tx, teacherId, 'teacher');
  await requireDemoParticipant(tx, learnerId, 'student');
  const installed = [];
  for (const course of pilotCourses) {
    const { rows } = await tx.query(`
      INSERT INTO academy.courses (id, kind, title, summary, body, mode)
      VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING RETURNING id`,
    [course.id, course.kind, course.title, course.summary, course.body, course.mode ?? 'fixed']);
    if (!rows.length) continue;

    await tx.query(`
      INSERT INTO academy.teaching_assignments (user_id, course_id)
      SELECT id, $1 FROM academy.users WHERE id IN ($2, $3)`, [course.id, actorId, teacherId || null]);
    if (learnerId) {
      await tx.query('INSERT INTO academy.read_grants (user_id, course_id) VALUES ($1,$2)', [learnerId, course.id]);
    }

    if (course.kind === 'flat') {
      await addVideos(tx, course, null, course.videos);
    } else {
      for (const [index, topic] of course.topics.entries()) {
        await tx.query('INSERT INTO academy.topics (id, course_id, title, position) VALUES ($1,$2,$3,$4)',
          [topic.id, course.id, topic.title, index + 1]);
        await addVideos(tx, course, topic.id, topic.videos);
      }
    }
    const bankId = await createQuestionBank(tx, course, 'Solo evaluaciones', 'assessments');
    await saveBankQuestion(tx, course, { bankId, ...course.assessment });
    await saveLearningSettings(tx, course.id, {
      revision: 0, initialEnabled: true, initialDifficulty: 1, finalDifficulty: 3,
      finalAttempts: 2, minimumScore: 70, certificateRule: course.certificateRule ?? 'final', comparable: true,
    });
    await publishCourse(tx, course);
    installed.push(course.id);
  }
  return installed;
}

async function deletionTarget(tx, courseId, lock = false) {
  const { rows: [course] } = await tx.query(
    'SELECT id, title, kind, created_at::text AS stamp FROM academy.courses WHERE id = $1' + (lock ? ' FOR UPDATE' : ''),
    [courseId],
  );
  if (!course) throw new AcademiaError(404, 'Curso no disponible.');
  if (course.kind === 'welcome') throw new AcademiaError(409, 'La bienvenida es necesaria para el alta de cuentas.');
  return course;
}

export async function reviewCourseDeletion(tx, courseId) {
  const { id, title, stamp } = await deletionTarget(tx, courseId);
  const { rows: [counts] } = await tx.query(`
    SELECT (SELECT count(*)::integer FROM academy.videos WHERE course_id = $1) AS videos,
           (SELECT count(*)::integer FROM academy.read_grants WHERE course_id = $1 AND revoked_at IS NULL) AS readers,
           (SELECT count(*)::integer FROM academy.assessment_attempts WHERE course_id = $1) AS attempts,
           (SELECT count(*)::integer FROM academy.certificates WHERE course_id = $1) AS certificates`, [id]);
  return { id, title, stamp, ...counts };
}

// Course-owned rows with a direct course_id, in foreign-key order.
const courseTables = [
  'forum_edits', 'forum_replies', 'forum_posts', 'forum_observations',
  'video_question_cues', 'video_question_banks', 'videos', 'topics',
  'certificates', 'assessment_attempts', 'assessment_comparisons', 'assessment_versions',
  'course_learning_settings', 'initial_assessment_closures',
  'learning_reports', 'learning_model_versions', 'learning_events', 'course_observations',
  'course_report_notices', 'course_report_settings', 'course_pattern_runs', 'course_ai_forum_settings', 'course_ai_models',
  'course_visits', 'read_grants', 'teaching_assignments',
];

export async function deleteCourse(tx, courseId, { confirmation, stamp }) {
  const course = await deletionTarget(tx, courseId, true);
  if (course.stamp !== stamp) throw new AcademiaError(409, 'Vuelve a revisar el curso antes de eliminarlo.');
  if (confirmation !== course.id) throw new AcademiaError(400, 'Escribe el identificador del curso para confirmar.');

  await tx.query(`
    DELETE FROM academy.reputation_sources WHERE
      (kind = 'video_question' AND source_id IN (
        SELECT a.id FROM academy.video_question_appearances a JOIN academy.videos v ON v.id = a.video_id
        WHERE v.course_id = $1))
      OR (kind = 'forum_rating' AND source_id IN (SELECT id FROM academy.forum_replies WHERE course_id = $1))
      OR (kind = 'forum_first_bonus' AND source_id IN (SELECT id FROM academy.forum_posts WHERE course_id = $1))`, [course.id]);

  const ownedVideos = 'SELECT id FROM academy.videos WHERE course_id = $1';
  const ownedThreads = 'SELECT id FROM academy.forum_posts WHERE course_id = $1';
  const ownedBanks = 'SELECT id FROM academy.video_question_banks WHERE course_id = $1';
  await tx.query(`DELETE FROM academy.question_answers WHERE question_id IN
    (SELECT id FROM academy.questions WHERE video_id IN (${ownedVideos}))`, [course.id]);
  for (const table of ['questions', 'video_progress', 'video_observation_batches', 'video_question_appearances']) {
    await tx.query(`DELETE FROM academy.${table} WHERE video_id IN (${ownedVideos})`, [course.id]);
  }
  for (const table of ['forum_poll_votes', 'forum_poll_options', 'forum_read_positions']) {
    await tx.query(`DELETE FROM academy.${table} WHERE thread_id IN (${ownedThreads})`, [course.id]);
  }
  await tx.query(`DELETE FROM academy.video_bank_question_versions WHERE question_id IN
    (SELECT id FROM academy.video_bank_questions WHERE bank_id IN (${ownedBanks}))`, [course.id]);
  for (const table of ['video_bank_questions', 'generated_question_batches']) {
    await tx.query(`DELETE FROM academy.${table} WHERE bank_id IN (${ownedBanks})`, [course.id]);
  }
  for (const table of courseTables) {
    await tx.query(`DELETE FROM academy.${table} WHERE course_id = $1`, [course.id]);
  }
  await tx.query('DELETE FROM academy.courses WHERE id = $1', [course.id]);
  return course.title;
}
