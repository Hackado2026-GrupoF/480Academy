import { getLearningCourseStatus, solicitarCertificado } from '$lib/server/evaluaciones.mjs';
import { loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, async (academia, user) => ({
    course: await academia.getCourse(user.id, event.params.courseId),
    learning: await academia.withCourseAccess(user.id, event.params.courseId, 'read',
      (tx, course) => getLearningCourseStatus(tx, course, user.id)),
  }));
}

export const actions = {
  certificate: withForm(async (event) => {
    const { id } = requireUser(event);
    const { courseId } = event.params;
    await event.locals.academia.withCourseAccess(id, courseId, 'read',
      (tx) => solicitarCertificado(tx, id, courseId));
    return { certificate: true };
  }),
};
