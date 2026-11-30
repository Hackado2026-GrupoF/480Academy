import { AcademiaError } from './academia.mjs';
import { listCertificates } from './certificados.mjs';
import { getReputation } from './reputacion.mjs';

const interestOptions = [
  { id: 'mecanica', label: 'Mecánica' },
  { id: 'pintura', label: 'Pintura' },
  { id: 'herramientas', label: 'Herramientas y técnicas' },
];

export async function getProfile(tx, user) {
  const { rows: [preferences] } = await tx.query(
    'SELECT interests FROM academy.profile_interests WHERE user_id = $1', [user.id],
  );
  const { rows: courses } = await tx.query(
    `SELECT c.id, c.title, count(v.id)::integer AS total,
            count(p.video_id) FILTER (WHERE p.seen)::integer AS seen
       FROM academy.courses c
       LEFT JOIN academy.videos v ON v.course_id = c.id
       LEFT JOIN academy.video_progress p ON p.video_id = v.id AND p.user_id = $1
      WHERE (c.published_at IS NOT NULL AND (c.kind = 'welcome' OR EXISTS (
              SELECT 1 FROM academy.read_grants g
               WHERE g.course_id = c.id AND g.user_id = $1 AND g.revoked_at IS NULL
            ))) OR ($2 IN ('teacher', 'admin') AND EXISTS (
              SELECT 1 FROM academy.teaching_assignments a
               WHERE a.course_id = c.id AND a.user_id = $1 AND a.revoked_at IS NULL
            ))
      GROUP BY c.id ORDER BY c.title, c.id`,
    [user.id, user.role],
  );
  return {
    name: user.name,
    interests: preferences?.interests ?? [],
    interestOptions,
    courses,
    reputation: await getReputation(tx, user.id),
    certificates: await listCertificates(tx, user.id),
  };
}

export async function saveInterests(tx, userId, selection) {
  const allowed = new Set(interestOptions.map(({ id }) => id));
  if (selection.length > allowed.size || selection.some((id) => !allowed.has(id))) {
    throw new AcademiaError(400, 'Elige los intereses de la lista.');
  }
  await tx.query(
    `INSERT INTO academy.profile_interests (user_id, interests) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET interests = EXCLUDED.interests`,
    [userId, [...new Set(selection)]],
  );
}
