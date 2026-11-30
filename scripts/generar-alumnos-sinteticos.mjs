import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { AcademiaError } from '../src/lib/server/academia.mjs';
import { createStudentBatch } from '../src/lib/server/cuentas-p2.mjs';
import { getDatabase } from '../src/lib/server/database.mjs';
import { isLocalDatabase } from '../src/lib/server/demo-local.mjs';

const usage = 'Uso: node scripts/generar-alumnos-sinteticos.mjs --count N --target local|preview|production [--batch UUID] [--csv ruta] [--apply]';

async function run() {
  const { values } = parseArgs({ options: {
    count: { type: 'string' },
    target: { type: 'string' },
    batch: { type: 'string' },
    csv: { type: 'string' },
    apply: { type: 'boolean' },
    help: { type: 'boolean' },
  } });
  if (values.help) {
    console.log(usage);
    return;
  }
  const count = Number(values.count);
  if (!/^\d{1,3}$/u.test(values.count ?? '') || count < 1 || count > 100 ||
    !['local', 'preview', 'production'].includes(values.target)) throw new AcademiaError(400, usage);
  if (!values.apply) {
    console.log('Previsualización ' + values.target + ': ' + count +
      ' alumnos sintéticos sin acceso ni matrículas. Añade --apply para crear el lote.');
    return;
  }

  const local = isLocalDatabase(process.env.DATABASE_URL);
  const configuredTarget = process.env.ACADEMY_PILOT_TARGET;
  if (values.target === 'local' ? !local : local || configuredTarget !== values.target) {
    throw new AcademiaError(400, 'La base de datos no corresponde al entorno indicado.');
  }
  const batchId = values.batch ?? randomUUID();
  const db = getDatabase();
  try {
    const result = await db.transaction((tx) => createStudentBatch(tx, { count, batchId }));
    console.error('Lote ' + result.batchId + ': ' + result.users.length + ' perfiles disponibles.');
    if (values.csv) await writeFile(values.csv, result.csv, { flag: 'wx', mode: 0o600 });
    else process.stdout.write(result.csv);
  } finally {
    await db.close();
  }
}

run().catch((failure) => {
  console.error(failure instanceof AcademiaError ? failure.message :
    'No se pudo completar la operación. Revisa el entorno, la ruta del CSV y el identificador del lote.');
  process.exitCode = 1;
});
