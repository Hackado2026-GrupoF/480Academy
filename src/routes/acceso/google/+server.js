import { error, redirect } from '@sveltejs/kit';
import { AcademiaError } from '$lib/server/academia.mjs';

export async function POST({ locals, request }) {
  if (locals.user) redirect(303, '/mis-cursos');
  const form = await request.formData().catch(() => null);
  const intent = form?.get('intent');
  if (intent !== 'access' && intent !== 'recover') error(400, 'Selecciona una acción de acceso.');
  let destination;
  try {
    destination = await locals.google.start(null, { recover: intent === 'recover' });
  } catch (cause) {
    if (cause instanceof AcademiaError) error(cause.status, cause.message);
    throw cause;
  }
  redirect(303, destination);
}
