import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { startLocalRuntime } from '../../scripts/runtime-local.mjs';

function session(origin) {
  const cookies = new Map();
  return async (path, input, format = 'form') => {
    const target = new URL(path, origin);
    assert.equal(target.origin, origin);
    const headers = new Headers({ accept: format === 'json' ? 'application/json' : 'text/html' });
    if (cookies.size) headers.set('cookie', [...cookies.values()].join('; '));
    if (input) headers.set('origin', origin);
    if (input && format === 'json') headers.set('content-type', 'application/json');
    const response = await fetch(target, {
      method: input ? 'POST' : 'GET',
      body: !input ? undefined : format === 'json' ? JSON.stringify(input) : new URLSearchParams(input),
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';', 1)[0];
      const name = pair.split('=', 1)[0];
      if (/;\s*max-age=0(?:;|$)/i.test(cookie)) cookies.delete(name);
      else cookies.set(name, pair);
    }
    return response;
  };
}

async function status(pending, expected) {
  const response = await pending;
  const text = await response.text();
  const values = Array.isArray(expected) ? expected : [expected];
  assert.ok(values.includes(response.status), 'Esperaba ' + values + ' en ' + new URL(response.url).pathname + ', llegó ' + response.status);
  return { headers: response.headers, text, status: response.status };
}

function activity(client, input, path = '/cursos/mecanica/videos/diferencial/actividad') {
  return client(path, input, 'json');
}

test('recorridos P0, P1 y P2 por HTTP, persistencia, recuperación y permisos por curso', { timeout: 140000 }, async (t) => {
  const runtime = await startLocalRuntime();
  t.after(() => runtime.close());
  const anonymous = session(runtime.origin);
  const student = session(runtime.origin);
  const admin = session(runtime.origin);
  const teacher = session(runtime.origin);
  const otherTeacher = session(runtime.origin);
  const reg = {
    name: 'Perfil sintético de integración', email: 'integracion-p0@480academy.example',
    password: 'P0-' + randomBytes(18).toString('hex'),
  };
  const lesson = '/cursos/mecanica/videos/diferencial';
  const order = (html, first, second) => {
    const a = html.indexOf(first);
    const b = html.indexOf(second);
    assert.ok(a >= 0 && b >= 0 && a < b, 'Orden esperado de elementos en la página');
  };

  await t.test('V-01 alta, duplicado, bienvenida, foro y catálogo privado', async () => {
    const gate = await status(anonymous('/mis-cursos'), 303);
    assert.equal(gate.headers.get('location'), '/acceso');
    const registration = await status(student('/registro', reg), 303);
    assert.equal(registration.headers.get('location'), '/mis-cursos');
    assert.ok(registration.headers.getSetCookie().some((value) => /httponly/i.test(value)));
    await status(anonymous('/registro', reg), [400, 409]);
    const catalog = await status(student('/mis-cursos'), 200);
    assert.match(catalog.headers.get('cache-control'), /no-store/);
    order(catalog.text, 'Bienvenida a 480Academy', 'Mecánica en movimiento');
    assert.doesNotMatch(catalog.text, /Proyectos del taller|Revisa el movimiento del diferencial/);
    const welcome = await status(student('/cursos/bienvenida'), 200);
    assert.match(welcome.text, /foro general/i);
    assert.match((await status(student('/cursos/bienvenida/foro'), 200)).text, /Presentaciones/);
  });

  const enrolled = await runtime.db.query('SELECT id, role FROM academy.users WHERE email = $1', [reg.email]);
  assert.equal(enrolled.rows.length, 1);
  const { id: studentId, role } = enrolled.rows[0];
  assert.equal(role, 'student');
  const grant = (enable) => ({ userId: studentId, courseId: 'mecanica', enable });
  const read = (enable) => status(admin('/admin?/reading', grant(enable)), 200);

  await t.test('V-02 permiso independiente y denegación en rutas y API', async () => {
    await status(student('/cursos/mecanica'), [403, 404]);
    await status(activity(student, { action: 'seen', seen: true, revision: 0 }), [403, 404]);
    await status(student('/admin?/reading', grant('yes')), 403);
    await status(admin('/acceso?/local', { accountId: 'admin-demo' }), 303);
    const dashboard = await status(admin('/admin'), 200);
    assert.match(dashboard.text, /action="\?\/bulk"/u);
    assert.match(dashboard.text, /aria-label="Seleccionar Carmen Demo"/u);
    assert.match(dashboard.text, /<input[^>]*disabled[^>]*aria-label="Seleccionar Admin Demo"/u);
    const selfEdit = await status(admin('/admin?/role', { userId: 'admin-demo', role: 'teacher' }), 403);
    assert.match(selfEdit.text, /No puedes cambiar tu propio rol/u);
    await status(admin('/api/auth/delete-user', {}, 'json'), 404);
    await status(admin('/admin'), 200);
    await status(admin('/cursos/bienvenida/editar'), 200);
    await status(admin('/cursos/pintura/editar'), [403, 404]);
    await read('yes');
    const course = await status(student('/cursos/mecanica'), 200);
    order(course.text, 'La caja diferencial', 'Segunda observación del movimiento');
    await status(student('/cursos/mecanica/videos/pinceladas'), [403, 404]);
  });

  await t.test('V-03 cambio y orden por lista de docente asignado', async () => {
    await status(teacher('/acceso?/local', { accountId: 'docente-demo' }), 303);
    await status(otherTeacher('/acceso?/local', { accountId: 'docente-dos' }), 303);
    await status(teacher('/cursos/pintura/editar'), 200);
    await status(otherTeacher('/cursos/pintura/editar'), 200);
    await status(teacher('/cursos/pintura/editar?/mode', { listId: 'tecnica', mode: 'adaptive' }), 200);
    const listModes = await runtime.db.query('SELECT id, mode FROM academy.topics WHERE course_id = $1 ORDER BY id', ['pintura']);
    assert.deepEqual(listModes.rows, [{ id: 'comparar', mode: 'adaptive' }, { id: 'tecnica', mode: 'adaptive' }]);
    await status(teacher('/cursos/mecanica/editar?/move', { listId: '', unitId: 'movimiento', direction: 'up' }), 200);
    order((await status(student('/cursos/mecanica'), 200)).text, 'Segunda observación del movimiento', 'La caja diferencial');
    const newVideo = {
      listId: '', title: 'Tercera observación del diferencial', mime: 'video/webm',
      src: 'https://upload.wikimedia.org/wikipedia/commons/0/0f/Differential_(mechanical_device).webm',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Differential_(mechanical_device).webm',
      creator: 'Raquel García Martínez', license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', width: '960', height: '540', durationSeconds: '45.79',
    };
    await status(admin('/cursos/mecanica/editar?/video', newVideo), 403);
    await status(teacher('/cursos/mecanica/editar?/video', { ...newVideo, src: 'https://videos.example/x.webm' }), 400);
    await status(teacher('/cursos/mecanica/editar?/video', newVideo), 200);
    order((await status(student('/cursos/mecanica'), 200)).text, 'La caja diferencial', newVideo.title);

    const topicPath = '/cursos/pintura/temas/tecnica';
    const topicGrant = (enable) => status(admin('/admin?/reading', { userId: studentId, courseId: 'pintura', enable }), 200);
    const topicVisits = () => runtime.db.query(
      'SELECT visited_at FROM academy.course_visits WHERE user_id = $1 AND course_id = $2', [studentId, 'pintura'],
    );
    const denied = await status(student(topicPath), [403, 404]);
    assert.doesNotMatch(denied.text, /Observar la técnica|Comparar movimientos/u);
    assert.equal((await topicVisits()).rows.length, 0);
    await topicGrant('yes');
    await status(student('/cursos/pintura/temas/no-existe'), 404);
    assert.equal((await topicVisits()).rows.length, 0);
    const topic = await status(student(topicPath), 200);
    assert.match(topic.text, /href="\/cursos\/pintura\/temas\/tecnica"[^>]*aria-current="page"/u);
    assert.match(topic.text, /href="\/cursos\/pintura\/temas\/comparar"/u);
    assert.match(topic.text, /Observar un proceso de pintura/u);
    const visited = (await topicVisits()).rows;
    assert.equal(visited.length, 1);
    await topicGrant('no');
    await status(student(topicPath), [403, 404]);
    assert.deepEqual((await topicVisits()).rows, visited);

    await status(admin('/admin?/teaching', { userId: 'docente-demo', courseId: 'pintura', enable: 'no' }), 200);
    await status(teacher('/cursos/pintura/editar'), [403, 404]);
    await status(otherTeacher('/cursos/pintura/editar'), 200);
  });

  await t.test('V-04/V-05 actividad autorizada y persistencia tras reiniciar', async () => {
    assert.match((await status(student(lesson), 200)).text, /La caja diferencial/);
    const initial = await status(activity(student, {
      action: 'progress', resumeSeconds: 15, intervals: [[0, 15]], started: true, ended: false, revision: 0,
    }), 200);
    assert.equal(JSON.parse(initial.text).seen, false);
    const finished = await status(activity(student, {
      action: 'progress', resumeSeconds: 45.79, intervals: [[15, 44]], ended: true, revision: 0,
    }), 200);
    assert.equal(JSON.parse(finished.text).seenOrigin, 'automatic');
    const unmarked = await status(activity(student, { action: 'seen', seen: false, revision: 0 }), 200);
    assert.equal(JSON.parse(unmarked.text).revision, 1);
    await status(activity(student, {
      action: 'progress', resumeSeconds: 45.79, intervals: [[0, 44]], ended: true, revision: 0,
    }), 409);
    const seek = await status(activity(student, {
      action: 'progress', resumeSeconds: 15, intervals: [], ended: true, revision: 1,
    }), 200);
    assert.equal(JSON.parse(seek.text).seen, false);

    const answer = await status(activity(student, {
      action: 'answer', questionId: 'diferencial-pregunta', optionId: 'a',
    }), 200);
    assert.equal(JSON.parse(answer.text).correct, true);
    const repeated = await status(activity(student, {
      action: 'answer', questionId: 'diferencial-pregunta', optionId: 'b',
    }), 200);
    assert.equal(JSON.parse(repeated.text).correct, true);
    await status(activity(student, { action: 'preference', enabled: false }), 200);
    await runtime.restart();
    await status(student(lesson), 200);
    const saved = await runtime.db.query(
      'SELECT resume_seconds, seen, revision FROM academy.video_progress WHERE user_id = $1 AND video_id = $2',
      [studentId, 'diferencial'],
    );
    assert.deepEqual(saved.rows, [{ resume_seconds: 15, seen: false, revision: 1 }]);
    const preference = await runtime.db.query('SELECT enabled FROM academy.question_preferences WHERE user_id = $1', [studentId]);
    assert.deepEqual(preference.rows, [{ enabled: false }]);
    await read('no');
    await status(student(lesson), [403, 404]);
    await status(activity(student, { action: 'seen', seen: true, revision: 1 }), [403, 404]);
    await read('yes');
    await status(student(lesson), 200);
  });

  await t.test('V-06/V-07 evaluación, emisión pública y progreso autorizado', async () => {
    const learner = session(runtime.origin);
    const evaluation = '/cursos/pintura/evaluaciones';
    const report = '/cursos/pintura/editar/progreso';
    await status(anonymous('/perfil'), 303);
    await status(learner('/acceso?/local', { accountId: 'alumna-demo' }), 303);
    assert.match((await status(learner(evaluation), 200)).text, /Desconocido/iu);
    const answer = new URLSearchParams({ kind: 'final', versionId: 'pintura-final-demo', requestId: randomUUID() });
    for (const choice of ['0', '1', '2', '0']) answer.append('answer', choice);
    await status(learner(evaluation + '?/submit', answer), 200);
    await status(learner(evaluation + '?/submit', answer), 200);
    const { rows: [result] } = await runtime.db.query(`
      SELECT count(*)::integer AS count, min(public_token::text) AS token
        FROM academy.certificates WHERE user_id = 'alumna-demo' AND course_id = 'pintura'
    `);
    assert.equal(result.count, 1);
    assert.ok(result.token);
    const issued = await status(anonymous('/certificados/' + result.token), 200);
    assert.match(issued.text, /Certificado verificado.*Lucía Demo/su);
    assert.doesNotMatch(issued.text, /alumna@480academy\.example/u);
    assert.equal(issued.headers.get('referrer-policy'), 'no-referrer');
    assert.match((await status(anonymous('/certificados/invalido'), 404)).text, /Certificado no verificado/);

    await status(learner('/perfil?/interests', { interests: 'pintura' }), 200);
    await status(learner('/perfil?/interests', { interests: 'inventado' }), 400);
    const profile = await status(learner('/perfil'), 200);
    assert.match(profile.text, /value="pintura" checked/u);
    assert.match(profile.text, new RegExp('/certificados/' + result.token, 'u'));
    assert.match((await status(learner('/cursos/pintura/progreso'), 200)).text, /Desconocido.*Superada.*Emitido.*0 de 3 vistos/su);
    await status(learner(report + '?alumno=alumna-demo'), 403);
    await status(admin(report + '?alumno=alumna-demo'), 403);
    await status(teacher(report + '?alumno=alumna-demo'), 403);
    const scalar = await status(otherTeacher(report + '?alumno=alumna-demo'), 200);
    assert.match(scalar.text, /Lucía Demo.*Mejor nota final.*100/su);
    assert.doesNotMatch(scalar.text, /observedSeconds|reproducidos|Certificado.*Emitido/su);
    await status(otherTeacher(report + '?alumno=' + studentId), 404);
  });

  await t.test('V-08 relevo docente, privacidad del historial, publicación especial y reputación', async () => {
    const learner = session(runtime.origin);
    const forum = '/cursos/pintura/foro';
    const post = (client, action, input) => client(forum + '?/' + action, input);
    await status(learner('/acceso?/local', { accountId: 'alumna-demo' }), 303);
    const announcement = { kind: 'announcement', requestId: randomUUID(), title: 'Aviso de relevo', body: 'Aviso sintético.' };
    const poll = { kind: 'poll', requestId: randomUUID(), title: 'Encuesta de relevo', body: 'Vota un tema.', options: 'Pintura\nMecánica' };
    await status(post(learner, 'publicar', poll), 403);
    await status(post(otherTeacher, 'publicar', announcement), 200);
    await status(post(otherTeacher, 'publicar', poll), 200);
    const { rows: posts } = await runtime.db.query('SELECT id, kind FROM academy.forum_posts WHERE course_id = $1', ['pintura']);
    const threadId = posts.find(({ kind }) => kind === 'poll').id;
    const announcementId = posts.find(({ kind }) => kind === 'announcement').id;
    await status(post(learner, 'votar', { threadId, position: '1' }), 200);
    await status(post(learner, 'votar', { threadId, position: '2' }), 409);
    await status(learner('/cursos/bienvenida/foro?/votar', { threadId, position: '1' }), 404);

    const historical = 'Texto anterior reservado al historial docente';
    await status(post(learner, 'responder', { threadId, requestId: randomUUID(), body: historical }), 200);
    const { rows: [{ id: replyId }] } = await runtime.db.query(
      'SELECT id FROM academy.forum_replies WHERE thread_id = $1 AND user_id = $2', [threadId, 'alumna-demo'],
    );
    await status(post(learner, 'editar', { threadId, replyId, body: 'Aportación revisada', revision: '0' }), 200);
    const readerView = (await status(learner(forum), 200)).text;
    assert.match(readerView, /Aportación revisada[\s\S]*Última edición/u);
    assert.ok(!readerView.includes(historical));
    await status(post(otherTeacher, 'valorar', { threadId, replyId, revision: '0', score: '8' }), 200);

    const videoActivity = '/cursos/pintura/videos/pinceladas/actividad';
    const question = await status(activity(learner, { action: 'question', cueId: 'p0:pinceladas:5', requestId: randomUUID() }, videoActivity), 200);
    const appearanceId = JSON.parse(question.text).id;
    await status(activity(learner, { action: 'answer', appearanceId, optionId: 'b' }, videoActivity), 200);
    assert.match((await status(learner('/perfil'), 200)).text, /12 puntos/u);

    const teaching = (enable) => ({ userId: 'docente-demo', courseId: 'pintura', enable });
    await status(admin('/admin?/reading', teaching('yes')), 200);
    assert.ok(!(await status(teacher(forum), 200)).text.includes(historical));
    await status(post(teacher, 'desactivar', { threadId }), 403);
    await status(admin('/admin?/teaching', teaching('yes')), 200);
    const handover = (await status(teacher(forum), 200)).text;
    assert.match(handover, /<summary\b[^>]*>Última edición/u);
    assert.ok(handover.includes(historical));
    await status(post(teacher, 'desactivar', { threadId: announcementId }), 200);
    await status(post(teacher, 'desactivar', { threadId }), 200);
    await status(post(teacher, 'valorar', { threadId, replyId, revision: '1', score: '3' }), 200);
    assert.match((await status(learner('/perfil'), 200)).text, /1 punto.*Primera aportación útil/su);
    await status(post(learner, 'responder', { threadId, replyId, requestId: randomUUID(), body: 'La conversación sigue abierta.' }), 200);
    await status(admin('/admin?/teaching', teaching('no')), 200);
    assert.ok(!(await status(teacher(forum), 200)).text.includes(historical));
    await status(post(teacher, 'desactivar', { threadId }), 403);
  });

  await t.test('V-12 generación en Administración, confirmación y captura posterior', async () => {
    const previewAction = '?/previewMetrics#generar-metricas';
    const resetAction = '?/resetMetrics#generar-metricas';
    const seed = 'generador-http';
    const generator = (html) => html.match(/<section[^>]*id="generar-metricas"[^>]*>.*?<\/section>/su)?.[0] ?? '';
    const counts = async () => (await runtime.db.query(`
      SELECT count(*)::integer AS total, count(*) FILTER (WHERE origin = 'observed')::integer AS captured
      FROM academy.learning_events
    `)).rows[0];
    const official = async () => (await runtime.db.query(`
      SELECT (SELECT sum(score_bps) FROM academy.assessment_attempts) AS grades,
        (SELECT count(*) FROM academy.certificates) AS certificates,
        (SELECT sum(resume_seconds) FROM academy.video_progress) AS progress
    `)).rows[0];
    const before = await counts();
    const officialBefore = await official();
    assert.ok(before.captured > 0);

    const dashboard = await status(admin('/admin'), 200);
    assert.match(dashboard.text, /<nav[^>]*>.*?<a[^>]*href="#generar-metricas">Generar métricas sintéticas<\/a>.*?<\/nav>/su);
    const initial = generator(dashboard.text);
    assert.match(initial, /Se sustituirá todo el historial de métricas/u);
    assert.ok(initial.includes(`action="${previewAction}"`));
    assert.ok(!initial.includes(`action="${resetAction}"`));

    await status(student('/admin' + previewAction, { seed }), 403);
    const preview = generator((await status(admin('/admin' + previewAction, { seed }), 200)).text);
    assert.match(preview, new RegExp(`${before.total} eventos actuales`, 'u'));
    assert.ok(preview.includes(`action="${resetAction}"`));
    const inputs = {
      seed,
      expected: preview.match(/name="expected" value="([0-9a-f]{64})"/u)?.[1],
      requestId: preview.match(/name="requestId" value="([0-9a-f-]{36})"/u)?.[1],
    };
    assert.ok(inputs.expected && inputs.requestId);

    const reset = (client, confirmation) => client('/admin' + resetAction, { ...inputs, confirmation });
    await status(reset(student, 'REINICIAR'), 403);
    const rejected = await status(reset(admin, 'NO'), 400);
    assert.match(generator(rejected.text), /role="alert">Escribe REINICIAR/u);
    assert.deepEqual(await counts(), before);

    const applied = await status(reset(admin, 'REINICIAR'), 200);
    const after = await counts();
    assert.ok(after.total > 0);
    assert.equal(after.captured, 0);
    assert.ok(generator(applied.text).includes(`role="status">Historial inicializado con ${after.total} eventos. Se sustituyeron ${before.total}.`));
    assert.deepEqual(await official(), officialBefore);
    await status(student('/cursos/mecanica'), 200);
    assert.deepEqual(await counts(), { total: after.total + 1, captured: 1 });
  });

  await t.test('V-15 publicación, importación y eliminación de cursos desde Administración', async () => {
    const draftId = 'publicacion-de-prueba';
    const draft = { courseId: draftId, title: 'Publicación de prueba', kind: 'flat' };
    await status(admin('/admin?/create', draft), 200);
    await status(student('/cursos/' + draftId), 404);
    await status(teacher('/admin?/assignEditor', { courseId: draftId }), 403);
    const assignment = await status(admin('/admin?/assignEditor', { courseId: draftId }), 303);
    assert.equal(assignment.headers.get('location'), '/cursos/' + draftId + '/editar');
    assert.match((await status(admin(assignment.headers.get('location')), 200)).text, /Publicar curso/u);
    await status(admin(assignment.headers.get('location') + '?/publish', {}), 200);
    assert.match((await status(student('/mis-cursos'), 200)).text, /Publicación de prueba/u);
    await status(student('/cursos/' + draftId), 403);

    const importRoute = '/admin?/importPilotCourses';
    const participants = { teacherId: 'docente-demo', learnerId: studentId };
    const courseId = 'fundamentos-desarrollo-web';
    const course = '/cursos/' + courseId;
    await status(teacher(importRoute, participants), 403);
    await status(admin(importRoute, { ...participants, teacherId: studentId }), 409);
    const imported = await status(admin(importRoute, participants), 200);
    assert.match(imported.text, /5 cursos demostrativos publicados/u);
    const repeated = await status(admin(importRoute, participants), 200);
    assert.match(repeated.text, /El catálogo del anexo ya está disponible/u);
    const lesson = course + '/videos/c01-v01';
    assert.match((await status(student(lesson), 200)).text, /Introducción a HTML.*Renepick/su);
    await status(teacher(course + '/editar/preguntas'), 200);
    assert.match((await status(student(course + '/evaluaciones'), 200)).text, /Test inicial.*Test final/su);
    const { rows: [final] } = await runtime.db.query(
      "SELECT id, questions FROM academy.assessment_versions WHERE kind = 'final' AND course_id = $1", [courseId]);
    const answers = new URLSearchParams({ kind: 'final', versionId: final.id, requestId: randomUUID() });
    for (const question of final.questions) answers.append('answer', String(question.correct));
    await status(student(course + '/evaluaciones?/submit', answers), 200);
    await status(student(course + '/evaluaciones?/certificate', {}), 200);
    const { rows: [certificate] } = await runtime.db.query(
      'SELECT public_token FROM academy.certificates WHERE course_id = $1', [courseId]);
    await status(anonymous('/certificados/' + certificate.public_token), 200);
    await status(activity(student, { action: 'seen', seen: true, revision: 0 }, lesson + '/actividad'), 200);
    const { rows: [cue] } = await runtime.db.query('SELECT id FROM academy.video_question_cues WHERE video_id = $1', ['c01-v01']);
    const appearance = await status(activity(student,
      { action: 'question', cueId: cue.id, requestId: randomUUID() }, lesson + '/actividad'), 200);
    const appearanceId = JSON.parse(appearance.text).id;
    await status(activity(student, { action: 'answer', appearanceId, optionId: '1' }, lesson + '/actividad'), 200);
    await status(teacher(course + '/foro?/publicar', {
      kind: 'poll', requestId: randomUUID(), title: 'Pregunta para el foro', body: 'Elige una opción.', options: 'HTML\nHTTP',
    }), 200);
    const { rows: [{ id: threadId }] } = await runtime.db.query('SELECT id FROM academy.forum_posts WHERE course_id = $1', [courseId]);
    await status(student(course + '/foro?/votar', { threadId, position: '1' }), 200);
    await status(student(course + '/foro?/responder', { threadId, requestId: randomUUID(), body: 'Prefiero HTML.' }), 200);

    const reviewRoute = '/admin?/reviewCourseDeletion';
    await status(admin(reviewRoute, { courseId: 'bienvenida' }), 409);
    const review = await status(admin(reviewRoute, { courseId }), 200);
    assert.match(review.text, /Eliminar Fundamentos de desarrollo web.*Vídeos 3 · Accesos concedidos 1 · Intentos 1 · Certificados 1/su);
    const stamp = review.text.match(/name="stamp" value="([^"]+)"/u)?.[1];
    assert.ok(stamp);
    const removal = { courseId, stamp, confirmation: courseId };
    await status(teacher('/admin?/deleteCourse', removal), 403);
    await status(admin('/admin?/deleteCourse', { ...removal, stamp: 'obsoleto' }), 409);
    await status(admin('/admin?/deleteCourse', { ...removal, confirmation: 'otro-curso' }), 400);
    await status(student(lesson), 200);
    await status(admin('/admin?/deleteCourse', removal), 200);
    await status(student(course), 404);
    await status(anonymous('/certificados/' + certificate.public_token), 404);
    await status(student('/cursos/mecanica/videos/diferencial'), 200);
    const { rows: [points] } = await runtime.db.query('SELECT count(*)::integer AS count FROM academy.reputation_sources WHERE source_id = $1', [appearanceId]);
    assert.equal(points.count, 0);
  });

  await t.test('restauración del respaldo del piloto local', async () => {
    await runtime.stopWeb();
    const copy = await runtime.db.dumpDataDir();
    const restored = await PGlite.create({ loadDataDir: copy });
    try {
      const { rows } = await restored.query(
        'SELECT resume_seconds, seen FROM academy.video_progress WHERE user_id = $1 AND video_id = $2',
        [studentId, 'diferencial'],
      );
      assert.deepEqual(rows, [{ resume_seconds: 15, seen: false }]);
    } finally {
      await restored.close();
    }
  });
});
