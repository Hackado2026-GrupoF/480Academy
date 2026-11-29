import { getAssessmentEditor, saveAssessment } from '$lib/server/evaluaciones.mjs';
import { field, loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) =>
    academia.withCourseAccess(user.id, event.params.courseId, 'edit', getAssessmentEditor));
}

function integer(value) {
  return /^\d{1,3}$/.test(value) ? Number(value) : null;
}

export const actions = {
  save: withForm(async (event, form) => {
    const user = requireUser(event);
    const { courseId } = event.params;
    const input = {
      kind: field(form, 'kind'),
      versionId: field(form, 'versionId'),
      threshold: integer(field(form, 'threshold')),
      questions: form.getAll('prompt').map((prompt, index) => ({
        prompt,
        options: form.getAll(`options-${index}`),
        correct: integer(field(form, `correct-${index}`)),
      })),
    };
    await event.locals.academia.withCourseAccess(user.id, courseId, 'edit',
      (tx) => saveAssessment(tx, courseId, input));
    return { message: input.questions.length ? 'Evaluación guardada.' : 'Evaluación retirada.' };
  }),
};
