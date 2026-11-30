import { randomUUID } from 'node:crypto';
import {
  castVote, deactivateSpecial, editMessage, markThreadRead, publishThread, rateReply, replyToThread,
} from '$lib/server/foro.mjs';
import { field, loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, async (academia, user) => ({
    ...await academia.getForum(user.id, event.params.courseId),
    requestId: randomUUID(),
  }));
}

function forumAction(write, message) {
  return withForm(async (event, form) => {
    const user = requireUser(event);
    const input = Object.fromEntries(
      ['threadId', 'replyId', 'requestId', 'kind', 'title', 'body', 'options', 'duration', 'revision', 'position', 'score']
        .map((key) => [key, field(form, key)]),
    );
    await event.locals.academia.withCourseAccess(user.id, event.params.courseId, 'read',
      (tx, course) => write(tx, course, user.id, input));
    return { message };
  });
}

export const actions = {
  publicar: forumAction(publishThread, 'Publicación creada.'),
  responder: forumAction(replyToThread, 'Respuesta publicada.'),
  editar: forumAction(editMessage, 'Mensaje actualizado.'),
  desactivar: forumAction(deactivateSpecial, 'Publicación actualizada.'),
  votar: forumAction(castVote, 'Voto registrado.'),
  valorar: forumAction(rateReply, 'Valoración guardada.'),
  leido: forumAction(markThreadRead, 'Hilo marcado como leído.'),
};
