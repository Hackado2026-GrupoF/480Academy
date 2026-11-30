import { error, redirect } from '@sveltejs/kit';
import { AcademiaError } from '$lib/server/academia.mjs';

export async function POST({ locals }) {
  if (locals.user) redirect(303, '/mis-cursos');
  let destination;
  try {
    destination = await locals.google.start();
  } catch (cause) {
    if (cause instanceof AcademiaError) error(cause.status, cause.message);
    throw cause;
  }
  redirect(303, destination);
}
