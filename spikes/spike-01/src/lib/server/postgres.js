import pg from 'pg';

const esquema = `
  CREATE SCHEMA IF NOT EXISTS spike01;

  CREATE TABLE IF NOT EXISTS spike01.perfiles (
    id text PRIMARY KEY,
    rol text NOT NULL CHECK (rol IN ('admin', 'alumno')),
    bienvenida boolean NOT NULL DEFAULT false,
    lectura boolean NOT NULL DEFAULT false,
    avance integer NOT NULL DEFAULT 0 CHECK (avance BETWEEN 0 AND 46)
  );

  CREATE TABLE IF NOT EXISTS spike01.sesiones (
    token_hash text PRIMARY KEY,
    perfil_id text NOT NULL REFERENCES spike01.perfiles (id),
    caducidad timestamptz NOT NULL
  );
`;

let pool;

function baseDeDatos() {
  if (pool) return pool;
  if (!process.env.DATABASE_URL) throw new Error('Falta DATABASE_URL.');

  pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 2,
    idleTimeoutMillis: 3000,
    connectionTimeoutMillis: 5000,
  });
  pool.on('error', () => console.error('Se perdió una conexión PostgreSQL inactiva del ensayo.'));
  return pool;
}

export async function preparar() {
  const conexion = await baseDeDatos().connect();
  let errorDeConexion;
  try {
    await conexion.query('BEGIN');
    await conexion.query('SELECT pg_advisory_xact_lock(48001)');
    await conexion.query(esquema);
    await conexion.query(`
      INSERT INTO spike01.perfiles (id, rol, bienvenida)
      VALUES ('admin-spike', 'admin', false), ('alumno-seed', 'alumno', true)
      ON CONFLICT (id) DO NOTHING
    `);
    await conexion.query('COMMIT');
  } catch (error) {
    // Al descartar la conexión, PostgreSQL revierte una transacción abierta.
    errorDeConexion = error;
    throw error;
  } finally {
    conexion.release(errorDeConexion);
  }
}

export async function registrar(id) {
  const { rowCount } = await baseDeDatos().query(`
    INSERT INTO spike01.perfiles (id, rol, bienvenida) VALUES ($1, 'alumno', true)
    ON CONFLICT (id) DO NOTHING
  `, [id]);
  return rowCount === 1;
}

export async function crearSesion(id, hash, caducidad) {
  const { rowCount } = await baseDeDatos().query(`
    INSERT INTO spike01.sesiones (perfil_id, token_hash, caducidad)
    SELECT id, $2, $3 FROM spike01.perfiles WHERE id = $1
  `, [id, hash, caducidad]);
  return rowCount === 1;
}

export async function leerSesion(hash) {
  const { rows } = await baseDeDatos().query(`
    SELECT perfil.id, perfil.rol, perfil.bienvenida, perfil.lectura, perfil.avance
    FROM spike01.sesiones AS sesion
    JOIN spike01.perfiles AS perfil ON perfil.id = sesion.perfil_id
    WHERE sesion.token_hash = $1 AND sesion.caducidad > CURRENT_TIMESTAMP
  `, [hash]);
  return rows[0];
}

export async function cambiarLectura(id, lectura) {
  const { rowCount } = await baseDeDatos().query(`
    UPDATE spike01.perfiles SET lectura = $2 WHERE id = $1 AND rol = 'alumno'
  `, [id, lectura]);
  return rowCount === 1;
}

export async function guardarAvance(id, segundos) {
  const { rowCount } = await baseDeDatos().query(`
    UPDATE spike01.perfiles SET avance = $2 WHERE id = $1 AND rol = 'alumno' AND lectura
  `, [id, segundos]);
  return rowCount === 1;
}
