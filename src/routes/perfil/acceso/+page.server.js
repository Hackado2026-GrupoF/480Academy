import { redirect } from '@sveltejs/kit';
import { AcademiaError } from '$lib/server/academia.mjs';
import { readAccountMethods } from '$lib/server/google-auth.mjs';
import { field, loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

function methods(academia, userId) {
  return academia.withProfileAccess(userId, (tx) => readAccountMethods(tx, userId));
}

export function load(event) {
  return loadAuthorized(event, async (academia, user) => ({
    methods: await methods(academia, user.id),
    googleEnabled: event.locals.google.enabled,
    recentlyGoogle: await event.locals.google.isRecent(user.id),
    linkedNow: event.url.searchParams.get('google') === 'vinculado',
  }));
}

export const actions = {
  google: withForm(async (event) => {
    const user = requireUser(event);
    if (!(await event.locals.auth.isRecent?.(user.id))) {
      throw new AcademiaError(403, 'Vuelve a iniciar sesión para vincular Google.');
    }
    redirect(303, await event.locals.google.start(user.id));
  }),

  password: withForm(async (event, form) => {
    const user = requireUser(event);
    if (!(await event.locals.google.isRecent(user.id))) {
      throw new AcademiaError(403, 'Vuelve a iniciar sesión con Google para añadir una contraseña.');
    }
    const access = await methods(event.locals.academia, user.id);
    if (access.passwordLinked) throw new AcademiaError(409, 'La cuenta ya tiene acceso por correo.');
    const intent = field(form, 'intent');
    if (intent !== 'create' && intent !== 'confirm') throw new AcademiaError(400, 'Selecciona una acción válida.');
    const result = await event.locals.auth.connectPassword({
      email: access.email,
      name: user.name,
      password: field(form, 'password', false),
      confirm: intent === 'confirm',
    });
    if (result.requiresVerification) {
      return { message: 'Confirma tu correo. Después vuelve a esta página y vincula la contraseña.' };
    }
    await event.locals.google.connectPassword(user.id, result.identity);
    return { message: 'La contraseña está vinculada a tu cuenta.' };
  }),
};
