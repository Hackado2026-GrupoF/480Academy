import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { AcademiaError, assertEmailAvailable, lockRegistrationEmail, normalizeEmail } from './academia.mjs';
import { invalidateCourseLearningModels, lockAnalyticsForChange } from './analitica.mjs';
import { recordNeonRevocation } from './cuentas-p2.mjs';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
const archiveType = '480academy-account-backup';
export const archiveLimit = 1_500_000;

const subjectTables = ['course_observations', 'video_observation_batches', 'video_question_appearances',
  'forum_observations', 'learning_events', 'learning_reports'];
const userTables = ['read_grants', 'teaching_assignments', 'course_visits', 'initial_assessment_closures', 'video_progress', 'question_preferences',
  'question_answers', 'profile_interests', 'assessment_attempts', 'certificates', 'reputation_sources', 'reputation_badges',
  'course_report_settings', 'course_report_notices'];
const archiveTables = ['users', 'analytics_subjects', ...userTables, ...subjectTables,
  'forum_posts', 'forum_replies', 'forum_poll_options', 'forum_poll_votes', 'forum_read_positions', 'forum_edits'];

function backupKey(env = process.env) {
  const key = Buffer.from(env.P2_BACKUP_ENCRYPTION_KEY ?? '', 'base64');
  if (key.length !== 32) throw new AcademiaError(503, 'La copia cifrada todavía no está configurada.');
  return key;
}

function archiveNamespace(env = process.env) {
  const namespace = env.P2_BACKUP_NAMESPACE;
  if (typeof namespace !== 'string' || !/^[\w.-]{1,100}$/u.test(namespace)) {
    throw new AcademiaError(503, 'Configura el destino de las copias de este entorno.');
  }
  return namespace;
}

export function encryptArchive(snapshot, env = process.env) {
  const iv = randomBytes(12);
  const namespace = archiveNamespace(env);
  const cipher = createCipheriv('aes-256-gcm', backupKey(env), iv);
  cipher.setAAD(Buffer.from(`${archiveType}:1:${namespace}`));
  const payload = Buffer.concat([cipher.update(JSON.stringify(snapshot), 'utf8'), cipher.final()]);
  const archive = JSON.stringify({ type: archiveType, version: 1, namespace, iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'), data: payload.toString('base64') });
  if (Buffer.byteLength(archive) > archiveLimit) throw new AcademiaError(413, 'La copia es demasiado grande. Selecciona menos cuentas.');
  return archive;
}

export function decryptArchive(file, env = process.env) {
  if (typeof file !== 'string' || Buffer.byteLength(file) > archiveLimit) throw new AcademiaError(413, 'El archivo excede el tamaño admitido.');
  const key = backupKey(env);
  const namespace = archiveNamespace(env);
  try {
    const { type, version, namespace: source, iv, tag, data } = JSON.parse(file);
    if (type !== archiveType || version !== 1 || source !== namespace || typeof data !== 'string') throw new Error('format');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(`${archiveType}:1:${namespace}`));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    const decoded = Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
    const snapshot = JSON.parse(decoded);
    if (!snapshot || Object.keys(snapshot).length !== archiveTables.length ||
        archiveTables.some((table) => !Array.isArray(snapshot[table])) || !snapshot.users.length || snapshot.users.length > 100) throw new Error('shape');
    return snapshot;
  } catch {
    throw new AcademiaError(400, 'La copia está dañada, no es compatible o pertenece a otro entorno.');
  }
}

export async function requireActiveAdmin(tx, userId) {
  const { rows: [admin] } = await tx.query(`SELECT id, email FROM academy.users
    WHERE id = $1 AND role = 'admin' AND pending_delete_at IS NULL FOR SHARE`, [userId]);
  if (!admin) throw new AcademiaError(403, 'Necesitas permisos de administración.');
  return admin;
}

function uniqueTargets(actorId, values) {
  const ids = Array.isArray(values) ? [...new Set(values)] : [];
  if (!ids.length || ids.length > 100 || ids.some((id) => typeof id !== 'string' || !id.length || id.length > 255)) {
    throw new AcademiaError(400, 'Selecciona entre 1 y 100 cuentas.');
  }
  if (ids.includes(actorId)) throw new AcademiaError(403, 'La baja no admite tu propia cuenta.');
  return ids.sort();
}

export async function previewAccountPurge(tx, actorId, values) {
  await requireActiveAdmin(tx, actorId);
  const ids = uniqueTargets(actorId, values);
  const { rows: targets } = await tx.query(`SELECT id, name, email, role FROM academy.users
    WHERE id = ANY($1::text[]) AND pending_delete_at IS NULL ORDER BY name, id`, [ids]);
  if (targets.length !== ids.length) throw new AcademiaError(409, 'La selección ha cambiado. Revísala de nuevo.');
  const { rows: [counts] } = await tx.query(`SELECT
    (SELECT count(*)::integer FROM academy.assessment_attempts WHERE user_id = ANY($1::text[])) AS attempts,
    (SELECT count(*)::integer FROM academy.certificates WHERE user_id = ANY($1::text[])) AS certificates,
    (SELECT count(*)::integer FROM academy.forum_posts WHERE user_id = ANY($1::text[])) +
    (SELECT count(*)::integer FROM academy.forum_replies WHERE user_id = ANY($1::text[])) AS forum,
    (SELECT count(*)::integer FROM academy.learning_events e JOIN academy.analytics_subjects s USING (subject_id)
     WHERE s.user_id = ANY($1::text[])) AS events`, [ids]);
  return { targets, counts };
}

async function snapshotRows(tx, table, condition, ids) {
  const { rows } = await tx.query(`SELECT to_jsonb(t) AS data FROM academy.${table} t WHERE ${condition}`, [ids]);
  return rows.map(({ data }) => data);
}

async function accountSnapshot(tx, ids) {
  const byUser = 't.user_id = ANY($1::text[])';
  const selectedThreads = 'SELECT id FROM academy.forum_posts WHERE user_id = ANY($1::text[])';
  const selectedReplies = 'SELECT id FROM academy.forum_replies WHERE user_id = ANY($1::text[])';
  const snapshot = Object.create(null);
  const users = await snapshotRows(tx, 'users', 't.id = ANY($1::text[])', ids);
  snapshot.users = users.map(({ id, email, name, role, created_at, demo_batch_id }) => ({ id, email, name, role, created_at, demo_batch_id }));
  snapshot.analytics_subjects = await snapshotRows(tx, 'analytics_subjects', byUser, ids);
  for (const table of userTables) snapshot[table] = await snapshotRows(tx, table, byUser.replace('user_id', table.startsWith('course_report_') ? 'teacher_id' : 'user_id'), ids);
  for (const table of subjectTables) snapshot[table] = await snapshotRows(tx, table,
    't.subject_id IN (SELECT subject_id FROM academy.analytics_subjects WHERE user_id = ANY($1::text[]))', ids);
  snapshot.forum_posts = await snapshotRows(tx, 'forum_posts', byUser, ids);
  snapshot.forum_replies = await snapshotRows(tx, 'forum_replies', byUser, ids);
  snapshot.forum_poll_options = await snapshotRows(tx, 'forum_poll_options', `t.thread_id IN (${selectedThreads})`, ids);
  snapshot.forum_poll_votes = await snapshotRows(tx, 'forum_poll_votes', byUser, ids);
  snapshot.forum_read_positions = await snapshotRows(tx, 'forum_read_positions', byUser, ids);
  snapshot.forum_edits = await snapshotRows(tx, 'forum_edits', `t.editor_id = ANY($1::text[]) OR
    (t.reply_id IS NULL AND t.thread_id IN (${selectedThreads})) OR t.reply_id IN (${selectedReplies})`, ids);
  return snapshot;
}

function neonTarget(env = process.env) {
  const project = env.P2_NEON_PROJECT_ID;
  const branch = env.P2_NEON_BRANCH_ID;
  const token = env.P2_NEON_MANAGEMENT_TOKEN;
  const origin = env.NEON_AUTH_BASE_URL?.replace(/\/+$/u, '');
  if (!project || !/^[-\w]+$/u.test(project) || !branch || !/^br-[-\w]+$/u.test(branch) || !token || !origin) {
    throw new AcademiaError(503, 'La gestión de identidades de Neon todavía no está configurada.');
  }
  return { url: `https://console.neon.tech/api/v2/projects/${project}/branches/${branch}/auth`, token, origin };
}

async function removeNeonIdentities(subjects, { env = process.env, transport = fetch } = {}) {
  if (!subjects.length) return;
  const { url, token, origin } = neonTarget(env);
  const headers = { authorization: `Bearer ${token}` };
  const request = (url, method) => transport(url, { method, headers, redirect: 'error', signal: AbortSignal.timeout(8000) });
  const config = await request(url, 'GET');
  const body = config.ok ? await config.json() : null;
  if (body?.base_url?.replace(/\/+$/u, '') !== origin) throw new AcademiaError(503, 'El destino de Neon no coincide con este entorno.');
  for (const subject of subjects) {
    const response = await request(`${url}/users/${encodeURIComponent(subject)}`, 'DELETE');
    if (!response.ok && response.status !== 404) throw new AcademiaError(502, 'Neon Auth no confirmó la baja.');
  }
}

function mailConfiguration(env = process.env) {
  let endpoint;
  let site;
  try {
    endpoint = new URL(env.P2_BACKUP_MAIL_ENDPOINT);
    site = new URL(env.P2_BACKUP_ORIGIN);
  } catch {
    throw new AcademiaError(503, 'El correo de copias todavía no está configurado.');
  }
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || !endpoint.hostname.includes('.') ||
      site.protocol !== 'https:' || site.href !== site.origin + '/' || !env.P2_BACKUP_MAIL_KEY || !env.P2_BACKUP_MAIL_FROM) {
    throw new AcademiaError(503, 'El correo de copias todavía no está configurado.');
  }
  return { endpoint, site, token: env.P2_BACKUP_MAIL_KEY, from: env.P2_BACKUP_MAIL_FROM };
}

async function sendArchiveMail({ id, email, targets }, { env = process.env, transport = fetch } = {}) {
  const { endpoint, site, token, from } = mailConfiguration(env);
  const download = new URL(`/admin/copias/${id}`, site);
  const response = await transport(endpoint, {
    method: 'POST', signal: AbortSignal.timeout(8000), redirect: 'error',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'idempotency-key': id },
    body: JSON.stringify({ from, to: [email], subject: '480Academy · Copia de una baja',
      text: `Descarga la copia cifrada de ${targets} cuenta(s) durante las próximas 48 horas. Inicia sesión con la cuenta administradora que solicitó la operación.\n\n${download.href}` }),
  });
  if (!response.ok) throw new AcademiaError(502, 'El envío de la copia quedó pendiente.');
}

export async function startAccountPurge(tx, actor, { userIds, backup = false }, {
  env = process.env, verifyNeon = neonTarget, verifyMail = mailConfiguration,
} = {}) {
  await lockAnalyticsForChange(tx);
  await tx.query('SELECT pg_advisory_xact_lock(48003)');
  const admin = await requireActiveAdmin(tx, actor.id);
  const ids = uniqueTargets(actor.id, userIds);
  const { rows: users } = await tx.query(`SELECT id, auth_subject FROM academy.users
    WHERE id = ANY($1::text[]) AND pending_delete_at IS NULL ORDER BY id FOR UPDATE`, [ids]);
  if (users.length !== ids.length) throw new AcademiaError(409, 'La selección ha cambiado. Revísala de nuevo.');
  const { rows: [pendingOwner] } = await tx.query(`SELECT 1 FROM academy.account_purge_jobs
    WHERE actor_id = ANY($1::text[]) AND state <> 'complete' LIMIT 1`, [ids]);
  if (pendingOwner) throw new AcademiaError(409, 'Completa las bajas pendientes iniciadas por una cuenta de la selección.');
  const { rows: [linkedAdmin] } = await tx.query(`SELECT id FROM academy.users u WHERE role = 'admin' AND pending_delete_at IS NULL
    AND NOT (id = ANY($1::text[])) AND (auth_subject IS NOT NULL OR
      EXISTS (SELECT 1 FROM academy.google_identities g WHERE g.user_id = u.id)) LIMIT 1 FOR SHARE`, [ids]);
  if (!linkedAdmin) throw new AcademiaError(409, 'El piloto necesita un administrador activo vinculado.');
  if (users.some(({ auth_subject: subject }) => subject && !subject.startsWith('local:'))) verifyNeon(env);
  if (backup) {
    if (!actor.emailVerified || actor.email !== admin.email) throw new AcademiaError(403, 'Verifica tu correo antes de solicitar una copia.');
    verifyMail(env);
  }
  await tx.query(`SELECT p.id FROM academy.forum_posts p WHERE p.user_id = ANY($1::text[]) OR
    EXISTS (SELECT 1 FROM academy.forum_replies r WHERE r.thread_id = p.id AND
      (r.user_id = ANY($1::text[]) OR r.rated_by = ANY($1::text[]))) ORDER BY p.id FOR UPDATE`, [ids]);
  const copy = backup ? encryptArchive(await accountSnapshot(tx, ids), env) : null;
  for (const { auth_subject: subject } of users) {
    if (subject && !subject.startsWith('local:')) await recordNeonRevocation(tx, subject);
  }
  await tx.query('UPDATE academy.users SET pending_delete_at = clock_timestamp() WHERE id = ANY($1::text[])', [ids]);
  await tx.query('DELETE FROM academy.google_sessions WHERE user_id = ANY($1::text[])', [ids]);
  const id = randomUUID();
  await tx.query(`INSERT INTO academy.account_purge_jobs (id, actor_id, target_ids, target_count, archive, archive_until)
    VALUES ($1,$2,$3,$4,$5,CASE WHEN $5::text IS NULL THEN NULL ELSE now() + interval '48 hours' END)`, [id, actor.id, ids, ids.length, copy]);
  return id;
}

async function purgeForum(tx, ids) {
  const { rows } = await tx.query(`SELECT DISTINCT p.id FROM academy.forum_posts p LEFT JOIN academy.forum_replies r ON r.thread_id = p.id
    WHERE p.user_id = ANY($1::text[]) OR r.user_id = ANY($1::text[]) OR r.rated_by = ANY($1::text[])`, [ids]);
  const affected = rows.map(({ id }) => id);
  const { rows: posts } = await tx.query(`SELECT id FROM academy.forum_posts WHERE user_id = ANY($1::text[]) ORDER BY id FOR UPDATE`, [ids]);
  const roots = posts.map(({ id }) => id);
  const { rows: replies } = await tx.query(`SELECT id FROM academy.forum_replies WHERE user_id = ANY($1::text[])
    OR (thread_id = ANY($2::text[]) AND ai_generated)`, [ids, roots]);
  const replyIds = replies.map(({ id }) => id);
  await tx.query('DELETE FROM academy.forum_ai_operations WHERE thread_id = ANY($1::text[])', [affected]);
  await tx.query(`DELETE FROM academy.reputation_sources WHERE kind = 'forum_rating' AND source_id IN (
    SELECT id FROM academy.forum_replies WHERE id = ANY($1::text[]) OR rated_by = ANY($2::text[]))`, [replyIds, ids]);
  await tx.query("DELETE FROM academy.reputation_sources WHERE kind = 'forum_first_bonus' AND source_id = ANY($1::text[])", [affected]);
  await tx.query(`DELETE FROM academy.forum_edits WHERE editor_id = ANY($1::text[]) OR reply_id = ANY($2::text[])
    OR (reply_id IS NULL AND thread_id = ANY($3::text[]))`, [ids, replyIds, roots]);
  await tx.query('UPDATE academy.forum_replies SET parent_id = NULL WHERE parent_id = ANY($1::text[])', [replyIds]);
  await tx.query('DELETE FROM academy.forum_replies WHERE id = ANY($1::text[])', [replyIds]);
  await tx.query('UPDATE academy.forum_replies SET rated_by = NULL, rated_at = NULL, rating = NULL, rating_revision = rating_revision + 1 WHERE rated_by = ANY($1::text[])', [ids]);
  await tx.query('UPDATE academy.forum_replies SET edited_by = NULL WHERE edited_by = ANY($1::text[])', [ids]);
  await tx.query('UPDATE academy.forum_posts SET edited_by = NULL WHERE edited_by = ANY($1::text[])', [ids]);
  await tx.query('DELETE FROM academy.forum_poll_votes WHERE user_id = ANY($1::text[]) OR thread_id = ANY($2::text[])', [ids, roots]);
  await tx.query('DELETE FROM academy.forum_poll_options WHERE thread_id = ANY($1::text[])', [roots]);
  await tx.query('DELETE FROM academy.forum_read_positions WHERE user_id = ANY($1::text[]) OR thread_id = ANY($2::text[])', [ids, roots]);
  await tx.query(`UPDATE academy.forum_posts p SET user_id = NULL, continued = true, kind = 'discussion',
    title = 'Conversación del curso', body = 'Este hilo reúne respuestas de la conversación original.',
    edited_by = NULL, edited_at = NULL, operation_id = NULL, revision = 0,
    poll_ends_at = NULL, poll_closed_at = NULL, unpinned_at = NULL
    WHERE p.id = ANY($1::text[]) AND EXISTS (SELECT 1 FROM academy.forum_replies r WHERE r.thread_id = p.id)`, [roots]);
  await tx.query('DELETE FROM academy.forum_posts WHERE id = ANY($1::text[]) AND user_id = ANY($2::text[])', [roots, ids]);
  await tx.query(`UPDATE academy.forum_posts p SET last_activity_at = GREATEST(p.created_at,
    (SELECT max(r.created_at) FROM academy.forum_replies r WHERE r.thread_id = p.id)) WHERE p.id = ANY($1::text[])`, [affected]);
  await tx.query(`INSERT INTO academy.reputation_sources (kind, source_id, user_id, points)
    SELECT DISTINCT ON (p.id) 'forum_first_bonus', p.id, r.user_id, 2 FROM academy.forum_posts p
    JOIN academy.forum_replies r ON r.thread_id = p.id AND r.rating >= 7 AND r.user_id IS DISTINCT FROM p.user_id
    WHERE p.id = ANY($1::text[]) AND NOT EXISTS (SELECT 1 FROM academy.forum_replies a WHERE a.thread_id = p.id AND a.ai_generated)
    ORDER BY p.id, r.created_at, r.id`, [affected]);
}

async function purgeAccounts(tx, ids) {
  await lockAnalyticsForChange(tx);
  const { rows: related } = await tx.query(`SELECT DISTINCT course_id FROM academy.learning_events e
    JOIN academy.analytics_subjects s USING (subject_id) WHERE s.user_id = ANY($1::text[])`, [ids]);
  const courses = related.map(({ course_id }) => course_id);
  await purgeForum(tx, ids);
  await tx.query('DELETE FROM academy.course_pattern_runs WHERE course_id = ANY($1::text[])', [courses]);
  await invalidateCourseLearningModels(tx, courses);
  for (const table of subjectTables) await tx.query(`DELETE FROM academy.${table}
    WHERE subject_id IN (SELECT subject_id FROM academy.analytics_subjects WHERE user_id = ANY($1::text[]))`, [ids]);
  await tx.query('DELETE FROM academy.analytics_subjects WHERE user_id = ANY($1::text[])', [ids]);
  for (const table of [...userTables].reverse()) {
    const column = table.startsWith('course_report_') ? 'teacher_id' : 'user_id';
    await tx.query(`DELETE FROM academy.${table} WHERE ${column} = ANY($1::text[])`, [ids]);
  }
  await tx.query(`DELETE FROM academy.email_signup_reservations WHERE email IN
    (SELECT email FROM academy.users WHERE id = ANY($1::text[]))`, [ids]);
  for (const table of ['local_sessions', 'local_passwords']) {
    const { rows: [exists] } = await tx.query('SELECT to_regclass($1) IS NOT NULL AS found', [`academy.${table}`]);
    if (exists.found) await tx.query(`DELETE FROM academy.${table} WHERE user_id = ANY($1::text[])`, [ids]);
  }
  await tx.query('DELETE FROM academy.users WHERE id = ANY($1::text[]) AND pending_delete_at IS NOT NULL', [ids]);
}

export async function finishAccountPurge(db, actor, id, {
  sendMail = sendArchiveMail, removeIdentities = removeNeonIdentities,
} = {}) {
  if (!uuid.test(id)) throw new AcademiaError(404, 'Baja no disponible.');
  const lease = randomUUID();
  const job = await db.transaction(async (tx) => {
    const admin = await requireActiveAdmin(tx, actor.id);
    const { rows: [job] } = await tx.query(`SELECT *, archive_until <= now() AS expired FROM academy.account_purge_jobs
      WHERE id = $1 AND actor_id = $2 FOR UPDATE`, [id, actor.id]);
    if (!job) throw new AcademiaError(404, 'Baja no disponible.');
    if (job.state === 'complete') return null;
    if (job.state === 'processing' && new Date(job.lease_until) > new Date()) throw new AcademiaError(409, 'La baja está en curso.');
    if (job.archive && !job.email_sent_at && (!actor.emailVerified || actor.email !== admin.email)) {
      throw new AcademiaError(409, 'La copia requiere un correo verificado y vigente.');
    }
    const { rows: identities } = await tx.query(`SELECT auth_subject FROM academy.users
      WHERE id = ANY($1::text[]) AND pending_delete_at IS NOT NULL AND auth_subject IS NOT NULL AND auth_subject NOT LIKE 'local:%'`, [job.target_ids]);
    await tx.query(`UPDATE academy.account_purge_jobs SET state = 'processing', lease_id = $2,
      lease_until = now() + interval '12 minutes', archive_until = CASE WHEN archive IS NOT NULL AND email_sent_at IS NULL
      THEN now() + interval '48 hours' ELSE archive_until END WHERE id = $1`, [id, lease]);
    return { ...job, email: admin.email, identities: identities.map(({ auth_subject }) => auth_subject) };
  });
  if (!job) return true;
  try {
    if (job.archive && !job.email_sent_at) {
      await sendMail({ id, email: job.email, targets: job.target_count });
      await db.query('UPDATE academy.account_purge_jobs SET email_sent_at = now() WHERE id = $1 AND lease_id = $2', [id, lease]);
    }
    await removeIdentities(job.identities);
    return await db.transaction(async (tx) => {
      await lockAnalyticsForChange(tx);
      await tx.query('SELECT pg_advisory_xact_lock(48003)');
      await requireActiveAdmin(tx, actor.id);
      const { rows: [current] } = await tx.query('SELECT target_ids FROM academy.account_purge_jobs WHERE id = $1 AND lease_id = $2 FOR UPDATE', [id, lease]);
      if (!current) return false;
      await purgeAccounts(tx, current.target_ids);
      await tx.query(`UPDATE academy.account_purge_jobs SET state = 'complete', target_ids = '{}',
        completed_at = now(), lease_id = NULL, lease_until = NULL WHERE id = $1`, [id]);
      return true;
    });
  } catch (error) {
    await db.query(`UPDATE academy.account_purge_jobs SET state = 'retry', lease_id = NULL, lease_until = NULL
      WHERE id = $1 AND lease_id = $2`, [id, lease]);
    if (!(error instanceof AcademiaError)) console.error('Falló una baja administrativa pendiente.');
    return false;
  }
}

export async function listAccountPurges(tx, actorId) {
  await tx.query(`UPDATE academy.account_purge_jobs SET archive = NULL, archive_until = NULL
    WHERE actor_id = $1 AND archive_until <= now() AND (state = 'complete' OR email_sent_at IS NOT NULL)`, [actorId]);
  const { rows } = await tx.query(`SELECT id, target_count AS count, state, created_at AS "createdAt",
    archive IS NOT NULL AND archive_until > now() AS downloadable FROM academy.account_purge_jobs
    WHERE actor_id = $1 ORDER BY created_at DESC LIMIT 10`, [actorId]);
  return rows;
}

export async function clearExpiredArchives(db) {
  await db.query(`UPDATE academy.account_purge_jobs SET archive = NULL, archive_until = NULL
    WHERE archive_until <= now() AND (state = 'complete' OR email_sent_at IS NOT NULL)`);
}

export async function getAccountArchive(tx, actorId, id) {
  await requireActiveAdmin(tx, actorId);
  if (!uuid.test(id)) throw new AcademiaError(404, 'Copia no disponible.');
  const { rows: [copy] } = await tx.query(`SELECT archive FROM academy.account_purge_jobs
    WHERE id = $1 AND actor_id = $2 AND archive_until > now()`, [id, actorId]);
  if (!copy?.archive) throw new AcademiaError(404, 'Copia no disponible.');
  return copy.archive;
}

async function insertRows(tx, table, rows) {
  if (!rows.length) return;
  if (table === 'users') {
    await tx.query(`INSERT INTO academy.users (id, email, name, role, created_at, demo_batch_id, restored_at)
      SELECT id, email, name, role, created_at, demo_batch_id, clock_timestamp()
      FROM jsonb_populate_recordset(NULL::academy.users, $1::jsonb)`, [JSON.stringify(rows)]);
    return;
  }
  const fields = table === 'forum_edits' ?
    'thread_id,course_id,reply_id,revision,title,body,saved_at,editor_id' : null;
  await tx.query(`INSERT INTO academy.${table}${fields ? ` (${fields})` : ''}
    SELECT ${fields ?? '*'} FROM jsonb_populate_recordset(NULL::academy.${table}, $1::jsonb)`, [JSON.stringify(rows)]);
}

async function importSnapshot(tx, snapshot) {
  const emails = snapshot.users.map(({ email }) => normalizeEmail(email));
  const ids = snapshot.users.map(({ id }) => id);
  for (const email of [...emails].sort()) {
    await lockRegistrationEmail(tx, email);
    await assertEmailAvailable(tx, email);
  }
  const { rows: [duplicate] } = await tx.query('SELECT 1 FROM academy.users WHERE email = ANY($1::text[]) OR id = ANY($2::text[]) LIMIT 1', [emails, ids]);
  if (duplicate) throw new AcademiaError(409, 'Ya existe un correo o identificador de esta copia.');
  await tx.query("SELECT set_config('academy.skip_learning_events', 'on', true)");
  for (const table of archiveTables) {
    if (table === 'forum_posts') {
      const fresh = [];
      for (const post of snapshot.forum_posts) {
        const { rows } = await tx.query(`UPDATE academy.forum_posts p SET
          user_id = restored.user_id, continued = false, kind = restored.kind, title = restored.title, body = restored.body,
          edited_by = restored.edited_by, edited_at = restored.edited_at, revision = restored.revision,
          operation_id = restored.operation_id, poll_ends_at = restored.poll_ends_at,
          poll_closed_at = restored.poll_closed_at, unpinned_at = restored.unpinned_at
          FROM jsonb_populate_record(NULL::academy.forum_posts, $1::jsonb) restored
          WHERE p.id = restored.id AND p.course_id = restored.course_id AND p.continued RETURNING p.id`, [JSON.stringify(post)]);
        if (!rows.length) fresh.push(post);
      }
      await insertRows(tx, table, fresh);
    } else if (table === 'course_report_settings') {
      await insertRows(tx, table, snapshot[table].map((row) => ({ ...row, enabled: false, next_run_at: null })));
    } else if (table === 'learning_reports') {
      await insertRows(tx, table, snapshot[table].filter((row) => row.model_version_id === null));
    } else {
      await insertRows(tx, table, snapshot[table]);
    }
  }
  return { users: ids.length, events: snapshot.learning_events.length, certificates: snapshot.certificates.length };
}

export async function restoreAccounts(tx, actorId, archive, { preview = false, env = process.env } = {}) {
  await lockAnalyticsForChange(tx);
  await tx.query('SELECT pg_advisory_xact_lock(48003)');
  await requireActiveAdmin(tx, actorId);
  const snapshot = decryptArchive(archive, env);
  if (preview) await tx.query('SAVEPOINT preview_restore');
  try {
    const result = await importSnapshot(tx, snapshot);
    if (preview) await tx.query('ROLLBACK TO SAVEPOINT preview_restore');
    return result;
  } catch (error) {
    if (preview) await tx.query('ROLLBACK TO SAVEPOINT preview_restore');
    if (error?.code?.startsWith('23')) throw new AcademiaError(409, 'La copia contiene un identificador ocupado o una referencia que falta en este curso.');
    throw error;
  }
}
