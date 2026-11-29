import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { startLocalRuntime } from './runtime-local.mjs';

const port = process.argv[2] === undefined ? 4173 : Number(process.argv[2]);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Indica un puerto local entre 1024 y 65535.');
const dataDir = fileURLToPath(new URL('../.data/academia-demo/', import.meta.url));
await mkdir(dataDir, { recursive: true });
const runtime = await startLocalRuntime({ dataDir, port });
console.log('Ensayo local de 480Academy en ' + runtime.origin + '/acceso');
console.log('La vista de acceso permite elegir una cuenta sintética. Pulsa Ctrl+C para terminar.');

let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  try {
    await runtime.close();
  } catch {
    console.error('No se pudo cerrar el ensayo local correctamente.');
    process.exitCode = 1;
  }
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
