import { loadAuthorized } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, async (academia, user) => ({ catalog: await academia.getCatalog(user.id) }));
}
