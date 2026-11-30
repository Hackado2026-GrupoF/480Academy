import { getAssessmentPage, solicitarCertificado, submitAssessment } from '$lib/server/evaluaciones.mjs';
import { field, loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) =>
    academia.withCourseAccess(user.id, event.params.courseId, 'read',
      (tx, course) => getAssessmentPage(tx, course, user.id)));
}

export const actions = {
  submit: withForm(async (event, form) => {
    const user = requireUser(event);
    const { courseId } = event.params;
    const input = {
      kind: field(form, 'kind'),
      versionId: field(form, 'versionId'),
      requestId: field(form, 'requestId'),
      answers: form.getAll('answer').map((answer) => typeof answer === 'string' && /^[0-5]$/.test(answer)
        ? Number(answer) : null),
    };
    const attempt = await event.locals.academia.withCourseAccess(user.id, courseId, 'read',
      (tx) => submitAssessment(tx, user.id, courseId, input));
    return { attempt };
  }),
  certificate: withForm(async (event) => {
    const { id } = requireUser(event);
    const { courseId } = event.params;
    await event.locals.academia.withCourseAccess(id, courseId, 'read',
      (tx) => solicitarCertificado(tx, id, courseId));
    return { certificate: true };
  }),
};
