import { loadAuthorized } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, async (academia, user) => ({
    course: await academia.getCourse(user.id, event.params.courseId),
  }));
}
