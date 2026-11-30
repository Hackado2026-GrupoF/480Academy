import { getCourseProgress } from '$lib/server/progreso.mjs';
import { loadAuthorized } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) =>
    academia.withCourseAccess(user.id, event.params.courseId, 'read', async (tx, course) => ({
      course,
      progress: await getCourseProgress(tx, course.id, user.id),
    })));
}
