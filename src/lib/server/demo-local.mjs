import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { AcademiaError, normalizeEmail, provisionProfile } from './academia.mjs';
import { demo } from '../fixtures/p0.mjs';
import { localSubject } from './seed.mjs';

const deriveKey = promisify(scrypt);
const cookieName = 'academy-local-session';
const lifetime = 8 * 60 * 60;
const loopback = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '::ffff:127.0.0.1']);

export function isLocalDatabase(connectionString) {
  try {
    const url = new URL(connectionString);
    return ['postgres:', 'postgresql:'].includes(url.protocol) && loopback.has(url.hostname) &&
      !url.searchParams.has('host') && !url.searchParams.has('hostaddr');
  } catch {
    return false;
  }
}

export function isLocalDemoRequest(event, env = process.env) {
  if (env.ACADEMY_LOCAL_DEMO !== '1' || env.VERCEL || !isLocalDatabase(env.DATABASE_URL) ||
    !loopback.has(event.url.hostname)) return false;
  try {
    return loopback.has(event.getClientAddress());
  } catch {
    return false;
  }
}

export function ensureSameOrigin(event) {
  if (event.request.headers.get('origin') !== event.url.origin) {
    throw new AcademiaError(403, 'El origen de la solicitud no es válido.');
  }
}

export function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    throw new AcademiaError(400, 'La contraseña debe tener entre 8 y 128 caracteres.');
  }
  return value;
}

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

async function newSession(db, userId) {
  const token = randomBytes(32).toString('hex');
  await db.query(
    "INSERT INTO academy.local_sessions (token_hash,user_id,expires_at) VALUES ($1,$2,now() + interval '8 hours')",
    [hashToken(token), userId],
  );
  return token;
}

export function createLocalAuth(event, db, env = process.env) {
  if (!isLocalDemoRequest(event, env)) throw new AcademiaError(404, 'Ensayo local no disponible.');
  const options = { httpOnly: true, sameSite: 'strict', secure: event.url.protocol === 'https:', path: '/', maxAge: lifetime };
  const readToken = () => {
    const value = event.cookies.get(cookieName);
    return typeof value === 'string' && /^[a-f0-9]{64}$/u.test(value) ? value : null;
  };
  const setToken = (token) => event.cookies.set(cookieName, token, options);

  return {
    async getUser() {
      const token = readToken();
      if (!token) return null;
      const { rows } = await db.query(
        'SELECT u.id, u.name, u.role FROM academy.local_sessions s JOIN academy.users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now() AND u.pending_delete_at IS NULL',
        [hashToken(token)],
      );
      return rows[0] ?? null;
    },

    async signInLocal(accountId) {
      ensureSameOrigin(event);
      if (!demo.accounts.some(({ id }) => id === accountId)) {
        throw new AcademiaError(404, 'Cuenta sintética no disponible.');
      }
      const token = await db.transaction(async (tx) => {
        const { rows } = await tx.query(
          'SELECT id FROM academy.users WHERE id = $1 AND auth_subject = $2 AND pending_delete_at IS NULL FOR SHARE',
          [accountId, localSubject(accountId)],
        );
        if (!rows[0]) throw new AcademiaError(404, 'La cuenta sintética necesita el seed local.');
        return newSession(tx, accountId);
      });
      setToken(token);
    },

    async signIn({ email, password }) {
      ensureSameOrigin(event);
      const address = normalizeEmail(email);
      const secret = validatePassword(password);
      const { rows: [row] } = await db.query(
        'SELECT p.user_id, p.salt, p.password_hash FROM academy.local_passwords p JOIN academy.users u ON u.id = p.user_id WHERE u.email = $1 AND u.pending_delete_at IS NULL',
        [address],
      );
      if (!row) throw new AcademiaError(401, 'Correo o contraseña incorrectos.');
      const supplied = await deriveKey(secret, row.salt, 64);
      const stored = Buffer.from(row.password_hash, 'hex');
      if (supplied.length !== stored.length || !timingSafeEqual(supplied, stored)) {
        throw new AcademiaError(401, 'Correo o contraseña incorrectos.');
      }
      setToken(await newSession(db, row.user_id));
    },

    async signUp({ name, email, password }) {
      ensureSameOrigin(event);
      const address = normalizeEmail(email);
      const secret = validatePassword(password);
      const salt = randomBytes(16).toString('hex');
      const hash = (await deriveKey(secret, salt, 64)).toString('hex');
      const token = await db.transaction(async (tx) => {
        const { id } = await provisionProfile(tx, { id: localSubject(randomUUID()), email: address, name });
        await tx.query(
          'INSERT INTO academy.local_passwords (user_id,salt,password_hash) VALUES ($1,$2,$3)',
          [id, salt, hash],
        );
        return newSession(tx, id);
      });
      setToken(token);
      return { requiresVerification: false };
    },

    async signOut() {
      ensureSameOrigin(event);
      const token = readToken();
      if (token) await db.query('DELETE FROM academy.local_sessions WHERE token_hash = $1', [hashToken(token)]);
      event.cookies.delete(cookieName, { path: '/' });
    },
  };
}
