import { randomInt, randomUUID } from 'node:crypto';
import {
  AcademiaError, assertEmailAvailable, authSubjectHash, lockRegistrationEmail,
} from './academia.mjs';

const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/iu;
const givenNames = ['Alba', 'Clara', 'Daniel', 'Elena', 'Gabriel', 'Inés', 'Leo', 'Nora', 'Sara', 'Teo'];
const surnames = ['Abeto', 'Almendra', 'Brisa', 'Cerezo', 'Lago', 'Luna', 'Olmo', 'Rocío', 'Sol', 'Vega'];

function validateBatchId(batchId) {
  if (typeof batchId !== 'string' || !uuidPattern.test(batchId)) {
    throw new AcademiaError(400, 'El identificador del lote no es válido.');
  }
  return batchId.toLowerCase();
}

function csvField(value) {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function batchCsv(batchId, users) {
  const header = 'id,nombre,correo,lote,rol,estado_acceso';
  const rows = users.map((user) =>
    [user.id, user.name, user.email, batchId, user.role, user.accessStatus].map(csvField).join(','));
  return [header, ...rows, ''].join('\r\n');
}

export async function readStudentBatch(tx, batchId) {
  const id = validateBatchId(batchId);
  const { rows: [batch] } = await tx.query(
    'SELECT requested_count, created_at FROM academy.student_batches WHERE id = $1', [id],
  );
  if (!batch) throw new AcademiaError(404, 'No se ha encontrado el lote.');
  const { rows: users } = await tx.query(`
    SELECT u.id, u.name, u.email, u.role,
           CASE WHEN u.pending_delete_at IS NOT NULL THEN 'baja pendiente'
                WHEN u.auth_subject IS NOT NULL OR EXISTS (
                  SELECT 1 FROM academy.google_identities g WHERE g.user_id = u.id
                ) THEN 'habilitado'
                ELSE 'sin acceso'
           END AS "accessStatus"
    FROM academy.users u WHERE u.demo_batch_id = $1 ORDER BY u.name, u.id`, [id]);
  return {
    batchId: id,
    requestedCount: batch.requested_count,
    createdAt: new Date(batch.created_at).toISOString(),
    users,
    csv: batchCsv(id, users),
  };
}

export async function createStudentBatch(tx, { count, batchId = randomUUID() }) {
  if (!Number.isInteger(count) || count < 1 || count > 100) {
    throw new AcademiaError(400, 'Elige entre 1 y 100 alumnos.');
  }
  const id = validateBatchId(batchId);
  const { rows: [created] } = await tx.query(`
    INSERT INTO academy.student_batches (id, requested_count) VALUES ($1,$2)
    ON CONFLICT (id) DO NOTHING RETURNING id`, [id, count]);
  if (!created) {
    const previous = await readStudentBatch(tx, id);
    if (previous.requestedCount !== count) throw new AcademiaError(409, 'El lote ya existe con otro tamaño.');
    return previous;
  }

  for (let index = 0; index < count; index += 1) {
    let inserted = false;
    for (let attempt = 0; attempt < 5 && !inserted; attempt += 1) {
      const userId = randomUUID();
      const email = 'alumno-' + userId + '@480academy.example';
      const name = givenNames[randomInt(givenNames.length)] + ' ' + surnames[randomInt(surnames.length)] + ' de prueba';
      await lockRegistrationEmail(tx, email);
      try {
        await assertEmailAvailable(tx, email);
      } catch (failure) {
        if (failure instanceof AcademiaError && failure.status === 409) continue;
        throw failure;
      }
      const { rows } = await tx.query(`
        INSERT INTO academy.users (id, email, name, demo_batch_id) VALUES ($1,$2,$3,$4)
        ON CONFLICT DO NOTHING RETURNING id`, [userId, email, name, id]);
      inserted = rows.length > 0;
    }
    if (!inserted) throw new AcademiaError(409, 'No se pudo reservar un correo único para el lote.');
  }
  return readStudentBatch(tx, id);
}

export async function recordNeonRevocation(tx, authSubject) {
  if (!authSubject) return;
  const subjectHash = authSubjectHash(authSubject);
  await tx.query('DELETE FROM academy.auth_revocations WHERE expires_at <= now()');
  await tx.query(`
    INSERT INTO academy.auth_revocations (subject_hash, expires_at)
    VALUES ($1, now() + interval '24 hours')
    ON CONFLICT (subject_hash) DO UPDATE SET revoked_at = EXCLUDED.revoked_at, expires_at = EXCLUDED.expires_at`, [subjectHash]);
}
