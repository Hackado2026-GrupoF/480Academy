import { getAssessmentEditor, saveLearningSettings } from '$lib/server/evaluaciones.mjs';
import { field, loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) =>
    academia.withCourseAccess(user.id, event.params.courseId, 'edit', getAssessmentEditor));
}

function integer(value) {
  return /^\d{1,9}$/.test(value) ? Number(value) : null;
}

export const actions = {
  save: withForm(async (event, form) => {
    const user = requireUser(event);
    const { courseId } = event.params;
    const input = {
      revision: integer(field(form, 'revision')),
      initialEnabled: field(form, 'initialEnabled') === 'yes',
      initialDifficulty: integer(field(form, 'initialDifficulty')),
      finalDifficulty: integer(field(form, 'finalDifficulty')),
      finalAttempts: integer(field(form, 'finalAttempts')),
      minimumScore: integer(field(form, 'minimumScore')),
      certificateRule: field(form, 'certificateRule'),
      comparable: field(form, 'comparable') === 'yes',
    };
    await event.locals.academia.withCourseAccess(user.id, courseId, 'edit',
      (tx) => saveLearningSettings(tx, courseId, input));
    return { message: 'Configuración y evaluaciones guardadas.' };
  }),
};
