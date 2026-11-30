import { parseArgs } from 'node:util';
import { AcademiaError } from '../src/lib/server/academia.mjs';
import { previewMetricsReset, resetMetrics } from '../src/lib/server/analitica.mjs';
import { createDatabase } from '../src/lib/server/database.mjs';
import { isLocalDatabase } from '../src/lib/server/demo-local.mjs';

const usage = [
  'Uso',
  '  node scripts/generar-metricas-sinteticas.mjs --destino local|preview|production [--semilla piloto-p2]',
  '  node scripts/generar-metricas-sinteticas.mjs --destino local|preview|production [--semilla piloto-p2]',
  '    --confirmar HUELLA --operacion ID',
  '',
  'La previsualización es de solo lectura. Confirmar sustituye todas las métricas del destino.',
].join('\n');

function verifyDestination(destination, connectionString) {
  if (!['local', 'preview', 'production'].includes(destination) || !connectionString) {
    throw new AcademiaError(400, 'Especifica un destino y configura la conexión correspondiente.');
  }
  const local = isLocalDatabase(connectionString);
  if (destination === 'local') {
    if (!local) throw new AcademiaError(400, 'El destino local requiere una base de datos en loopback.');
    return;
  }
  const configuredHost = process.env.ACADEMY_METRICS_HOST;
  const configuredTarget = process.env.ACADEMY_METRICS_TARGET;
  const targetMatches = !local && configuredTarget === destination && configuredHost
    && new URL(connectionString).hostname === configuredHost;
  if (!targetMatches) throw new AcademiaError(400, 'La conexión no coincide con el entorno y host autorizados para el reinicio.');
}

async function main() {
  const { values } = parseArgs({
    options: {
      destino: { type: 'string' },
      semilla: { type: 'string', default: 'piloto-p2' },
      confirmar: { type: 'string' },
      operacion: { type: 'string' },
      ayuda: { type: 'boolean' },
    },
  });
  if (values.ayuda) {
    console.log(usage);
    return;
  }
  const databaseUrl = process.env.DATABASE_URL;
  verifyDestination(values.destino, databaseUrl);
  const apply = values.confirmar !== undefined || values.operacion !== undefined;
  if (apply && (!values.confirmar || !values.operacion)) {
    throw new AcademiaError(400, 'Para aplicar usa la huella y el identificador que devolvió la previsualización.');
  }
  const db = createDatabase(databaseUrl);
  try {
    const result = await db.transaction((tx) => apply
      ? resetMetrics(tx, { seed: values.semilla, expected: values.confirmar, requestId: values.operacion })
      : previewMetricsReset(tx, { seed: values.semilla }));
    console.log(JSON.stringify({ destino: values.destino, fase: apply ? 'aplicado' : 'previsualización', ...result }, null, 2));
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  const safeMessage = Number.isInteger(error?.status) && error.status < 500
    ? error.message : 'Operación fallida. Revisa los argumentos, el entorno y las migraciones.';
  console.error(safeMessage);
  process.exitCode = 1;
});
