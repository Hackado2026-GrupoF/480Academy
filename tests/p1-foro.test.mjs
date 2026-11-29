import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createAcademia } from '../src/lib/server/academia.mjs';
import {
  castVote, deactivateSpecial, editMessage, markThreadRead, publishThread, rateReply, replyToThread,
} from '../src/lib/server/foro.mjs';
import { migrateDatabase } from '../src/lib/server/migrations.mjs';
import { getReputation } from '../src/lib/server/reputacion.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';

const admin = 'admin-demo';
const docente = 'docente-demo';
const relevo = 'docente-dos';
const alumna = 'alumna-demo';
const courseId = 'mecanica';
const otroCurso = 'pintura';
const status = (code) => (failure) => failure.status === code;

let db;
let academy;
let alumno;

before(async () => {
  db = new PGlite();
  await migrateDatabase(db);
  await migrateDatabase(db);
  await seedDemo(db, { local: true });
  academy = createAcademia(db);
  alumno = (await academy.provision({
    id: randomUUID(), email: 'foro-demo@480academy.example', name: 'Alumno de foro Demo',
  })).id;
  for (const account of [alumna, alumno, admin, relevo, docente]) {
    await academy.setReadGrant(admin, account, courseId, true);
  }
  await academy.setReadGrant(admin, alumno, otroCurso, true);
});

after(async () => db?.close());

function act(actor, write, input, course = courseId) {
  return academy.withCourseAccess(actor, course, 'read', (tx, scope) => write(tx, scope, actor, input));
}

function publish(actor, fields, course) {
  return act(actor, publishThread, { requestId: randomUUID(), title: 'Publicación de ensayo', body: 'Texto de ensayo', ...fields }, course);
}

function reply(actor, threadId, fields, course) {
  return act(actor, replyToThread, { requestId: randomUUID(), threadId, body: 'Respuesta de ensayo', ...fields }, course);
}

async function thread(actor, id, course = courseId) {
  const data = await academy.getForum(actor, course);
  return data.posts.find((post) => post.id === id);
}

test('V-08 · el relevo de docentes hereda los anuncios y los historiales de hilos y respuestas', async () => {
  const welcome = await academy.getForum(alumna, 'bienvenida');
  assert.equal(welcome.posts[0].title, 'Presentaciones');
  for (const actor of [alumna, admin, relevo]) {
    await assert.rejects(publish(actor, { kind: 'announcement' }), status(403));
  }

  const announcement = await publish(docente, { kind: 'announcement', body: 'Primera versión del anuncio' });
  await act(docente, editMessage, { threadId: announcement, revision: 0, title: 'Anuncio del equipo', body: 'Revisión docente' });
  const discussion = await publish(alumna, { body: 'Pregunta original de la alumna' });
  await act(alumna, editMessage, { threadId: discussion, revision: 0, title: 'Pregunta editada', body: 'Pregunta nueva' });

  const answer = await reply(alumna, announcement, { body: 'Primera versión de la respuesta' });
  await act(alumna, editMessage, { threadId: announcement, replyId: answer, revision: 0, body: 'Respuesta nueva' });
  await act(alumna, editMessage, { threadId: announcement, replyId: answer, revision: 0, body: 'Respuesta nueva' });
  await assert.rejects(
    act(alumna, editMessage, { threadId: announcement, replyId: answer, revision: 0, body: 'Sobrescritura obsoleta' }), status(409),
  );
  const learnerData = await academy.getForum(alumna, courseId);
  assert.equal(learnerData.posts[0].id, announcement);
  assert.ok(learnerData.posts[0].editedAt);
  assert.ok(learnerData.posts[0].replies[0].editedAt);
  assert.equal(learnerData.posts[0].replies[0].body, 'Respuesta nueva');
  assert.doesNotMatch(JSON.stringify(learnerData), /Primera versión|Pregunta original|history/);
  assert.equal((await thread(admin, announcement)).history, undefined);
  assert.equal((await thread(relevo, announcement)).history, undefined);
  await assert.rejects(act(relevo, deactivateSpecial, { threadId: announcement }), status(403));
  await assert.rejects(act(alumna, editMessage, { threadId: announcement, title: 'Improcedente', body: 'No', revision: 1 }), status(403));

  await academy.setTeachingAssignment(admin, relevo, courseId, true);
  const inherited = await thread(relevo, announcement);
  assert.equal(inherited.history[0].body, 'Primera versión del anuncio');
  assert.equal(inherited.replies[0].history.length, 1);
  assert.equal(inherited.replies[0].history[0].body, 'Primera versión de la respuesta');
  assert.equal((await thread(relevo, discussion)).history[0].body, 'Pregunta original de la alumna');
  await act(relevo, editMessage, { threadId: announcement, revision: 1, title: 'Anuncio del equipo', body: 'Continuidad del relevo' });
  assert.deepEqual((await thread(relevo, announcement)).history.map(({ body }) => body),
    ['Revisión docente', 'Primera versión del anuncio']);

  await academy.setTeachingAssignment(admin, docente, courseId, false);
  await assert.rejects(act(docente, deactivateSpecial, { threadId: announcement }), status(403));
  await assert.rejects(
    act(docente, editMessage, { threadId: announcement, revision: 2, title: 'Anuncio', body: 'No autorizado' }), status(403),
  );
  assert.equal((await thread(docente, announcement)).history, undefined);
  await act(relevo, deactivateSpecial, { threadId: announcement });
  const post = await thread(alumna, announcement);
  assert.equal(post.pinned, false);
  assert.equal(post.body, 'Continuidad del relevo');
  await reply(alumna, announcement, { body: 'Puedo seguir respondiendo' });
  assert.equal((await thread(alumna, announcement)).replies.length, 2);
  await assert.rejects(act(relevo, deactivateSpecial, { threadId: announcement }, otroCurso), status(404));
});

test('V-08 · las encuestas activas quedan fijadas, aceptan un voto y conservan debate tras cerrarse', async () => {
  await academy.setTeachingAssignment(admin, relevo, otroCurso, false);
  await academy.setReadGrant(admin, relevo, otroCurso, true);
  const fields = { kind: 'poll', options: 'Paisaje\nRetrato', title: 'Formato de la siguiente práctica' };
  await assert.rejects(publish(alumna, fields, otroCurso), status(403));
  await assert.rejects(publish(docente, { ...fields, options: 'Repetida\nrepetida' }, otroCurso), status(400));
  const poll = await publish(docente, { ...fields, duration: '60' }, otroCurso);
  const untilClosed = await publish(docente, { ...fields, title: 'Encuesta sin plazo' }, otroCurso);
  const lastDiscussion = await publish(alumna, { body: 'Conversación más reciente' }, otroCurso);
  const initial = await academy.getForum(alumna, otroCurso);
  assert.deepEqual(initial.posts.slice(0, 3).map(({ id }) => id), [untilClosed, poll, lastDiscussion]);
  assert.ok(initial.posts[1].poll.endsAt);
  assert.equal(initial.posts[0].poll.endsAt, null);
  assert.equal(initial.posts[1].poll.options[0].votes, undefined);
  const vote = { threadId: poll, position: '1' };
  await assert.rejects(act(alumna, castVote, { ...vote, position: '3' }, otroCurso), status(400));
  await assert.rejects(act(alumna, castVote, vote), status(404));
  await assert.rejects(act(alumna, deactivateSpecial, { threadId: poll }, otroCurso), status(403));
  await Promise.all([act(alumna, castVote, vote, otroCurso), act(alumna, castVote, vote, otroCurso)]);
  await assert.rejects(act(alumna, castVote, { ...vote, position: '2' }, otroCurso), status(409));
  assert.equal((await thread(alumna, poll, otroCurso)).poll.options[0].selected, true);
  assert.equal((await thread(alumno, poll, otroCurso)).poll.options[0].selected, false);

  await db.query('UPDATE academy.forum_posts SET poll_ends_at = clock_timestamp() - interval \'1 second\' WHERE id = $1', [poll]);
  await assert.rejects(act(alumno, castVote, vote, otroCurso), status(409));
  const expired = await thread(alumna, poll, otroCurso);
  assert.equal(expired.pinned, false);
  assert.equal(expired.poll.active, false);
  assert.deepEqual(expired.poll.options.map(({ votes }) => votes), [1, 0]);
  await reply(alumno, poll, { body: 'Comentario después del cierre' }, otroCurso);
  await academy.setTeachingAssignment(admin, relevo, otroCurso, true);
  await act(relevo, deactivateSpecial, { threadId: untilClosed }, otroCurso);
  await act(relevo, deactivateSpecial, { threadId: untilClosed }, otroCurso);
  assert.equal((await thread(alumna, untilClosed, otroCurso)).poll.active, false);

  const { rows: observed } = await db.query(
    "SELECT subject_id FROM academy.forum_observations WHERE course_id = $1 AND kind = 'vote'", [otroCurso],
  );
  assert.equal(observed.length, 1);
  assert.match(observed[0].subject_id, /^[a-f0-9-]{36}$/);
  assert.notEqual(observed[0].subject_id, alumna);
});

test('V-08 · una respuesta anidada propaga actividad y la reputación corregible se asigna una sola vez', async () => {
  const requestId = randomUUID();
  const [root, replay] = await Promise.all([
    publish(alumna, { requestId, title: 'Consulta con varias respuestas' }),
    publish(alumna, { requestId, title: 'Consulta con varias respuestas' }),
  ]);
  assert.equal(replay, root);
  const first = await reply(alumno, root);
  const second = await reply(docente, root);
  const newer = await publish(alumna, { title: 'Consulta reciente' });
  assert.equal((await academy.getForum(alumna, courseId)).posts[0].id, newer);
  const foreign = await publish(alumna, { title: 'Otro curso' }, otroCurso);
  const foreignReply = await reply(alumno, foreign, {}, otroCurso);
  await assert.rejects(reply(alumno, root, { replyId: foreignReply }), status(404));

  const replyId = randomUUID();
  const nested = await reply(alumna, root, { requestId: replyId, replyId: first });
  assert.equal(await reply(alumna, root, { requestId: replyId, replyId: first }), nested);
  const display = await academy.getForum(alumna, courseId);
  assert.equal(display.posts[0].id, root);
  assert.equal(display.posts[0].replies[0].id, first);
  assert.equal(display.posts[0].replies[0].replies[0].id, nested);
  assert.equal(display.posts[0].newReplies, 2);
  await act(alumna, markThreadRead, { threadId: root });
  assert.equal((await thread(alumna, root)).newReplies, 0);
  await reply(docente, root, { replyId: nested });
  assert.equal((await thread(alumna, root)).newReplies, 1);

  const rating = (replyId, score, revision = 0) => ({ threadId: root, replyId, score, revision });
  await assert.rejects(act(alumna, rateReply, rating(first, 8)), status(403));
  await assert.rejects(act(docente, rateReply, rating(first, 8)), status(403));
  await assert.rejects(act(relevo, rateReply, rating(first, 11)), status(400));
  await act(relevo, rateReply, rating(second, 8));
  assert.equal((await getReputation(db, docente)).forum, 11);
  await act(relevo, rateReply, rating(first, 7));
  await act(relevo, rateReply, rating(first, 7));
  assert.equal((await getReputation(db, alumno)).forum, 10);
  assert.equal((await getReputation(db, docente)).forum, 9);
  assert.equal((await thread(alumna, root)).resolved, true);

  await act(relevo, rateReply, rating(nested, 10));
  assert.equal((await getReputation(db, alumna)).forum, 0);
  await act(relevo, rateReply, rating(first, 3, 1));
  assert.equal((await getReputation(db, alumno)).forum, 0);
  assert.equal((await getReputation(db, alumno)).badges[0].id, 'forum-first-useful');
  assert.equal((await getReputation(db, docente)).forum, 11);
  await assert.rejects(act(relevo, rateReply, rating(first, 7)), status(409));
  await act(relevo, rateReply, rating(second, 4, 1));
  assert.equal((await thread(alumna, root)).resolved, false);
  assert.equal((await getReputation(db, docente)).forum, 0);
});
