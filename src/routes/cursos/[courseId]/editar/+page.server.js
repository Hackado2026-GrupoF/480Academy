import {
  addVideo, editorView, moveUnit, publishCourse, updateCourse, updateMode, videoMimes, videoOrigins,
} from '$lib/server/edicion.mjs';
import { field, loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, async (academia, user) => ({
    ...(await academia.withCourseAccess(user.id, event.params.courseId, 'edit', editorView)),
    videoOrigins: videoOrigins(),
    videoMimes,
  }));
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
  video: edit((tx, course, form) => addVideo(tx, course, {
    listId: field(form, 'listId'),
    title: field(form, 'title'),
    src: field(form, 'src'),
    sourceUrl: field(form, 'sourceUrl'),
    mime: field(form, 'mime'),
    creator: field(form, 'creator'),
    license: field(form, 'license'),
    licenseUrl: field(form, 'licenseUrl'),
    width: field(form, 'width'),
    height: field(form, 'height'),
    durationSeconds: field(form, 'durationSeconds'),
  }), 'Vídeo añadido al final de la lista.'),
};
