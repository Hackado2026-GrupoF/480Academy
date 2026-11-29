import { editorView, moveUnit, publishCourse, updateCourse, updateMode } from '$lib/server/edicion.mjs';
import { field, loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) =>
    academia.withCourseAccess(user.id, event.params.courseId, 'edit', editorView));
}

function edit(write, message) {
  return withForm(async (event, form) => {
    const user = requireUser(event);
    await event.locals.academia.withCourseAccess(user.id, event.params.courseId, 'edit',
      (tx, course) => write(tx, course, form));
    return { message };
  });
}

export const actions = {
  metadata: edit((tx, course, form) => updateCourse(tx, course, {
    title: field(form, 'title'), summary: field(form, 'summary'), body: field(form, 'body'),
  }), 'Contenido actualizado.'),
  publish: edit(publishCourse, 'Curso publicado.'),
  mode: edit((tx, course, form) => updateMode(tx, course, field(form, 'listId'), field(form, 'mode')), 'Modo actualizado.'),
  move: edit((tx, course, form) => moveUnit(tx, course, field(form, 'listId'), field(form, 'unitId'), field(form, 'direction')),
    'Orden canónico actualizado.'),
};
