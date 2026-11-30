import { getProfile, saveInterests } from '$lib/server/perfil.mjs';
import { loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, async (academia, user) => ({
    profile: await academia.withProfileAccess(user.id, getProfile),
  }));
}

export const actions = {
  interests: withForm(async (event, form) => {
    const { id } = requireUser(event);
    await event.locals.academia.withProfileAccess(id, (tx) => saveInterests(tx, id, form.getAll('interests')));
    return { message: 'Intereses guardados.' };
  }),
};
