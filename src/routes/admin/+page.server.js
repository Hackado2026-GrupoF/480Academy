import { field, loadAuthorized, requireUser, toggle, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, async (academia, user) => ({ dashboard: await academia.getAdmin(user.id) }));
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
    return { message: 'Registro del curso creado como borrador.' };
  }),
};
