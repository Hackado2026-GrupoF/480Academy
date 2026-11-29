import { error } from '@sveltejs/kit';

export async function load({ locals, params }) {
  if (!locals.academia) error(503, 'La verificación no está disponible en este momento.');
  const certificate = await locals.academia.verifyCertificate(params.token);
  if (!certificate) error(404, 'No se ha podido verificar el certificado.');
  return { certificate };
}
