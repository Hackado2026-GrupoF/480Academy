import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createAcademia } from '../src/lib/server/academia.mjs';
import { addVideo, editorView, validateVideo, videoOrigins } from '../src/lib/server/edicion.mjs';
import { migrateDatabase } from '../src/lib/server/migrations.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';

const origins = ['https://upload.wikimedia.org'];
const clip = {
  title: 'Tercera observación',
  src: 'https://upload.wikimedia.org/wikipedia/commons/a/a0/Ejemplo.webm',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:Ejemplo.webm',
  mime: 'video/webm',
  creator: 'Autoría sintética',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  width: '960',
  height: '540',
  durationSeconds: '45.5',
};

test('validateVideo exige HTTPS, origen autorizado, formato y medidas válidas', () => {
  assert.equal(validateVideo(clip, origins).width, 960);
  assert.equal(validateVideo(clip, origins).durationSeconds, 45.5);
  for (const change of [
    { src: 'http://upload.wikimedia.org/x.webm' },
    { src: 'https://videos.example/x.webm' },
    { src: 'https://user:pass@upload.wikimedia.org/x.webm' },
    { src: 'javascript:alert(1)' },
    { sourceUrl: 'ftp://commons.wikimedia.org/x' },
    { licenseUrl: '' },
    { mime: 'text/html' },
    { width: '0' },
    { height: '12.5' },
    { durationSeconds: 'Infinity' },
    { title: ' ' },
    { creator: '' },
  ]) {
    assert.throws(() => validateVideo({ ...clip, ...change }, origins), { status: 400 }, JSON.stringify(change));
  }
});

test('videoOrigins usa la configuración y, si falta, Wikimedia', () => {
  assert.deepEqual(videoOrigins({}), ['https://upload.wikimedia.org', 'https://commons.wikimedia.org']);
  assert.deepEqual(videoOrigins({ ACADEMY_VIDEO_ORIGINS: ' https://a.example , https://b.example ' }),
    ['https://a.example', 'https://b.example']);
});

test('el docente asignado añade vídeos al final de la lista y el resto no puede', async (t) => {
  const db = await PGlite.create();
  t.after(() => db.close());
  await migrateDatabase(db);
  await seedDemo(db, { local: true });
  const academia = createAcademia(db);
  const edit = (actor, courseId, work) => academia.withCourseAccess(actor, courseId, 'edit', work);

  await t.test('curso plano: posición siguiente y visible para el alumno con lectura', async () => {
    const id = await edit('docente-demo', 'mecanica', (tx, course) => addVideo(tx, course, clip, origins));
    const view = await edit('docente-demo', 'mecanica', editorView);
    const items = view.lists[0].items;
    assert.deepEqual(items.map(({ title }) => title).at(-1), clip.title);
    assert.equal(items.find((item) => item.id === id).position, 3);

    await db.query('INSERT INTO academy.read_grants (user_id, course_id) VALUES ($1,$2)', ['alumna-demo', 'mecanica']);
    const { video } = await academia.getVideo('alumna-demo', 'mecanica', id);
    assert.equal(video.src, clip.src);
    assert.equal(video.width, 960);
  });

  await t.test('curso temático: exige un tema del propio curso', async () => {
    await assert.rejects(edit('docente-demo', 'pintura', (tx, course) => addVideo(tx, course, clip, origins)), { status: 400 });
    await assert.rejects(edit('docente-demo', 'pintura', (tx, course) =>
      addVideo(tx, course, { ...clip, listId: 'otro-tema' }, origins)), { status: 404 });
    const id = await edit('docente-demo', 'pintura', (tx, course) =>
      addVideo(tx, course, { ...clip, listId: 'comparar' }, origins));
    const { rows: [row] } = await db.query('SELECT topic_id, position FROM academy.videos WHERE id = $1', [id]);
    assert.deepEqual(row, { topic_id: 'comparar', position: 2 });
  });

  await t.test('curso plano rechaza un tema y la bienvenida no admite vídeos', async () => {
    await assert.rejects(edit('docente-demo', 'mecanica', (tx, course) =>
      addVideo(tx, course, { ...clip, listId: 'tecnica' }, origins)), { status: 400 });
    await assert.rejects(edit('admin-demo', 'bienvenida', (tx, course) => addVideo(tx, course, clip, origins)), { status: 400 });
  });

  await t.test('sin asignación docente se deniega, también al administrador', async () => {
    const before = (await db.query('SELECT count(*)::int AS n FROM academy.videos')).rows[0].n;
    await assert.rejects(edit('admin-demo', 'mecanica', (tx, course) => addVideo(tx, course, clip, origins)), { status: 403 });
    await assert.rejects(edit('alumna-demo', 'mecanica', (tx, course) => addVideo(tx, course, clip, origins)), { status: 403 });
    await assert.rejects(edit('docente-dos', 'mecanica', (tx, course) => addVideo(tx, course, clip, origins)), { status: 403 });
    assert.equal((await db.query('SELECT count(*)::int AS n FROM academy.videos')).rows[0].n, before);
  });
});
