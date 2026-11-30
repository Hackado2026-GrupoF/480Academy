import { getDatabase } from '$lib/server/database.mjs';
import { generateCourseReports } from '$lib/server/analitica.mjs';
import { markAlertReviewed, processForumQueue, processReportQueue, saveForumSchedule, saveReportSchedule, teacherIntegrationView } from '$lib/server/tareas-p2.mjs';
import { field, loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) => academia.withCourseAccess(user.id, event.params.courseId, 'edit',
    async (tx, course) => ({ course, ...await teacherIntegrationView(tx, course.id, user.id) })));
}

function teacherAction(write) {
  return withForm(async (event, form) => {
    const user = requireUser(event);
    return event.locals.academia.withCourseAccess(user.id, event.params.courseId, 'edit', (tx, course) => write(tx, course.id, user.id, form));
  });
}

export const actions = {
  forum: teacherAction(async (tx, courseId, _teacherId, form) => {
    await saveForumSchedule(tx, courseId, { enabled: field(form, 'enabled') === 'yes', minutes: Number(field(form, 'minutes')) });
    return { message: 'Configuración del foro guardada.' };
  }),
  reports: teacherAction(async (tx, courseId, teacherId, form) => {
    await saveReportSchedule(tx, courseId, teacherId, { enabled: field(form, 'enabled') === 'yes', weeks: Number(field(form, 'weeks')) });
    return { message: 'Periodicidad guardada.' };
  }),
  review: teacherAction(async (tx, courseId, _teacherId, form) => {
    await markAlertReviewed(tx, courseId, field(form, 'key'));
    return { message: 'Alerta revisada.' };
  }),
  pending: withForm(async (event) => {
    const { id: actorId } = requireUser(event);
    const courseId = event.params.courseId;
    const mode = (await event.locals.academia.withCourseAccess(actorId, courseId, 'edit', () => true));
    if (mode) {
      const db = getDatabase();
      const forum = await processForumQueue(db, { courseId, actorId });
      const reports = await processReportQueue(db, generateCourseReports, { courseId, actorId, manual: true });
      return { message: `${forum} intervenciones o alertas y ${reports} avisos de seguimiento generados.` };
    }
  }),
};
