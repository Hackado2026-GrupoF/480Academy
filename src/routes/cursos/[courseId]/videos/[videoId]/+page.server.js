import { loadAuthorized } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) =>
    academia.getVideo(user.id, event.params.courseId, event.params.videoId));
}
