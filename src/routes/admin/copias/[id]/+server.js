import { error } from '@sveltejs/kit';
import { AcademiaError } from '$lib/server/academia.mjs';
import { getAccountArchive } from '$lib/server/bajas-p2.mjs';
import { getDatabase } from '$lib/server/database.mjs';
import { requireUser } from '$lib/server/rutas.js';

export async function GET(event) {
  const user = requireUser(event);
  try {
    const archive = await getDatabase().transaction((tx) => getAccountArchive(tx, user.id, event.params.id));
    return new Response(archive, { headers: { 'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store', 'content-disposition': 'attachment; filename="480academy-copia.json"' } });
  } catch (cause) {
    if (cause instanceof AcademiaError) error(cause.status, cause.message);
    throw cause;
  }
}
