import { getCourseLearnerSelection, getCourseProgress } from '$lib/server/progreso.mjs';
import { loadAuthorized } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) =>
    academia.withCourseAccess(user.id, event.params.courseId, 'edit', async (tx, course) => {
      const { learners, learner } = await getCourseLearnerSelection(tx, course, event.url.searchParams.get('alumno'));
      return {
        course,
        learners,
        learner,
        progress: learner ? await getCourseProgress(tx, course.id, learner.id) : null,
      };
    }));
}
