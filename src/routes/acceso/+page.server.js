import { redirect } from '@sveltejs/kit';
import { demo } from '$lib/fixtures/p0.mjs';
import { AcademiaError } from '$lib/server/academia.mjs';
import { field, withForm } from '$lib/server/rutas.js';

export function load({ locals }) {
  if (locals.user) redirect(303, '/mis-cursos');
  const localDemo = locals.localDemo === true;
  const localAccounts = localDemo ? demo.accounts.map(({ id, name, role }) => ({ id, name, role })) : [];
  return { localDemo, localAccounts, googleEnabled: locals.google.enabled };
}

export const actions = {
  entrar: withForm(async ({ locals }, form) => {
    await locals.auth.signIn({ email: field(form, 'email'), password: field(form, 'password', false) });
    redirect(303, '/mis-cursos');
  }),
  recuperar: withForm(async ({ locals }, form) => {
    if (locals.user) redirect(303, '/mis-cursos');
    if (locals.localDemo) throw new AcademiaError(404, 'Recuperación no disponible en el ensayo local.');
    await locals.auth.recover({ email: field(form, 'email'), password: field(form, 'password', false) });
    redirect(303, '/mis-cursos');
  }),
  local: withForm(async ({ locals }, form) => {
    if (!locals.localDemo) throw new AcademiaError(404, 'Acceso de ensayo no disponible.');
    await locals.auth.signInLocal(field(form, 'accountId'));
    redirect(303, '/mis-cursos');
  }),
};
