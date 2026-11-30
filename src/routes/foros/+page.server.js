import { loadAuthorized } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, async (academia, user) => {
    const catalog = await academia.getCatalog(user.id);
    const forums = catalog
      .filter((entry) => entry.action === 'open')
      .map(({ id, title, kind }) => ({ id, title, general: kind === 'welcome' }))
      .sort((a, b) => Number(b.general) - Number(a.general));
    return { forums };
  });
}
