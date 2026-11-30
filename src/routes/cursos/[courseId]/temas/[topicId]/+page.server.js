import { loadAuthorized } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, async (academia, user) => {
    const { courseId, topicId } = event.params;
    const course = await academia.getCourse(user.id, courseId, { visit: false });
    const { topic } = await academia.getTopic(user.id, courseId, topicId);
    return { course, topic };
  });
}
