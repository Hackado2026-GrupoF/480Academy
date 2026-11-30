import { getLearnerSummary } from '$lib/server/analitica.mjs';
import { getCourseLearnerSelection } from '$lib/server/progreso.mjs';
import { loadAuthorized } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) =>
    academia.withCourseAccess(user.id, event.params.courseId, 'edit', async (tx, course) => {
      const { learners, learner } = await getCourseLearnerSelection(tx, course, event.url.searchParams.get('alumno'));
      const cutoff = event.url.searchParams.get('corte') ?? undefined;
      return {
        course,
        learners,
        learner,
        summary: learner ? await getLearnerSummary(tx, course.id, learner.id, { cutoff }) : null,
        cutoff,
      };
    }));
}
