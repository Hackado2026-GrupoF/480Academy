import { createHash, randomUUID } from 'node:crypto';
import { ordenarLista, proyectarCatalogo, resumirTema } from '../domain/catalogo.mjs';
import { videoQuestionCues } from './bancos-preguntas.mjs';
import { verifyCertificate } from './certificados.mjs';
import { forumView } from './foro.mjs';
import { recordCourseObservation } from './observaciones.mjs';
import { recommendationScores, unitRecommendationScores } from './recomendaciones.mjs';

const roles = new Set(['student', 'teacher', 'admin']);
const modes = new Set(['fixed', 'adaptive']);
const privileged = (role) => role === 'teacher' || role === 'admin';
const iso = (value) => value == null ? null : new Date(value).toISOString();

export class AcademiaError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'AcademiaError';
    this.status = status;
  }
}

export function normalizeEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
    throw new AcademiaError(400, 'Introduce un correo válido.');
  }
  return email;
}

export function requireName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > 120) throw new AcademiaError(400, 'Introduce un nombre válido.');
  return name;
}

export async function lockRegistrationEmail(tx, email) {
  await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('academy.email:' || $1, 0))", [email]);
}

export async function assertEmailAvailable(tx, email) {
  const { rows } = await tx.query(`
    SELECT 1 FROM academy.users WHERE email = $1
    UNION ALL
    SELECT 1 FROM academy.email_signup_reservations WHERE email = $1 AND expires_at > now()
    LIMIT 1`, [email]);
  if (rows.length) throw new AcademiaError(409, 'El correo ya está en uso.');
}

export function authSubjectHash(subject) {
  return createHash('sha256').update('neon:').update(subject).digest('hex');
}

export async function assertAuthSubjectAllowed(tx, subject) {
  const { rows } = await tx.query(
    'SELECT 1 FROM academy.auth_revocations WHERE subject_hash = $1 AND expires_at > now()',
    [authSubjectHash(subject)],
  );
  if (rows.length) throw new AcademiaError(401, 'La sesión ha caducado.');
}

export async function grantWelcome(tx, userId) {
  const { rows } = await tx.query(`
    SELECT id FROM academy.courses
    WHERE kind = 'welcome' AND published_at IS NOT NULL FOR SHARE`);
  if (!rows[0]) throw new AcademiaError(503, 'La bienvenida todavía no está disponible.');
  await tx.query(
    'INSERT INTO academy.read_grants (user_id, course_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
    [userId, rows[0].id],
  );
}

export function withTrustedEmail(profile, email, verified) {
  Object.defineProperties(profile, {
    email: { value: email },
    emailVerified: { value: verified === true },
  });
  return profile;
}

function identityProfile(row, identity) {
  const { id, name, role, email } = row;
  const matchesEmail = typeof identity.email === 'string' && identity.email.trim().toLowerCase() === email;
  return withTrustedEmail({ id, name, role }, email, matchesEmail && identity.emailVerified === true);
}

export async function restoredStudentForRecovery(tx, email, startedAt = null) {
  await lockRegistrationEmail(tx, email);
  const { rows: [user] } = await tx.query(`
    SELECT u.id, u.email, u.name, u.role FROM academy.users u
    WHERE u.email = $1 AND u.role = 'student' AND u.pending_delete_at IS NULL
      AND u.restored_at IS NOT NULL AND u.auth_subject IS NULL
      AND ($2::timestamptz IS NULL OR u.restored_at <= $2)
      AND NOT EXISTS (SELECT 1 FROM academy.google_identities g WHERE g.user_id = u.id)
    FOR UPDATE OF u`, [email, startedAt]);
  if (!user) throw new AcademiaError(409, 'No se encontró una cuenta de alumno disponible para recuperar con ese correo.');
  return user;
}

async function recoverNeonProfile(tx, identity) {
  if (identity.emailVerified !== true || typeof identity.id !== 'string' ||
      !identity.id.trim() || identity.id.length > 255 || identity.id.startsWith('local:')) {
    throw new AcademiaError(403, 'Verifica el correo de tu acceso antes de recuperar la cuenta.');
  }
  const email = normalizeEmail(identity.email);
  const restored = await restoredStudentForRecovery(tx, email);
  await assertAuthSubjectAllowed(tx, identity.id);
  try {
    await tx.query('UPDATE academy.users SET auth_subject = $2, restored_at = NULL WHERE id = $1',
      [restored.id, identity.id]);
  } catch (failure) {
    if (failure?.code === '23505') throw new AcademiaError(409, 'Ese acceso por correo ya está vinculado a otra cuenta.');
    throw failure;
  }
  return identityProfile(restored, identity);
}

export async function provisionProfile(tx, identity) {
  const { id: subject } = identity;
  if (typeof subject !== 'string' || !subject.trim() || subject.length > 255) {
    throw new AcademiaError(401, 'La identidad de la sesión no es válida.');
  }

  async function findProfile() {
    const { rows: [known] } = await tx.query(
      'SELECT id, name, role, email, pending_delete_at FROM academy.users WHERE auth_subject = $1 FOR SHARE',
      [subject],
    );
    if (!known) return null;
    if (known.pending_delete_at) throw new AcademiaError(401, 'La cuenta no está disponible.');
    return identityProfile(known, identity);
  }

  const known = await findProfile();
  if (known) return known;
  const email = normalizeEmail(identity.email);
  const name = requireName(identity.name);
  await lockRegistrationEmail(tx, email);
  await assertAuthSubjectAllowed(tx, subject);

  const inserted = (await tx.query(
    'INSERT INTO academy.users (id, auth_subject, email, name) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id, name, role, email',
    [randomUUID(), subject, email, name],
  )).rows[0];
  if (!inserted) {
    // An existing subject may come from a simultaneous first request. An email
    // match alone can also be a reserved synthetic profile and grants no role.
    const concurrent = await findProfile();
    if (concurrent) return concurrent;
    throw new AcademiaError(409, 'El correo ya está en uso.');
  }

  await grantWelcome(tx, inserted.id);
  await tx.query('DELETE FROM academy.email_signup_reservations WHERE email = $1', [email]);
  return identityProfile(inserted, identity);
}

async function requireUser(tx, id) {
  const { rows } = await tx.query(
    "SELECT u.id, u.name, u.role FROM academy.users u WHERE u.id = $1 AND to_jsonb(u)->>'pending_delete_at' IS NULL FOR SHARE", [id],
  );
  if (!rows[0]) throw new AcademiaError(401, 'Inicia sesión para continuar.');
  return rows[0];
}

async function requireAdmin(tx, id) {
  const user = await requireUser(tx, id);
  if (user.role !== 'admin') throw new AcademiaError(403, 'Necesitas permisos de administración.');
  return user;
}

function courseView(row, mayEdit = false) {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    kind: row.kind,
    body: row.body,
    mode: row.mode,
    createdAt: iso(row.created_at),
    publishedAt: iso(row.published_at),
    mayEdit,
  };
}

async function canEdit(tx, user, courseId) {
  if (!privileged(user.role)) return false;
  const { rows } = await tx.query(
    'SELECT 1 FROM academy.teaching_assignments WHERE user_id = $1 AND course_id = $2 AND revoked_at IS NULL',
    [user.id, courseId],
  );
  return rows.length > 0;
}

async function authorizedCourse(tx, userId, courseId, scope) {
  if (scope !== 'read' && scope !== 'edit') throw new TypeError('Permiso de curso desconocido.');
  const user = await requireUser(tx, userId);
  const lock = scope === 'edit' ? 'FOR UPDATE' : 'FOR SHARE';
  const row = (await tx.query('SELECT * FROM academy.courses WHERE id = $1 ' + lock, [courseId])).rows[0];
  if (!row) throw new AcademiaError(404, 'Curso no disponible.');

  const mayEdit = await canEdit(tx, user, courseId);
  if (mayEdit) return courseView(row, true);
  if (!row.published_at) throw new AcademiaError(404, 'Curso no disponible.');
  if (scope === 'edit') throw new AcademiaError(403, 'Necesitas una asignación docente para editar el curso.');
  if (row.kind === 'welcome') return courseView(row);

  const { rows } = await tx.query(
    'SELECT 1 FROM academy.read_grants WHERE user_id = $1 AND course_id = $2 AND revoked_at IS NULL',
    [userId, courseId],
  );
  if (rows.length === 0) throw new AcademiaError(403, 'El curso está bloqueado.');
  return courseView(row);
}

async function recordVisit(tx, userId, courseId) {
  await tx.query(
    'INSERT INTO academy.course_visits AS visits (user_id, course_id) VALUES ($1,$2) ON CONFLICT (user_id,course_id) DO UPDATE SET visited_at = GREATEST(visits.visited_at, EXCLUDED.visited_at)',
    [userId, courseId],
  );
  await recordCourseObservation(tx, userId, courseId);
}

function videoView(row) {
  return {
    id: row.id,
    courseId: row.course_id,
    topicId: row.topic_id,
    title: row.title,
    position: row.position,
    src: row.src,
    sourceUrl: row.source_url,
    mime: row.mime,
    creator: row.creator,
    width: row.width,
    height: row.height,
    durationSeconds: row.duration_seconds,
    license: row.license,
    licenseUrl: row.license_url,
  };
}

async function authorizedVideo(tx, course, videoId) {
  const { rows } = await tx.query(
    'SELECT * FROM academy.videos WHERE id = $1 AND course_id = $2 FOR SHARE', [videoId, course.id],
  );
  if (!rows[0]) throw new AcademiaError(404, 'Vídeo no disponible.');
  return videoView(rows[0]);
}

async function videosWithProgress(tx, userId, courseId) {
  const scores = await unitRecommendationScores(tx, userId, courseId);
  const { rows } = await tx.query(
    'SELECT v.id, v.topic_id, v.title, v.position, p.seen, p.last_started_at, p.resume_seconds FROM academy.videos v LEFT JOIN academy.video_progress p ON p.video_id = v.id AND p.user_id = $1 WHERE v.course_id = $2',
    [userId, courseId],
  );
  return rows.map((row) => ({
    id: row.id,
    topicId: row.topic_id,
    title: row.title,
    position: row.position,
    seen: row.seen ?? false,
    lastStartedAt: iso(row.last_started_at),
    resumeSeconds: row.resume_seconds ?? 0,
    interest: scores.get(row.id) ?? null,
  }));
}

function orderedVideos(mode, videos) {
  const progress = new Map(videos.map(({ id, resumeSeconds }) => [id, resumeSeconds]));
  return ordenarLista(mode, videos).map((item) => ({
    ...item, kind: 'video', resumeSeconds: progress.get(item.id),
  }));
}

async function editMembership(db, actorId, userId, courseId, enabled, teaching) {
  if (typeof enabled !== 'boolean') throw new AcademiaError(400, 'El estado del permiso no es válido.');
  return db.transaction(async (tx) => {
    // Serialize changes to the permission matrix and the last-admin check.
    await tx.query('SELECT pg_advisory_xact_lock(48003)');
    await requireAdmin(tx, actorId);
    const { rows } = await tx.query(
      'SELECT id, role FROM academy.users WHERE id = $1 AND pending_delete_at IS NULL FOR UPDATE', [userId],
    );
    const target = rows[0];
    if (!target) throw new AcademiaError(404, 'Cuenta no disponible.');
    const course = (await tx.query(
      'SELECT id, kind FROM academy.courses WHERE id = $1 FOR SHARE', [courseId],
    )).rows[0];
    if (!course) throw new AcademiaError(404, 'Curso no disponible.');
    if (teaching && enabled && !privileged(target.role)) {
      throw new AcademiaError(400, 'La cuenta necesita un rol docente o administrativo.');
    }
    if (!teaching && !enabled && course.kind === 'welcome') {
      throw new AcademiaError(400, 'La bienvenida está disponible para todas las cuentas.');
    }

    // Only these two server-defined SQL identifiers enter the statement.
    const relation = teaching ? 'teaching_assignments' : 'read_grants';
    const dateField = teaching ? 'assigned_at' : 'granted_at';
    if (enabled) {
      await tx.query(
        'INSERT INTO academy.' + relation + ' AS membership (user_id, course_id) VALUES ($1,$2) ON CONFLICT (user_id,course_id) DO UPDATE SET revoked_at = NULL, ' + dateField + ' = EXCLUDED.' + dateField + ' WHERE membership.revoked_at IS NOT NULL',
        [userId, courseId],
      );
    } else {
      await tx.query(
        'UPDATE academy.' + relation + ' SET revoked_at = now() WHERE user_id = $1 AND course_id = $2 AND revoked_at IS NULL',
        [userId, courseId],
      );
    }
  });
}

export function createAcademia(db) {
  function withCourseAccess(userId, courseId, scope, callback) {
    return db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock_shared(48008)');
      return callback(tx, await authorizedCourse(tx, userId, courseId, scope));
    });
  }

  function withVideoAccess(userId, courseId, videoId, callback) {
    return withCourseAccess(userId, courseId, 'read', async (tx, course) =>
      callback(tx, { course, video: await authorizedVideo(tx, course, videoId) }));
  }

  return {
    withCourseAccess,
    withVideoAccess,
    withProfileAccess: (userId, callback) => db.transaction(async (tx) => callback(tx, await requireUser(tx, userId))),
    withAdminAccess: (userId, callback) => db.transaction(async (tx) => callback(tx, await requireAdmin(tx, userId))),
    verifyCertificate: (token) => verifyCertificate(db, token),

    provision: (identity) => db.transaction((tx) => provisionProfile(tx, identity)),
    recoverNeon: (identity) => db.transaction((tx) => recoverNeonProfile(tx, identity)),

    async registerEmail(email, sendRegistration) {
      const address = normalizeEmail(email);
      return db.transaction(async (tx) => {
        await lockRegistrationEmail(tx, address);
        await assertEmailAvailable(tx, address);
        const { identity, verified } = await sendRegistration();
        if (normalizeEmail(identity.email) !== address) {
          throw new AcademiaError(409, 'La identidad no corresponde al correo del alta.');
        }
        if (verified) {
          await provisionProfile(tx, identity);
        } else {
          await tx.query('DELETE FROM academy.email_signup_reservations WHERE expires_at <= now()');
          await tx.query(`
            INSERT INTO academy.email_signup_reservations (email, expires_at)
            VALUES ($1, now() + interval '24 hours')`, [address]);
        }
        return { requiresVerification: !verified };
      });
    },

    async getUser(userId) {
      const { rows } = await db.query(
        'SELECT id, name, role FROM academy.users WHERE id = $1 AND pending_delete_at IS NULL', [userId],
      );
      return rows[0] ?? null;
    },

    async getCatalog(userId) {
      return db.transaction(async (tx) => {
        const user = await requireUser(tx, userId);
        const { rows } = await tx.query(
          'SELECT c.id, c.title, c.summary, c.kind, c.published_at, c.created_at, a.user_id IS NOT NULL AS assigned, g.granted_at, v.visited_at FROM academy.courses c LEFT JOIN academy.teaching_assignments a ON a.course_id = c.id AND a.user_id = $1 AND a.revoked_at IS NULL LEFT JOIN academy.read_grants g ON g.course_id = c.id AND g.user_id = $1 AND g.revoked_at IS NULL LEFT JOIN academy.course_visits v ON v.course_id = c.id AND v.user_id = $1',
          [userId],
        );
        const cards = new Map(rows.map(({ id, title, summary, kind }) => [id, { title, summary, kind }]));
        const scores = await recommendationScores(tx, userId, rows);
        return proyectarCatalogo(rows.map((row) => ({
          id: row.id,
          createdAt: iso(row.created_at),
          publishedAt: iso(row.published_at),
          isWelcome: row.kind === 'welcome',
          mayEdit: privileged(user.role) && row.assigned,
          hasReadGrant: row.granted_at != null,
          grantedAt: iso(row.granted_at),
          visitedAt: iso(row.visited_at),
          interest: scores.get(row.id) ?? null,
        }))).map((entry) => ({ ...entry, ...cards.get(entry.id) }));
      });
    },

    async getCourse(userId, courseId, { visit = true } = {}) {
      return withCourseAccess(userId, courseId, 'read', async (tx, course) => {
        let items = [];
        if (course.kind !== 'welcome') {
          const videos = await videosWithProgress(tx, userId, courseId);
          if (course.kind === 'flat') {
            items = orderedVideos(course.mode, videos.filter(({ topicId }) => topicId == null));
          } else {
            const { rows } = await tx.query(
              'SELECT id, title, position FROM academy.topics WHERE course_id = $1', [courseId],
            );
            const byTopic = new Map(rows.map(({ id }) => [id, []]));
            for (const video of videos) byTopic.get(video.topicId)?.push(video);
          const topics = rows.map((row) => {
            const videos = byTopic.get(row.id);
            const pending = videos.filter(({ seen }) => !seen);
            const interest = pending.length && pending.every((video) => Number.isFinite(video.interest)) ?
              pending.reduce((total, video) => total + video.interest, 0) / pending.length : null;
            return { ...row, ...resumirTema(videos), interest };
          });
            items = ordenarLista(course.mode, topics).map((item) => ({ ...item, kind: 'topic' }));
          }
        }
        if (visit) await recordVisit(tx, userId, courseId);
        return { ...course, items };
      });
    },

    async getTopic(userId, courseId, topicId) {
      return withCourseAccess(userId, courseId, 'read', async (tx, course) => {
        const { rows } = await tx.query(
          'SELECT id, title, mode FROM academy.topics WHERE id = $1 AND course_id = $2', [topicId, courseId],
        );
        if (course.kind !== 'thematic' || !rows[0]) throw new AcademiaError(404, 'Tema no disponible.');
        const topic = rows[0];
        const videos = await videosWithProgress(tx, userId, courseId);
        await recordVisit(tx, userId, courseId);
        return { course, topic: { ...topic, items: orderedVideos(topic.mode, videos.filter((v) => v.topicId === topicId)) } };
      });
    },

    async getVideo(userId, courseId, videoId) {
      return withVideoAccess(userId, courseId, videoId, async (tx, { course, video }) => {
        const { rows: [stored] } = await tx.query(
          'SELECT resume_seconds, seen, seen_origin, revision FROM academy.video_progress WHERE user_id = $1 AND video_id = $2',
          [userId, videoId],
        );
        const { rows: [preference] } = await tx.query(
          'SELECT enabled FROM academy.question_preferences WHERE user_id = $1', [userId],
        );
        const questions = await videoQuestionCues(tx, video);
        await recordVisit(tx, userId, courseId);
        return {
          course,
          video,
          progress: {
            resumeSeconds: stored?.resume_seconds ?? 0,
            seen: stored?.seen ?? false,
            seenOrigin: stored?.seen_origin ?? null,
            revision: stored?.revision ?? 0,
          },
          questions,
          questionsEnabled: preference?.enabled ?? true,
        };
      });
    },

    async getForum(userId, courseId) {
      return withCourseAccess(userId, courseId, 'read', async (tx, course) => {
        await recordVisit(tx, userId, courseId);
        return forumView(tx, course, userId);
      });
    },

    async getAdmin(userId) {
      return db.transaction(async (tx) => {
        await requireAdmin(tx, userId);
        const { rows: users } = await tx.query(`
          SELECT u.id, u.name, u.role, u.email, u.demo_batch_id AS "batchId",
                 u.pending_delete_at AS "pendingDeleteAt",
                 u.auth_subject IS NOT NULL AS "passwordLinked",
                 EXISTS (SELECT 1 FROM academy.google_identities g WHERE g.user_id = u.id) AS "googleLinked"
          FROM academy.users u
          ORDER BY u.name, u.id`);
        const { rows: courseRows } = await tx.query('SELECT id, title, kind, published_at FROM academy.courses ORDER BY title, id');
        const { rows: grants } = await tx.query('SELECT user_id, course_id, granted_at FROM academy.read_grants WHERE revoked_at IS NULL');
        const { rows: assignments } = await tx.query('SELECT user_id, course_id, assigned_at FROM academy.teaching_assignments WHERE revoked_at IS NULL');
        return {
          users,
          courses: courseRows.map(({ id, title, kind, published_at }) => ({ id, title, kind, publishedAt: iso(published_at) })),
          readGrants: grants.map(({ user_id, course_id, granted_at }) => ({
            userId: user_id, courseId: course_id, grantedAt: iso(granted_at),
          })),
          teachingAssignments: assignments.map(({ user_id, course_id, assigned_at }) => ({
            userId: user_id, courseId: course_id, assignedAt: iso(assigned_at),
          })),
        };
      });
    },

    setReadGrant: (actorId, userId, courseId, enabled) => editMembership(db, actorId, userId, courseId, enabled, false),
    setTeachingAssignment: (actorId, userId, courseId, enabled) => editMembership(db, actorId, userId, courseId, enabled, true),

    async setRole(actorId, userId, role) {
      if (!roles.has(role)) throw new AcademiaError(400, 'El rol no es válido.');
      return db.transaction(async (tx) => {
        await tx.query('SELECT pg_advisory_xact_lock(48003)');
        await requireAdmin(tx, actorId);
        if (actorId === userId) throw new AcademiaError(403, 'No puedes cambiar tu propio rol.');
        const { rows: [target] } = await tx.query(
          'SELECT role FROM academy.users WHERE id = $1 AND pending_delete_at IS NULL FOR UPDATE', [userId],
        );
        if (!target) throw new AcademiaError(404, 'Cuenta no disponible.');
        if (target.role === 'admin') {
          const { rows: [check] } = await tx.query(
            'SELECT academy.has_other_admin($1) AS allowed', [userId],
          );
          if (!check.allowed) throw new AcademiaError(409, 'El piloto necesita al menos otro administrador vinculado.');
        }
        const { rows } = await tx.query(
          'UPDATE academy.users SET role = $2 WHERE id = $1 RETURNING id, name, role', [userId, role],
        );
        return rows[0];
      });
    },

    async createCourse(actorId, { id, title, summary = '', kind = 'flat', body = '', mode = 'fixed' }) {
      if (typeof id !== 'string' || id.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id) ||
        (kind !== 'flat' && kind !== 'thematic') || !modes.has(mode) ||
        typeof title !== 'string' || !title.trim() || title.length > 180 ||
        typeof summary !== 'string' || summary.length > 500 || typeof body !== 'string' || body.length > 10000) {
        throw new AcademiaError(400, 'Revisa los datos del curso.');
      }
      return db.transaction(async (tx) => {
        await requireAdmin(tx, actorId);
        const { rows } = await tx.query(
          'INSERT INTO academy.courses (id,kind,title,summary,body,mode) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING RETURNING *',
          [id, kind, title.trim(), summary.trim(), body, mode],
        );
        if (!rows[0]) throw new AcademiaError(409, 'Ya existe un curso con ese identificador.');
        return courseView(rows[0]);
      });
    },
  };
}
