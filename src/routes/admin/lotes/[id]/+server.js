import { error } from '@sveltejs/kit';
import { AcademiaError } from '$lib/server/academia.mjs';
import { requireActiveAdmin } from '$lib/server/bajas-p2.mjs';
import { readStudentBatch } from '$lib/server/cuentas-p2.mjs';
import { getDatabase } from '$lib/server/database.mjs';
import { requireUser } from '$lib/server/rutas.js';

export async function GET(event) {
  const user = requireUser(event);
  try {
    const batch = await getDatabase().transaction(async (tx) => {
      await requireActiveAdmin(tx, user.id);
      return readStudentBatch(tx, event.params.id);
    });
    if (!batch) error(404, 'Lote no disponible.');
    return new Response(batch.csv, { headers: { 'content-type': 'text/csv; charset=utf-8',
      'cache-control': 'private, no-store', 'content-disposition': 'attachment; filename="alumnos-piloto.csv"' } });
  } catch (cause) {
    if (cause instanceof AcademiaError) error(cause.status, cause.message);
    throw cause;
  }
}
