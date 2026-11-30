import { timingSafeEqual } from 'node:crypto';
import { json } from '@sveltejs/kit';
import { generateCourseReports } from '$lib/server/analitica.mjs';
import { clearExpiredArchives } from '$lib/server/bajas-p2.mjs';
import { getDatabase } from '$lib/server/database.mjs';
import { processForumQueue, processReportQueue } from '$lib/server/tareas-p2.mjs';

export const config = { maxDuration: 60 };

export async function POST({ request }) {
  if (!process.env.CRON_SECRET || process.env.VERCEL_ENV !== 'production') return new Response(null, { status: 404 });
  const expected = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  const supplied = Buffer.from(request.headers.get('authorization') ?? '');
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return new Response(null, { status: 401 });
  const db = getDatabase();
  const forum = await processForumQueue(db);
  const reports = await processReportQueue(db, generateCourseReports);
  await clearExpiredArchives(db);
  return json({ forum, reports });
}
