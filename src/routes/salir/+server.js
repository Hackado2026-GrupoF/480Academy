import { error, redirect } from '@sveltejs/kit';
import { AcademiaError } from '$lib/server/academia.mjs';

export async function POST({ locals, request, url }) {
  if (request.headers.get('origin') !== url.origin) error(403, 'Origen de la solicitud no autorizado.');
  try {
    await locals.auth.signOut();
  } catch (cause) {
    if (cause instanceof AcademiaError) error(cause.status, cause.message);
    throw cause;
  }
  redirect(303, '/acceso');
}
