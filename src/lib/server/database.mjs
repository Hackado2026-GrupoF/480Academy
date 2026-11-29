import pg from 'pg';

export function createDatabase(connectionString) {
  if (!connectionString) throw new Error('Falta DATABASE_URL.');

  const pool = new pg.Pool({
    connectionString,
    max: 2,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 5000,
  });
  pool.on('error', () => console.error('Se perdió una conexión de base de datos inactiva.'));

  return {
    query: (text, params) => pool.query(text, params),
    async transaction(callback) {
      const client = await pool.connect();
      let releaseError;
      try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          releaseError = rollbackError;
        }
        throw error;
      } finally {
        client.release(releaseError);
      }
    },
    close: () => pool.end(),
  };
}

let database;
export function getDatabase() {
  database ??= createDatabase(process.env.DATABASE_URL);
  return database;
}
