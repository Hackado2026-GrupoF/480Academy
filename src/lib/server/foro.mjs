import { randomUUID } from 'node:crypto';
import { AcademiaError } from './academia.mjs';
import { getAnalyticsSubject } from './observaciones.mjs';
import { setReputationSource } from './reputacion.mjs';

const types = new Set(['discussion', 'announcement', 'poll']);
const requestPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const usefulScore = 7;
const quickReplyMs = 15 * 60 * 1000;
const iso = (value) => value == null ? null : new Date(value).toISOString();

function boundedText(value, limit, message) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > limit) throw new AcademiaError(400, message);
  return text;
}

function integer(value, min, max, message) {
  if (!/^\d+$/.test(value) || !Number.isInteger(Number(value)) || value < min || value > max) {
    throw new AcademiaError(400, message);
  }
  return Number(value);
}

function requestId(value) {
  if (!requestPattern.test(value)) throw new AcademiaError(400, 'Vuelve a abrir el formulario del foro.');
  return value;
}

function requireTeacher(course) {
  if (!course.mayEdit) throw new AcademiaError(403, 'Necesitas una asignación docente en este curso.');
}

function requiresSpecialPermission(kind) {
  return kind === 'announcement' || kind === 'poll';
}

async function lockThread(tx, courseId, id) {
  const { rows: [thread] } = await tx.query(
    'SELECT * FROM academy.forum_posts WHERE id = $1 AND course_id = $2 FOR UPDATE',
    [id, courseId],
  );
  if (!thread) throw new AcademiaError(404, 'No se ha encontrado el hilo.');
  return thread;
}

async function findReply(tx, thread, id) {
  const { rows: [reply] } = await tx.query(
    'SELECT * FROM academy.forum_replies WHERE id = $1 AND thread_id = $2 AND course_id = $3',
    [id, thread.id, thread.course_id],
  );
  if (!reply) throw new AcademiaError(404, 'No se ha encontrado la respuesta.');
  return reply;
}

async function observe(tx, userId, courseId, kind) {
  const subject = await getAnalyticsSubject(tx, userId);
  await tx.query(
    'INSERT INTO academy.forum_observations (subject_id, course_id, kind) VALUES ($1, $2, $3)',
    [subject, courseId, kind],
  );
}

function pollOptions(input) {
  const options = (typeof input === 'string' ? input : '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const distinct = new Set(options.map((option) => option.toLocaleLowerCase('es')));
  if (options.length < 2 || options.length > 12 || distinct.size !== options.length ||
      options.some((option) => option.length > 160)) {
    throw new AcademiaError(400, 'Escribe entre 2 y 12 opciones distintas de hasta 160 caracteres.');
  }
  return options;
}

export async function publishThread(tx, course, userId, input) {
  const { kind = 'discussion' } = input;
  if (!types.has(kind)) throw new AcademiaError(400, 'Tipo de publicación no válido.');
  if (requiresSpecialPermission(kind)) requireTeacher(course);
  const operation = requestId(input.requestId);
  const title = boundedText(input.title, 120, 'Escribe un título de hasta 120 caracteres.');
  const body = boundedText(input.body, 5000, 'Escribe un mensaje de hasta 5000 caracteres.');
  const options = kind === 'poll' ? pollOptions(input.options) : [];
  const duration = kind === 'poll' && input.duration
    ? integer(input.duration, 1, 525600, 'Indica un plazo válido en minutos, hasta un año.')
    : null;
  const { rows: [inserted] } = await tx.query(
    `INSERT INTO academy.forum_posts
       (id, course_id, user_id, kind, title, body, operation_id, created_at, poll_ends_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, clock_timestamp(), clock_timestamp() + $8::integer * interval '1 minute')
     ON CONFLICT (course_id, user_id, operation_id) DO NOTHING RETURNING id`,
    [randomUUID(), course.id, userId, kind, title, body, operation, duration],
  );
  if (!inserted) {
    const { rows: [existing] } = await tx.query(
      'SELECT id FROM academy.forum_posts WHERE course_id = $1 AND user_id = $2 AND operation_id = $3',
      [course.id, userId, operation],
    );
    return existing.id;
  }
  if (options.length) {
    await tx.query(
      `INSERT INTO academy.forum_poll_options (thread_id, position, label)
       SELECT $1, position, label FROM unnest($2::text[]) WITH ORDINALITY AS option(label, position)`,
      [inserted.id, options],
    );
  }
  await observe(tx, userId, course.id, 'thread');
  return inserted.id;
}

export async function replyToThread(tx, course, userId, input) {
  const thread = await lockThread(tx, course.id, input.threadId);
  const parentId = input.replyId || null;
  if (parentId) await findReply(tx, thread, parentId);
  const operation = requestId(input.requestId) + ':' + thread.id + ':' + (parentId ?? '');
  const body = boundedText(input.body, 5000, 'Escribe una respuesta de hasta 5000 caracteres.');
  const { rows: [inserted] } = await tx.query(
    `INSERT INTO academy.forum_replies (id, thread_id, course_id, parent_id, user_id, body, operation_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (course_id, user_id, operation_id) DO NOTHING RETURNING id, created_at::text AS created_at`,
    [randomUUID(), thread.id, course.id, parentId, userId, body, operation],
  );
  if (!inserted) {
    const { rows: [existing] } = await tx.query(
      'SELECT id FROM academy.forum_replies WHERE course_id = $1 AND user_id = $2 AND operation_id = $3',
      [course.id, userId, operation],
    );
    return existing.id;
  }

  if (parentId) {
    await tx.query(
      `WITH RECURSIVE ancestors AS (
         SELECT id, parent_id FROM academy.forum_replies WHERE id = $1 AND thread_id = $2
         UNION
         SELECT r.id, r.parent_id
         FROM academy.forum_replies r JOIN ancestors a ON r.id = a.parent_id
         WHERE r.thread_id = $2
       )
       UPDATE academy.forum_replies SET last_activity_at = GREATEST(last_activity_at, $3::timestamptz)
       WHERE id IN (SELECT id FROM ancestors)`,
      [parentId, thread.id, inserted.created_at],
    );
  }
  await tx.query(
    'UPDATE academy.forum_posts SET last_activity_at = GREATEST(last_activity_at, $2::timestamptz) WHERE id = $1',
    [thread.id, inserted.created_at],
  );
  await observe(tx, userId, course.id, 'reply');
  return inserted.id;
}

export async function editMessage(tx, course, userId, input) {
  const thread = await lockThread(tx, course.id, input.threadId);
  const reply = input.replyId ? await findReply(tx, thread, input.replyId) : null;
  const message = reply ?? thread;
  const teacherMayEdit = !reply && course.mayEdit && requiresSpecialPermission(thread.kind);
  if (message.user_id !== userId && !teacherMayEdit) {
    throw new AcademiaError(403, 'No tienes permiso para editar este mensaje.');
  }
  if (!reply && requiresSpecialPermission(thread.kind)) requireTeacher(course);
  const title = reply ? null : boundedText(input.title, 120, 'Escribe un título de hasta 120 caracteres.');
  const body = boundedText(input.body, 5000, 'Escribe un mensaje de hasta 5000 caracteres.');
  const revision = integer(input.revision, 0, 2 ** 31 - 1, 'Revisa la revisión del mensaje.');
  if (body === message.body && title === (message.title ?? null)) return;
  if (message.revision !== revision) {
    throw new AcademiaError(409, 'El mensaje ha cambiado. Actualiza el foro antes de editar.');
  }
  await tx.query(
    `INSERT INTO academy.forum_edits
       (thread_id, course_id, reply_id, revision, title, body, saved_at, editor_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [thread.id, course.id, reply?.id ?? null, message.revision, message.title ?? null, message.body,
      message.edited_at ?? message.created_at, message.edited_by ?? message.user_id],
  );
  if (reply) {
    await tx.query(
      `UPDATE academy.forum_replies SET body = $2, edited_at = clock_timestamp(),
         edited_by = $3, revision = revision + 1 WHERE id = $1`,
      [reply.id, body, userId],
    );
  } else {
    await tx.query(
      `UPDATE academy.forum_posts SET title = $2, body = $3, edited_at = clock_timestamp(),
         edited_by = $4, revision = revision + 1 WHERE id = $1`,
      [thread.id, title, body, userId],
    );
  }
}

export async function deactivateSpecial(tx, course, _userId, input) {
  requireTeacher(course);
  const thread = await lockThread(tx, course.id, input.threadId);
  if (thread.kind === 'announcement') {
    await tx.query('UPDATE academy.forum_posts SET unpinned_at = clock_timestamp() WHERE id = $1 AND unpinned_at IS NULL',
      [thread.id]);
    return;
  }
  if (thread.kind !== 'poll') throw new AcademiaError(400, 'La publicación no está fijada.');
  await tx.query(
    `UPDATE academy.forum_posts SET poll_closed_at = clock_timestamp()
     WHERE id = $1 AND poll_closed_at IS NULL AND (poll_ends_at IS NULL OR poll_ends_at > clock_timestamp())`,
    [thread.id],
  );
}

export async function castVote(tx, course, userId, input) {
  const thread = await lockThread(tx, course.id, input.threadId);
  if (thread.kind !== 'poll') throw new AcademiaError(404, 'No se ha encontrado la encuesta.');
  const position = integer(input.position, 1, 12, 'Selecciona una opción válida.');
  const { rows: [existing] } = await tx.query(
    'SELECT position FROM academy.forum_poll_votes WHERE thread_id = $1 AND user_id = $2',
    [thread.id, userId],
  );
  if (existing?.position === position) return;
  if (existing) throw new AcademiaError(409, 'Ya has votado en esta encuesta.');
  const { rows: [poll] } = await tx.query(
    `SELECT p.poll_closed_at IS NULL AND (p.poll_ends_at IS NULL OR p.poll_ends_at > clock_timestamp()) AS active,
       EXISTS (SELECT 1 FROM academy.forum_poll_options WHERE thread_id = p.id AND position = $2) AS valid
     FROM academy.forum_posts p WHERE p.id = $1`,
    [thread.id, position],
  );
  if (!poll.active) throw new AcademiaError(409, 'La encuesta está cerrada. Actualiza el foro para ver los resultados.');
  if (!poll.valid) throw new AcademiaError(400, 'Selecciona una opción válida.');
  await tx.query(
    'INSERT INTO academy.forum_poll_votes (thread_id, user_id, position) VALUES ($1, $2, $3)',
    [thread.id, userId, position],
  );
  await observe(tx, userId, course.id, 'vote');
}

export async function rateReply(tx, course, userId, input) {
  requireTeacher(course);
  const thread = await lockThread(tx, course.id, input.threadId);
  const reply = await findReply(tx, thread, input.replyId);
  if (!reply.user_id) throw new AcademiaError(400, 'Solo se pueden valorar aportaciones de alumnos.');
  if (reply.user_id === userId) throw new AcademiaError(403, 'No puedes valorar una respuesta propia.');
  const score = integer(input.score, 0, 10, 'Indica una puntuación entera del 0 al 10.');
  const revision = integer(input.revision, 0, 2 ** 31 - 1, 'Revisa la versión de la valoración.');
  if (reply.rating === score) return;
  if (reply.rating_revision !== revision) {
    throw new AcademiaError(409, 'La valoración ha cambiado. Actualiza el foro antes de corregirla.');
  }
  await tx.query(
    `UPDATE academy.forum_replies SET rating = $2, rated_by = $3, rated_at = clock_timestamp(),
       rating_revision = rating_revision + 1 WHERE id = $1`,
    [reply.id, score, userId],
  );

  const quick = new Date(reply.created_at) - new Date(thread.created_at) <= quickReplyMs;
  const earnsPoints = score >= usefulScore && reply.user_id !== thread.user_id;
  await setReputationSource(tx, {
    userId: reply.user_id, kind: 'forum_rating', sourceId: reply.id,
    points: earnsPoints ? score + Number(quick) : 0,
  });
  const { rows: [first] } = await tx.query(
    `SELECT user_id FROM academy.forum_replies WHERE thread_id = $1 AND rating >= $2 AND user_id IS DISTINCT FROM $3
      AND NOT EXISTS (SELECT 1 FROM academy.forum_replies WHERE thread_id = $1 AND ai_generated)
     ORDER BY created_at, id LIMIT 1`,
    [thread.id, usefulScore, thread.user_id],
  );
  await setReputationSource(tx, {
    userId: first?.user_id ?? thread.user_id, kind: 'forum_first_bonus', sourceId: thread.id, points: first ? 2 : 0,
  });
}

export async function markThreadRead(tx, course, userId, input) {
  const thread = await lockThread(tx, course.id, input.threadId);
  await tx.query(
    `INSERT INTO academy.forum_read_positions (thread_id, user_id, last_read_at)
     SELECT id, $2, COALESCE(last_activity_at, created_at) FROM academy.forum_posts WHERE id = $1
     ON CONFLICT (thread_id, user_id) DO UPDATE SET last_read_at =
       GREATEST(academy.forum_read_positions.last_read_at, EXCLUDED.last_read_at)`,
    [thread.id, userId],
  );
}

function messageView(row, canEdit) {
  return {
    id: row.id, body: row.body, author: row.author, createdAt: iso(row.created_at), editedAt: iso(row.edited_at),
    canEdit, ...(canEdit ? { revision: row.revision } : {}), replies: [],
  };
}

export async function forumView(tx, course, userId) {
  const { rows: threads } = await tx.query(
    `SELECT p.*, COALESCE(u.name, 'Foro del curso') AS author, COALESCE(p.last_activity_at, p.created_at) AS last_activity,
       (p.kind = 'announcement' AND p.unpinned_at IS NULL) OR
       (p.kind = 'poll' AND p.poll_closed_at IS NULL AND
         (p.poll_ends_at IS NULL OR p.poll_ends_at > statement_timestamp())) AS pinned
     FROM academy.forum_posts p LEFT JOIN academy.users u ON u.id = p.user_id
     WHERE p.course_id = $1 ORDER BY pinned DESC, last_activity DESC, p.id`,
    [course.id],
  );
  const posts = new Map(threads.map((row) => {
    const canEdit = requiresSpecialPermission(row.kind) ? course.mayEdit : row.user_id === userId;
    return [row.id, {
      ...messageView(row, canEdit), title: row.title, kind: row.kind, pinned: row.pinned,
      lastActivityAt: iso(row.last_activity), resolved: false, newReplies: 0,
      ...(row.kind === 'poll' ? { poll: { active: row.pinned, endsAt: iso(row.poll_ends_at), options: [] } } : {}),
    }];
  }));
  if (!posts.size) return { course, posts: [] };
  const threadIds = [...posts.keys()];
  const { rows: replies } = await tx.query(
    `SELECT r.*, COALESCE(u.name, 'Respuesta generada por IA') AS author, (r.user_id IS DISTINCT FROM $2 AND
       (seen.last_read_at IS NULL OR r.created_at > seen.last_read_at)) AS is_new,
       (r.user_id IS NOT NULL AND r.user_id IS DISTINCT FROM p.user_id AND r.rating >= $3) AS useful
     FROM academy.forum_replies r LEFT JOIN academy.users u ON u.id = r.user_id
     JOIN academy.forum_posts p ON p.id = r.thread_id
     LEFT JOIN academy.forum_read_positions seen ON seen.thread_id = r.thread_id AND seen.user_id = $2
     WHERE r.thread_id = ANY($1::text[]) ORDER BY r.last_activity_at DESC, r.id`,
    [threadIds, userId, usefulScore],
  );
  const replyViews = new Map(replies.map((row) => [row.id, {
    ...messageView(row, row.user_id === userId), lastActivityAt: iso(row.last_activity_at), rating: row.rating,
    ...(course.mayEdit && row.user_id && row.user_id !== userId ? { ratingRevision: row.rating_revision } : {}),
  }]));
  for (const row of replies) {
    const thread = posts.get(row.thread_id);
    const parent = row.parent_id ? replyViews.get(row.parent_id) : thread;
    parent.replies.push(replyViews.get(row.id));
    if (row.is_new) thread.newReplies += 1;
    if (row.useful) thread.resolved = true;
  }
  if (course.mayEdit) {
    const versions = new Map(threads.map(({ id, revision }) => [id, revision]));
    const replyVersions = new Map(replies.map(({ id, revision }) => [id, revision]));
    const { rows: edits } = await tx.query(
      `SELECT e.*, u.name AS editor FROM academy.forum_edits e JOIN academy.users u ON u.id = e.editor_id
       WHERE e.thread_id = ANY($1::text[]) ORDER BY e.revision DESC`,
      [threadIds],
    );
    for (const row of edits) {
      const target = row.reply_id ? replyViews.get(row.reply_id) : posts.get(row.thread_id);
      const currentRevision = row.reply_id ? replyVersions.get(row.reply_id) : versions.get(row.thread_id);
      if (target && row.revision < currentRevision) {
        (target.history ??= []).push({ title: row.title, body: row.body, editor: row.editor, savedAt: iso(row.saved_at) });
      }
    }
  }
  if (threads.some(({ kind }) => kind === 'poll')) {
    const { rows: options } = await tx.query(
      `SELECT o.thread_id, o.position, o.label, COUNT(v.user_id)::integer AS votes,
         COALESCE(BOOL_OR(v.user_id = $2), FALSE) AS selected
       FROM academy.forum_poll_options o
       LEFT JOIN academy.forum_poll_votes v ON v.thread_id = o.thread_id AND v.position = o.position
       WHERE o.thread_id = ANY($1::text[]) GROUP BY o.thread_id, o.position ORDER BY o.position`,
      [threadIds, userId],
    );
    for (const row of options) {
      const poll = posts.get(row.thread_id).poll;
      poll.options.push({ position: row.position, label: row.label, selected: row.selected,
        ...(poll.active ? {} : { votes: row.votes }) });
    }
  }
  return { course, posts: [...posts.values()] };
}
