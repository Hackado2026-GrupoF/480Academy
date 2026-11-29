import { AcademiaError } from './academia.mjs';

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
