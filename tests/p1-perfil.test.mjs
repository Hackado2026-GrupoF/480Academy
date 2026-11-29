import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { issueCertificate, listCertificates, verifyCertificate } from '../src/lib/server/certificados.mjs';
import { migrateDatabase } from '../src/lib/server/migrations.mjs';
import { getAnalyticsSubject, recordCourseObservation } from '../src/lib/server/observaciones.mjs';
import { getReputation, setReputationSource } from '../src/lib/server/reputacion.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';

test('P1 persiste certificados únicos, reputación por origen y observaciones seudónimas', async (t) => {
  const db = await PGlite.create();
  t.after(() => db.close());
  await migrateDatabase(db);
  await seedDemo(db, { local: true });
  const userId = 'alumna-demo';
  const courseId = 'pintura';

  await t.test('la verificación pública proyecta solo la instantánea emitida', async () => {
    const issue = (attemptId) => db.transaction((tx) => issueCertificate(tx, { userId, courseId, attemptId }));
    const issued = await issue('intento-1');
    await db.query('UPDATE academy.courses SET title = $1 WHERE id = $2', ['Título actualizado', courseId]);
    assert.deepEqual(await issue('intento-2'), issued);
    assert.deepEqual(Object.keys(issued).sort(), ['holder', 'issuedAt', 'title', 'token']);
    assert.equal(issued.holder, 'Lucía Demo');
    assert.deepEqual(await verifyCertificate(db, issued.token), issued);
    assert.equal(await verifyCertificate(db, 'desconocido'), null);
    assert.equal(await verifyCertificate(db, '00000000-0000-4000-8000-000000000000'), null);
    assert.deepEqual(await listCertificates(db, userId), [{ ...issued, courseId }]);
    assert.deepEqual(await listCertificates(db, 'admin-demo'), []);
  });

  await t.test('una corrección cambia el total y conserva las insignias ganadas', async () => {
    const grant = (kind, sourceId, points) => db.transaction((tx) => setReputationSource(tx, { userId, kind, sourceId, points }));
    await grant('video_question', 'aparicion-1', 1);
    await grant('video_question', 'aparicion-1', 1);
    await grant('forum_rating', 'respuesta-1', 9);
    await grant('forum_first_bonus', 'hilo-1', 2);
    const gained = await getReputation(db, userId);
    assert.deepEqual([gained.video, gained.forum, gained.total, gained.level], [1, 11, 12, 2]);
    await grant('forum_rating', 'respuesta-1', 0);
    await grant('forum_first_bonus', 'hilo-1', 0);
    const corrected = await getReputation(db, userId);
    assert.deepEqual([corrected.video, corrected.forum, corrected.total, corrected.level], [1, 0, 1, 1]);
    assert.deepEqual(corrected.badges, gained.badges);
    assert.equal(corrected.badges.length, 2);
  });

  await t.test('las entradas observadas usan un seudónimo estable y una sola fila por hora', async () => {
    await db.transaction(async (tx) => {
      await recordCourseObservation(tx, userId, courseId);
      await recordCourseObservation(tx, userId, courseId);
      const subject = await getAnalyticsSubject(tx, userId);
      assert.notEqual(subject, userId);
      const { rows } = await tx.query('SELECT subject_id, course_id FROM academy.course_observations');
      assert.deepEqual(rows, [{ subject_id: subject, course_id: courseId }]);
    });
  });
});
