import { redirect } from '@sveltejs/kit';
import { pilotCourses } from '$lib/fixtures/cursos-demostrativos.mjs';
import { AcademiaError } from '$lib/server/academia.mjs';
import { getDatabase } from '$lib/server/database.mjs';
import { archiveLimit, finishAccountPurge, listAccountPurges, previewAccountPurge, requireActiveAdmin, restoreAccounts, startAccountPurge } from '$lib/server/bajas-p2.mjs';
import { createStudentBatch } from '$lib/server/cuentas-p2.mjs';
import { deleteCourse, importPilotCourses, reviewCourseDeletion } from '$lib/server/cursos-admin.mjs';
import { getMetricsOverview, lockAnalyticsForChange, previewMetricsReset, recalibrateCourse, resetMetrics } from '$lib/server/analitica.mjs';
import { askModel, listAiProviders, runPatternReview, setAiModel } from '$lib/server/ia-p2.mjs';
import { field, loadAuthorized, requireUser, toggle, withForm } from '$lib/server/rutas.js';

const metricsEnvironments = { production: 'de Producción', preview: 'de Preview', development: 'de Desarrollo' };

export function load(event) {
  return loadAuthorized(event, async (academia, user) => {
    const dashboard = await academia.getAdmin(user.id);
    const requested = event.url.searchParams.get('curso');
    const courseId = dashboard.courses.some(({ id }) => id === requested) ? requested : null;
    const operational = await getDatabase().transaction(async (tx) => {
      await requireActiveAdmin(tx, user.id);
      const metrics = await getMetricsOverview(tx, { courseId });
      const { rows: models } = await tx.query(`SELECT course_id AS "courseId", purpose, provider, model
        FROM academy.course_ai_models ORDER BY course_id, purpose`);
      const { rows: patterns } = await tx.query(`SELECT course_id AS "courseId", provider, model, state, result,
        created_at AS "createdAt" FROM academy.course_pattern_runs WHERE ($1::text IS NULL OR course_id = $1)
        ORDER BY created_at DESC LIMIT 12`, [courseId]);
      const purges = await listAccountPurges(tx, user.id);
      return { metrics, models, patterns, purges };
    });
    return {
      dashboard, courseId, ...operational, providers: listAiProviders(), verifiedEmail: user.emailVerified === true,
      metricsEnvironment: metricsEnvironments[process.env.VERCEL_ENV] ?? 'del entorno actual',
      pilotCoursesRemaining: pilotCourses.filter((course) => !dashboard.courses.some(({ id }) => id === course.id)).length,
    };
  });
}

function adminAction(submit, { analyticsWrite = false, errorField } = {}) {
  return withForm(async (event, form) => {
    const { id } = requireUser(event);
    return getDatabase().transaction(async (tx) => {
      if (analyticsWrite) await lockAnalyticsForChange(tx);
      await requireActiveAdmin(tx, id);
      return submit(tx, id, form, event);
    });
  }, { errorField });
}

function selection(form) {
  const ids = [...new Set(form.getAll('userIds'))];
  if (!ids.length || ids.length > 100 || ids.some((id) => typeof id !== 'string' || !id || id.length > 255)) {
    throw new AcademiaError(400, 'Elige de 1 a 100 cuentas de la tabla.');
  }
  return ids;
}

async function applyToSelection(ids, apply) {
  const issues = [];
  for (const id of ids) {
    try { await apply(id); }
    catch (error) {
      if (!(error instanceof AcademiaError)) throw error;
      issues.push({ id, message: error.message });
    }
  }
  return { message: `${ids.length - issues.length} de ${ids.length} cuentas actualizadas.`, issues };
}

export const actions = {
  role: withForm(async (event, form) => {
    const user = requireUser(event);
    await event.locals.academia.setRole(user.id, field(form, 'userId'), field(form, 'role'));
    return { message: 'Rol actualizado.' };
  }),
  reading: withForm(async (event, form) => {
    const user = requireUser(event);
    const enable = toggle(form, 'enable');
    await event.locals.academia.setReadGrant(user.id, field(form, 'userId'), field(form, 'courseId'), enable);
    return { message: enable ? 'Lectura concedida.' : 'Lectura revocada.' };
  }),
  teaching: withForm(async (event, form) => {
    const user = requireUser(event);
    const enable = toggle(form, 'enable');
    await event.locals.academia.setTeachingAssignment(user.id, field(form, 'userId'), field(form, 'courseId'), enable);
    return { message: enable ? 'Asignación registrada.' : 'Asignación retirada.' };
  }),
  create: withForm(async (event, form) => {
    const user = requireUser(event);
    await event.locals.academia.createCourse(user.id, {
      id: field(form, 'courseId'),
      title: field(form, 'title'),
      summary: field(form, 'summary'),
      kind: field(form, 'kind'),
    });
    return { courseMessage: 'Registro del curso creado como borrador.' };
  }, { errorField: 'courseError' }),
  assignEditor: withForm(async (event, form) => {
    const { id } = requireUser(event);
    const courseId = field(form, 'courseId');
    await event.locals.academia.setTeachingAssignment(id, id, courseId, true);
    redirect(303, '/cursos/' + encodeURIComponent(courseId) + '/editar');
  }, { errorField: 'courseError' }),
  importPilotCourses: adminAction(async (tx, actorId, form) => {
    const installed = await importPilotCourses(tx, actorId, {
      teacherId: field(form, 'teacherId'), learnerId: field(form, 'learnerId'),
    });
    return { courseMessage: installed.length === 0 ? 'El catálogo del anexo ya está disponible.' :
      `${installed.length} cursos demostrativos publicados.` };
  }, { analyticsWrite: true, errorField: 'courseError' }),
  reviewCourseDeletion: adminAction(async (tx, _id, form) => ({
    courseDeletion: await reviewCourseDeletion(tx, field(form, 'courseId')),
  }), { errorField: 'courseError' }),
  deleteCourse: adminAction(async (tx, _id, form) => {
    const title = await deleteCourse(tx, field(form, 'courseId'), {
      confirmation: field(form, 'confirmation'), stamp: field(form, 'stamp'),
    });
    return { courseMessage: `Se eliminó «${title}».` };
  }, { analyticsWrite: true, errorField: 'courseError' }),
  bulk: withForm(async (event, form) => {
    const user = requireUser(event);
    await getDatabase().transaction((tx) => requireActiveAdmin(tx, user.id));
    const ids = selection(form);
    const operation = field(form, 'operation');
    const academia = event.locals.academia;
    if (operation === 'role') return applyToSelection(ids, (id) => academia.setRole(user.id, id, field(form, 'role')));
    if (operation === 'reading' || operation === 'teaching') {
      const course = field(form, 'courseId');
      const enable = toggle(form, 'enable');
      const update = operation === 'reading' ? academia.setReadGrant : academia.setTeachingAssignment;
      return applyToSelection(ids, (id) => update(user.id, id, course, enable));
    }
    throw new AcademiaError(400, 'Selecciona un cambio de cuentas válido.');
  }),
  batch: adminAction(async (tx, _id, form) => {
    const batch = await createStudentBatch(tx, { count: Number(field(form, 'count')), batchId: field(form, 'batchId') || undefined });
    return { message: `${batch.users.length} alumnos disponibles en el lote.`, batchId: batch.batchId };
  }),
  previewPurge: adminAction(async (tx, actorId, form) => ({ purgePreview: await previewAccountPurge(tx, actorId, selection(form)) })),
  purge: withForm(async (event, form) => {
    const actor = requireUser(event);
    if (field(form, 'confirmation') !== 'BORRAR') throw new AcademiaError(400, 'Escribe BORRAR para aplicar la baja.');
    const backup = field(form, 'backup') === 'yes';
    const db = getDatabase();
    const id = await db.transaction((tx) => startAccountPurge(tx, actor, { userIds: selection(form), backup }));
    const complete = await finishAccountPurge(db, actor, id);
    return { message: complete ? 'Baja completada.' : 'La baja queda pendiente. Puedes reintentar desde el panel.' };
  }),
  retryPurge: withForm(async (event, form) => {
    const actor = requireUser(event);
    const complete = await finishAccountPurge(getDatabase(), actor, field(form, 'jobId'));
    return { message: complete ? 'Baja completada.' : 'La baja sigue pendiente.' };
  }),
  restore: adminAction(async (tx, actorId, form) => {
    const file = form.get('archive');
    if (!file || typeof file === 'string' || typeof file.text !== 'function' || file.size < 1 || file.size > archiveLimit) {
      throw new AcademiaError(400, 'Adjunta un archivo cifrado de 480Academy de hasta 1,5 MB.');
    }
    const preview = field(form, 'mode') !== 'apply';
    const result = await restoreAccounts(tx, actorId, await file.text(), { preview });
    return { message: `${preview ? 'Copia válida para' : 'Restaurados'} ${result.users} perfiles, ${result.events} eventos y ${result.certificates} certificados.`,
      restoreReady: preview };
  }, { analyticsWrite: true }),
  previewMetrics: adminAction(async (tx, _actorId, form) => ({
    metricsPreview: await previewMetricsReset(tx, { seed: field(form, 'seed') }),
  }), { errorField: 'metricsError' }),
  resetMetrics: adminAction(async (tx, actorId, form) => {
    if (field(form, 'confirmation') !== 'REINICIAR') throw new AcademiaError(400, 'Escribe REINICIAR para sustituir el historial analítico.');
    const run = await resetMetrics(tx, { actorId, seed: field(form, 'seed'), requestId: field(form, 'requestId'), expected: field(form, 'expected') });
    return { metricsMessage: `Historial inicializado con ${run.inserted} eventos. Se sustituyeron ${run.removed}.` };
  }, { analyticsWrite: true, errorField: 'metricsError' }),
  recalibrate: adminAction(async (tx, _actorId, form) => {
    const courseId = field(form, 'courseId');
    await recalibrateCourse(tx, courseId);
    return { message: 'Recalibración registrada. Consulta el estado y la versión activa.' };
  }),
  setModel: adminAction(async (tx, _actorId, form) => {
    const selection = field(form, 'modelRef');
    const [provider = '', model = ''] = selection ? selection.split('|') : [];
    await setAiModel(tx, field(form, 'courseId'), { purpose: field(form, 'purpose'), provider, model });
    return { message: selection ? 'Modelo asignado.' : 'Modelo retirado.' };
  }),
  testModel: withForm(async (event, form) => {
    const user = requireUser(event);
    await getDatabase().transaction((tx) => requireActiveAdmin(tx, user.id));
    const [provider, model] = field(form, 'modelRef').split('|');
    const result = await askModel({ provider, model }, 'Comprueba la conexión. Devuelve solo JSON con ok igual a true.',
      { test: true }, { diagnose: true });
    if (result?.ok !== true) throw new AcademiaError(502, 'Se recibió una respuesta, pero el modelo no pasó la comprobación.');
    return { message: 'El modelo respondió a la comprobación.' };
  }),
  patterns: withForm(async (event, form) => {
    const actor = requireUser(event);
    const courseId = field(form, 'courseId');
    await runPatternReview(getDatabase(), actor.id, courseId, async (tx) => {
      const data = await getMetricsOverview(tx, { courseId });
      if (data.learners < 10) return null;
      return { totalEvents: data.total, learners: data.learners, seededEvents: data.seeded,
        signals: data.signals, models: data.models.slice(0, 3).map(({ active, statistics }) => ({ active, statistics })) };
    });
    return { message: 'Análisis experimental registrado.' };
  }),
};
