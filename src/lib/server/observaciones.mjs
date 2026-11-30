import { randomUUID } from 'node:crypto';

export async function getAnalyticsSubject(tx, userId) {
  const table = 'academy.analytics_subjects';
  const find = async () => (await tx.query(`SELECT subject_id FROM ${table} WHERE user_id = $1`, [userId])).rows[0];
  const existing = await find();
  if (existing) return existing.subject_id;
  const { rows: [created] } = await tx.query(
    `INSERT INTO ${table} (user_id, subject_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING subject_id`,
    [userId, randomUUID()],
  );
  return created?.subject_id ?? (await find()).subject_id;
}

export async function recordCourseObservation(tx, userId, courseId) {
  await tx.query(
    `INSERT INTO academy.course_observations (subject_id, course_id, hour_start)
     VALUES ($1, $2, date_trunc('hour', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') ON CONFLICT DO NOTHING`,
    [await getAnalyticsSubject(tx, userId), courseId],
  );
}
