import { redirect } from '@sveltejs/kit';
import { field, withForm } from '$lib/server/rutas.js';

export function load({ locals }) {
  if (locals.user) redirect(303, '/mis-cursos');
  return { googleEnabled: locals.google.enabled };
}

export const actions = {
  default: withForm(async ({ locals }, form) => {
    const result = await locals.auth.signUp({
      email: field(form, 'email'),
      name: field(form, 'name'),
      password: field(form, 'password', false),
    });
    if (result?.requiresVerification) {
      return { message: 'Consulta tu correo para confirmar el alta. Después podrás iniciar sesión.' };
    }
    redirect(303, '/mis-cursos');
  }),
};
