import { requestCertificateMint } from '$lib/server/certificados.mjs';
import { getProfile, saveInterests } from '$lib/server/perfil.mjs';
import { field, loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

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
  mint: withForm(async (event, form) => {
    const { id } = requireUser(event);
    await event.locals.academia.withProfileAccess(id, (tx) =>
      requestCertificateMint(tx, id, field(form, 'certificate')));
    return { mintMessage: 'Solicitud de interés registrada.' };
  }),
};
