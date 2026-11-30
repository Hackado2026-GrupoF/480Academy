import { randomUUID } from 'node:crypto';

const tokenPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;
const fields = 'public_token, holder, course_title, issued_at';

function certificateView(row) {
  return { token: row.public_token, holder: row.holder, title: row.course_title, issuedAt: new Date(row.issued_at).toISOString() };
}

export async function issueCertificate(tx, { userId, courseId, attemptId }) {
  const { rows: [issued] } = await tx.query(
    `INSERT INTO academy.certificates (public_token, user_id, course_id, attempt_id, holder, course_title)
     SELECT $1, u.id, c.id, $4, u.name, c.title
       FROM academy.users u CROSS JOIN academy.courses c WHERE u.id = $2 AND c.id = $3
     ON CONFLICT (user_id, course_id) DO NOTHING
     RETURNING ${fields}`,
    [randomUUID(), userId, courseId, attemptId],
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
    `SELECT ${fields}, course_id FROM academy.certificates WHERE user_id = $1 ORDER BY issued_at DESC, course_id`,
    [userId],
  );
  return rows.map((row) => ({ ...certificateView(row), courseId: row.course_id }));
}
