import { readFile } from 'node:fs/promises';

const migrations = ['001-academy', '002-admin-protection'];
const lock = 'SELECT pg_advisory_xact_lock(48002)';

function executeScript(tx, sql) {
  // PGlite distinguishes scripts from individual parameterized statements.
  return typeof tx.exec === 'function' ? tx.exec(sql) : tx.query(sql);
}

export async function migrateDatabase(db) {
  const scripts = await Promise.all(migrations.map(async (id) => ({
    id,
    sql: await readFile(new URL(`../../../migrations/${id}.sql`, import.meta.url), 'utf8'),
  })));
  await db.transaction(async (tx) => {
    await tx.query(lock);
    await executeScript(tx, `
      CREATE SCHEMA IF NOT EXISTS academy;
      CREATE TABLE IF NOT EXISTS academy.schema_migrations (
        id text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    for (const { id, sql } of scripts) {
      const { rows } = await tx.query('SELECT id FROM academy.schema_migrations WHERE id = $1', [id]);
      if (rows.length > 0) continue;
      await executeScript(tx, sql);
      await tx.query('INSERT INTO academy.schema_migrations (id) VALUES ($1)', [id]);
    }
  });
}

export async function migrateLocalAuth(db) {
  await db.transaction(async (tx) => {
    await tx.query(lock);
    await executeScript(tx, `
      CREATE TABLE IF NOT EXISTS academy.local_passwords (
        user_id text PRIMARY KEY REFERENCES academy.users (id),
        salt text NOT NULL,
        password_hash text NOT NULL
      );
      CREATE TABLE IF NOT EXISTS academy.local_sessions (
        token_hash text PRIMARY KEY,
        user_id text NOT NULL REFERENCES academy.users (id),
        expires_at timestamptz NOT NULL
      );
    `);
  });
}
