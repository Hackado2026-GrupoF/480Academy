import { AcademiaError } from './academia.mjs';
import { getAssessmentProgress } from './evaluaciones.mjs';

export async function getCourseProgress(tx, courseId, learnerId) {
  const { rows: topics } = await tx.query(
    'SELECT id, title FROM academy.topics WHERE course_id = $1 ORDER BY position, id', [courseId],
  );
  const { rows } = await tx.query(
    `SELECT v.id, v.title, v.topic_id, p.seen, p.seen_origin, p.intervals
       FROM academy.videos v LEFT JOIN academy.video_progress p ON p.video_id = v.id AND p.user_id = $2
      WHERE v.course_id = $1 ORDER BY v.position, v.id`,
    [courseId, learnerId],
  );
  const videos = rows.map((row) => ({
    id: row.id,
    title: row.title,
    topicId: row.topic_id,
    seen: row.seen === true,
    seenOrigin: row.seen ? row.seen_origin : null,
    observedSeconds: Math.round((row.intervals ?? []).reduce((sum, [start, end]) => sum + end - start, 0)),
  }));
  const assessment = await getAssessmentProgress(tx, learnerId, courseId);
  const { rows: [certificate] } = await tx.query(
    'SELECT EXISTS (SELECT 1 FROM academy.certificates WHERE user_id = $1 AND course_id = $2) AS issued',
    [learnerId, courseId],
  );
  return {
    topics: topics.map((topic) => {
      const contained = videos.filter((video) => video.topicId === topic.id);
      return { ...topic, total: contained.length, seen: contained.filter((video) => video.seen).length };
    }),
    videos,
    seen: videos.filter((video) => video.seen).length,
    initialScore: assessment.initial?.score ?? null,
    finalScore: assessment.final.bestScore,
    passed: assessment.final.passed,
    improvement: assessment.improvement,
    certificateIssued: certificate.issued,
  };
}

export async function getCourseLearnerSelection(tx, course, requestedId) {
  const { rows: learners } = await tx.query(
    `SELECT u.id, u.name FROM academy.users u
      WHERE to_jsonb(u)->>'pending_delete_at' IS NULL
        AND ($2 OR EXISTS (SELECT 1 FROM academy.read_grants g
                           WHERE g.user_id = u.id AND g.course_id = $1 AND g.revoked_at IS NULL))
      ORDER BY u.name, u.id`,
    [course.id, course.kind === 'welcome'],
  );
  const learner = requestedId ? learners.find(({ id }) => id === requestedId) : null;
  if (requestedId && !learner) throw new AcademiaError(404, 'El alumno no está disponible en este curso.');
  return { learners, learner };
}
