import { loadAuthorized } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) => academia.getForum(user.id, event.params.courseId));
}
