import { randomUUID } from 'node:crypto';
import { AcademiaError } from './academia.mjs';

export const defaultVideoOrigins = ['https://upload.wikimedia.org', 'https://commons.wikimedia.org'];
export const videoMimes = ['video/webm', 'video/mp4', 'video/ogg'];

export function videoOrigins(env = process.env) {
  const configured = (env.ACADEMY_VIDEO_ORIGINS ?? '').split(',').map((value) => value.trim()).filter(Boolean);
  return configured.length ? configured : defaultVideoOrigins;
}

function httpsUrl(value, message) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new AcademiaError(400, message);
  }
  if (url.protocol !== 'https:' || url.username || url.password || value.length > 2000) {
    throw new AcademiaError(400, message);
  }
  return url;
}

function text(value, max, message) {
  const result = typeof value === 'string' ? value.trim() : '';
  if (!result || result.length > max) throw new AcademiaError(400, message);
  return result;
}

function positiveNumber(value, { integer = false, max }) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0 || number > max || (integer && !Number.isInteger(number))) return null;
  return number;
}

export function validateVideo(input, origins = videoOrigins()) {
  const title = text(input.title, 120, 'Introduce un título de hasta 120 caracteres.');
  const src = httpsUrl(typeof input.src === 'string' ? input.src.trim() : '', 'Introduce la URL HTTPS del archivo de vídeo.');
  if (!origins.includes(src.origin)) {
    throw new AcademiaError(400, 'El vídeo debe estar alojado en un origen autorizado: ' + origins.join(', ') + '.');
  }
  const sourceUrl = httpsUrl(typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '',
    'Introduce la URL HTTPS de la página de origen del vídeo.');
  const licenseUrl = httpsUrl(typeof input.licenseUrl === 'string' ? input.licenseUrl.trim() : '',
    'Introduce la URL HTTPS de la licencia.');
  if (!videoMimes.includes(input.mime)) throw new AcademiaError(400, 'Selecciona un formato de vídeo admitido.');
  const width = positiveNumber(input.width, { integer: true, max: 8192 });
  const height = positiveNumber(input.height, { integer: true, max: 8192 });
  const durationSeconds = positiveNumber(input.durationSeconds, { max: 24 * 60 * 60 });
  if (!width || !height || !durationSeconds) {
    throw new AcademiaError(400, 'Indica el ancho, el alto y la duración del vídeo.');
  }
  return {
    title,
    src: src.href,
    sourceUrl: sourceUrl.href,
    mime: input.mime,
    creator: text(input.creator, 200, 'Indica la autoría del vídeo.'),
    license: text(input.license, 120, 'Indica la licencia del vídeo.'),
    licenseUrl: licenseUrl.href,
    width,
    height,
    durationSeconds,
  };
}

async function readLists(tx, course) {
  if (course.kind === 'welcome') return [];
  if (course.kind === 'flat') {
    const { rows } = await tx.query(
      'SELECT id, title, position FROM academy.videos WHERE course_id = $1 AND topic_id IS NULL ORDER BY position, id COLLATE "C"',
      [course.id],
    );
    return [{ id: '', title: 'Vídeos', mode: course.mode, items: rows }];
  }
  const { rows: topics } = await tx.query(
    'SELECT id, title, position, mode FROM academy.topics WHERE course_id = $1 ORDER BY position, id COLLATE "C"',
    [course.id],
  );
  const { rows: videos } = await tx.query(
    'SELECT id, title, position, topic_id FROM academy.videos WHERE course_id = $1 ORDER BY position, id COLLATE "C"',
    [course.id],
  );
  return [
    { id: '', title: 'Temas', mode: course.mode, items: topics },
    ...topics.map((topic) => ({
      id: topic.id, title: topic.title, mode: topic.mode, items: videos.filter((video) => video.topic_id === topic.id),
    })),
  ];
}

export async function editorView(tx, course) {
  return { course, lists: await readLists(tx, course) };
}

export async function updateCourse(tx, course, { title, summary, body }) {
  if (!title || title.length > 120 || summary.length > 300 || body.length > 8000) {
    throw new AcademiaError(400, 'Introduce un título de hasta 120 caracteres y revisa la longitud de los textos.');
  }
  await tx.query(
    'UPDATE academy.courses SET title = $1, summary = $2, body = $3 WHERE id = $4',
    [title, summary, body, course.id],
  );
}

export async function publishCourse(tx, course) {
  await tx.query('UPDATE academy.courses SET published_at = COALESCE(published_at, now()) WHERE id = $1', [course.id]);
}

async function requireList(tx, course, listId) {
  const list = (await readLists(tx, course)).find(({ id }) => id === listId);
  if (!list) throw new AcademiaError(404, 'Lista no encontrada.');
  return list;
}

export async function updateMode(tx, course, listId, mode) {
  if (mode !== 'fixed' && mode !== 'adaptive') throw new AcademiaError(400, 'Selecciona un modo de lista.');
  const list = await requireList(tx, course, listId);
  if (list.id) {
    await tx.query('UPDATE academy.topics SET mode = $1 WHERE id = $2 AND course_id = $3', [mode, list.id, course.id]);
  } else {
    await tx.query('UPDATE academy.courses SET mode = $1 WHERE id = $2', [mode, course.id]);
  }
}

export async function addVideo(tx, course, input, origins = videoOrigins()) {
  if (course.kind === 'welcome') throw new AcademiaError(400, 'La bienvenida no admite vídeos.');
  const listId = typeof input.listId === 'string' ? input.listId : '';
  if (course.kind === 'thematic' && !listId) throw new AcademiaError(400, 'Selecciona el tema del vídeo.');
  if (course.kind === 'flat' && listId) throw new AcademiaError(400, 'Este curso no tiene temas.');
  if (listId) await requireList(tx, course, listId);
  const video = validateVideo(input, origins);
  const topicId = listId || null;
  const { rows: [{ next }] } = await tx.query(`
    SELECT COALESCE(MAX(position), 0) + 1 AS next FROM academy.videos
    WHERE course_id = $1 AND topic_id IS NOT DISTINCT FROM $2`, [course.id, topicId]);
  const id = 'video-' + randomUUID();
  await tx.query(`
    INSERT INTO academy.videos
      (id,course_id,topic_id,title,position,src,source_url,mime,creator,width,height,duration_seconds,license,license_url)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
  [id, course.id, topicId, video.title, next, video.src, video.sourceUrl, video.mime, video.creator,
    video.width, video.height, video.durationSeconds, video.license, video.licenseUrl]);
  return id;
}

export async function moveUnit(tx, course, listId, unitId, direction) {
  if (direction !== 'up' && direction !== 'down') throw new AcademiaError(400, 'Elige una dirección válida.');
  const list = await requireList(tx, course, listId);
  const index = list.items.findIndex(({ id }) => id === unitId);
  if (index < 0) throw new AcademiaError(404, 'Unidad no encontrada.');
  const unit = list.items[index];
  const neighbor = list.items[index + (direction === 'up' ? -1 : 1)];
  if (!neighbor) return;

  const scratch = list.items.at(-1).position + 1;
  const setPosition = course.kind === 'thematic' && !list.id
    ? 'UPDATE academy.topics SET position = $1 WHERE id = $2 AND course_id = $3'
    : 'UPDATE academy.videos SET position = $1 WHERE id = $2 AND course_id = $3';
  await tx.query(setPosition, [scratch, unit.id, course.id]);
  await tx.query(setPosition, [unit.position, neighbor.id, course.id]);
  await tx.query(setPosition, [neighbor.position, unit.id, course.id]);
}
