import { randomUUID } from 'node:crypto';
import { AcademiaError } from './academia.mjs';

const tokenPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;
const fields = 'public_token, holder, course_title, issued_at';

function certificateView(row) {
  return { token: row.public_token, holder: row.holder, title: row.course_title, issuedAt: new Date(row.issued_at).toISOString() };
}

export async function issueCertificate(tx, { userId, courseId, attemptId = null, source = 'final' }) {
  const { rows: [issued] } = await tx.query(
    `INSERT INTO academy.certificates (public_token, user_id, course_id, attempt_id, holder, course_title, source)
     SELECT $1, u.id, c.id, $4, u.name, c.title, $5
       FROM academy.users u CROSS JOIN academy.courses c WHERE u.id = $2 AND c.id = $3
     ON CONFLICT (user_id, course_id) DO NOTHING
     RETURNING ${fields}`,
    [randomUUID(), userId, courseId, attemptId, source],
  );
  if (issued) return certificateView(issued);
  const { rows: [existing] } = await tx.query(
    `SELECT ${fields} FROM academy.certificates WHERE user_id = $1 AND course_id = $2`,
    [userId, courseId],
  );
  if (!existing) throw new Error('No se pudo conservar la emisión del certificado.');
  return certificateView(existing);
}

export async function verifyCertificate(tx, token) {
  if (typeof token !== 'string' || !tokenPattern.test(token)) return null;
  const { rows: [certificate] } = await tx.query(
    `SELECT ${fields} FROM academy.certificates WHERE public_token = $1`,
    [token],
  );
  return certificate ? certificateView(certificate) : null;
}

export async function listCertificates(tx, userId) {
  const { rows } = await tx.query(
    `SELECT ${fields}, course_id, mint_requested_at
       FROM academy.certificates WHERE user_id = $1 ORDER BY issued_at DESC, course_id`,
    [userId],
  );
  return rows.map((row) => ({
    ...certificateView(row), courseId: row.course_id,
    ...(row.mint_requested_at ? { mintRequestedAt: new Date(row.mint_requested_at).toISOString() } : {}),
  }));
}

export async function requestCertificateMint(tx, userId, token) {
  if (typeof token !== 'string' || !tokenPattern.test(token)) {
    throw new AcademiaError(404, 'Certificado no disponible.');
  }
  const { rows: [row] } = await tx.query(
    `UPDATE academy.certificates SET mint_requested_at = coalesce(mint_requested_at, now())
       WHERE public_token = $1 AND user_id = $2 RETURNING mint_requested_at`,
    [token, userId],
  );
  if (!row) throw new AcademiaError(404, 'Certificado no disponible.');
  return new Date(row.mint_requested_at).toISOString();
}
