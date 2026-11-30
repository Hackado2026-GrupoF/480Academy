import { error, redirect } from '@sveltejs/kit';
import { AcademiaError } from '$lib/server/academia.mjs';

export async function GET({ locals }) {
  let destination;
  try {
    destination = await locals.google.finish();
  } catch (cause) {
    if (cause instanceof AcademiaError) error(cause.status, cause.message);
    throw cause;
  }
  redirect(303, destination);
}
