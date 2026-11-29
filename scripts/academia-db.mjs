import { getDatabase } from '../src/lib/server/database.mjs';
import { isLocalDatabase } from '../src/lib/server/demo-local.mjs';
import { migrateDatabase, migrateLocalAuth } from '../src/lib/server/migrations.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';

async function run() {
  const command = process.argv[2];
  if (!['migrate', 'seed', 'seed-local'].includes(command)) {
    throw new Error('Uso: node scripts/academia-db.mjs migrate|seed|seed-local');
  }
  const local = command === 'seed-local';
  if (local && !isLocalDatabase(process.env.DATABASE_URL)) {
    throw new Error('seed-local requiere una base de datos en loopback.');
  }
  const subjects = command === 'seed' && process.env.ACADEMY_DEMO_SUBJECTS
    ? JSON.parse(process.env.ACADEMY_DEMO_SUBJECTS)
    : {};
  if (subjects === null || Array.isArray(subjects) || typeof subjects !== 'object') {
    throw new Error('ACADEMY_DEMO_SUBJECTS debe ser un objeto JSON.');
  }

  const db = getDatabase();
  try {
    await migrateDatabase(db);
    if (local) await migrateLocalAuth(db);
    if (command !== 'migrate') await seedDemo(db, { local, subjects });
  } finally {
    await db.close();
  }
  console.log('Operación de base de datos completada.');
}

run().catch(() => {
  console.error('La operación de base de datos falló. Revisa el comando y su configuración.');
  process.exitCode = 1;
});
