import { error, fail, redirect } from '@sveltejs/kit';
import { AcademiaError } from './academia.mjs';

export function requireUser({ locals }) {
  if (!locals.user) redirect(303, '/acceso');
  return locals.user;
}

export async function loadAuthorized(event, read) {
  const user = requireUser(event);
  try {
    return await read(event.locals.academia, user);
  } catch (cause) {
    if (cause instanceof AcademiaError) error(cause.status, cause.message);
    throw cause;
  }
}

export function withForm(submit, { errorField = 'error' } = {}) {
  return async (event) => {
    const form = await event.request.formData().catch(() => null);
    if (!form) return fail(400, { [errorField]: 'No se pudo leer el formulario.' });
    try {
      return await submit(event, form);
    } catch (cause) {
      if (cause instanceof AcademiaError) return fail(cause.status, { [errorField]: cause.message });
      throw cause;
    }
  };
}

export function field(form, name, trim = true) {
  const value = form.get(name);
  if (typeof value !== 'string') return '';
  return trim ? value.trim() : value;
}

export function toggle(form, name) {
  const value = field(form, name);
  if (value === 'yes') return true;
  if (value === 'no') return false;
  throw new AcademiaError(400, 'Selecciona una acción válida.');
}
