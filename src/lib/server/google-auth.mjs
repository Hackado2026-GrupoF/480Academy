import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import {
  AcademiaError, assertAuthSubjectAllowed, assertEmailAvailable, grantWelcome,
  lockRegistrationEmail, normalizeEmail, requireName, restoredStudentForRecovery, withTrustedEmail,
} from './academia.mjs';
import { ensureSameOrigin } from './demo-local.mjs';

const stateCookie = '__Host-academy-google-state';
const sessionCookie = '__Host-academy-google-session';
const sessionSeconds = 8 * 60 * 60;
const stateSeconds = 10 * 60;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/u;
const issuer = ['https://accounts.google.com', 'accounts.google.com'];
const authorizationEndpoint = 'https://accounts.google.com/o/oauth2/v2/auth';
const tokenEndpoint = 'https://oauth2.googleapis.com/token';
const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'), { timeoutDuration: 4000 });
const secureCookie = { httpOnly: true, path: '/', secure: true, sameSite: 'lax' };
const randomToken = () => randomBytes(32).toString('base64url');
const hash = (token) => createHash('sha256').update(token).digest('hex');

function readToken(event, name) {
  const token = event.cookies.get(name);
  return typeof token === 'string' && tokenPattern.test(token) ? token : null;
}

function tokensMatch(left, right) {
  return typeof left === 'string' && typeof right === 'string' &&
    tokenPattern.test(left) && tokenPattern.test(right) && timingSafeEqual(Buffer.from(left), Buffer.from(right));
}

export function googleConfig(event, env = process.env) {
  const clientId = env.GOOGLE_CLIENT_ID;
  const clientSecret = env.GOOGLE_CLIENT_SECRET;
  const { origin, protocol } = event.url;
  const origins = (env.ACADEMY_GOOGLE_ORIGINS ?? '').split(',').map((value) => value.trim());
  if (env.ACADEMY_LOCAL_DEMO === '1' || protocol !== 'https:' || !origins.includes(origin) ||
    typeof clientId !== 'string' || !clientId.trim() || typeof clientSecret !== 'string' || !clientSecret.trim()) {
    return null;
  }
  return { clientId, clientSecret, redirectUri: origin + '/acceso/google/retorno' };
}

export function googleIdentityFromClaims(claims, expectedNonce, clientId) {
  if (!tokensMatch(claims.nonce, expectedNonce) || claims.email_verified !== true ||
    typeof claims.sub !== 'string' || claims.sub.length < 1 || claims.sub.length > 255 ||
    ((Array.isArray(claims.aud) && claims.aud.length > 1 || claims.azp !== undefined) && claims.azp !== clientId)) {
    throw new AcademiaError(401, 'Google no ha confirmado la identidad solicitada.');
  }
  const email = normalizeEmail(claims.email);
  const authoritative = email.endsWith('@gmail.com') || (typeof claims.hd === 'string' && claims.hd.length > 0);
  const name = typeof claims.name === 'string' && claims.name.trim() ? claims.name.trim().slice(0, 120) : 'Alumno';
  return { subject: claims.sub, email, name, authoritative };
}

async function exchangeCode(config, code, request) {
  const response = await fetch(tokenEndpoint, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
    headers: { accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      code,
      code_verifier: request.verifier,
    }),
  });
  if (!response.ok) throw new Error('Google no ha autorizado la solicitud.');
  const { id_token: idToken } = await response.json();
  if (typeof idToken !== 'string' || idToken.length > 16000) throw new Error('Respuesta de Google no válida.');
  const { payload } = await jwtVerify(idToken, jwks, {
    issuer,
    audience: config.clientId,
    algorithms: ['RS256'],
    requiredClaims: ['sub', 'iat', 'exp', 'nonce', 'email', 'email_verified'],
    maxTokenAge: '10 minutes',
    clockTolerance: 30,
  });
  return googleIdentityFromClaims(payload, request.nonce, config.clientId);
}

async function findGoogleUser(tx, subject) {
  const { rows: [user] } = await tx.query(`
    SELECT u.id, u.email, u.pending_delete_at
    FROM academy.google_identities g JOIN academy.users u ON u.id = g.user_id
    WHERE g.subject = $1 FOR UPDATE OF u`, [subject]);
  return user;
}

function checkGoogleUser(user, identity, userId) {
  if (user.pending_delete_at) throw new AcademiaError(401, 'La cuenta no está disponible.');
  if (user.email !== identity.email) throw new AcademiaError(409, 'El correo de Google debe coincidir con el de la cuenta.');
  if (userId && user.id !== userId) throw new AcademiaError(409, 'Esa identidad de Google ya está vinculada.');
  return user.id;
}

export async function provisionGoogleIdentity(tx, identity, { userId = null, startedAt = new Date(), recover = false } = {}) {
  const email = normalizeEmail(identity.email);
  const verifiedIdentity = { ...identity, email };
  const known = await findGoogleUser(tx, identity.subject);
  if (known) {
    if (recover) throw new AcademiaError(409, 'Google ya está vinculado. Usa el inicio de sesión habitual.');
    return checkGoogleUser(known, verifiedIdentity, userId);
  }
  const { rows: [revoked] } = await tx.query(`
    SELECT 1 FROM academy.auth_revocations
    WHERE subject_hash = $1 AND expires_at > now() AND revoked_at >= $2`, [hash('google:' + identity.subject), startedAt]);
  if (revoked) throw new AcademiaError(401, 'La solicitud de Google ha caducado.');

  let target;
  if (recover) {
    if (userId || !identity.authoritative) {
      throw new AcademiaError(403, 'Necesitas un correo verificado por Google para recuperar esta cuenta.');
    }
    target = (await restoredStudentForRecovery(tx, email, startedAt)).id;
  } else if (userId) {
    const { rows: [user] } = await tx.query(`
      SELECT id, email, pending_delete_at FROM academy.users WHERE id = $1 FOR UPDATE`, [userId]);
    if (!user) throw new AcademiaError(401, 'La cuenta no está disponible.');
    target = checkGoogleUser(user, verifiedIdentity, userId);
  } else {
    if (!identity.authoritative) {
      throw new AcademiaError(400, 'Para dar de alta este correo, crea la cuenta por correo y vincula después Google.');
    }
    await lockRegistrationEmail(tx, email);
    const concurrent = await findGoogleUser(tx, identity.subject);
    if (concurrent) return checkGoogleUser(concurrent, verifiedIdentity, null);
    await assertEmailAvailable(tx, email);
    const { rows: [created] } = await tx.query(`
      INSERT INTO academy.users (id, email, name) VALUES ($1,$2,$3)
      ON CONFLICT (email) DO NOTHING RETURNING id`, [randomUUID(), email, requireName(identity.name)]);
    if (!created) throw new AcademiaError(409, 'El correo ya está en uso.');
    target = created.id;
    await grantWelcome(tx, target);
  }

  const { rows } = await tx.query(`
    INSERT INTO academy.google_identities (subject, user_id) VALUES ($1,$2)
    ON CONFLICT DO NOTHING RETURNING subject`, [identity.subject, target]);
  if (!rows.length) {
    const concurrent = await findGoogleUser(tx, identity.subject);
    if (concurrent && concurrent.id === target) return target;
    throw new AcademiaError(409, 'La cuenta o la identidad de Google ya está vinculada.');
  }
  if (recover) await tx.query('UPDATE academy.users SET restored_at = NULL WHERE id = $1', [target]);
  return target;
}

export async function readAccountMethods(tx, userId) {
  const { rows: [user] } = await tx.query(`
    SELECT u.email, u.auth_subject IS NOT NULL AS "passwordLinked",
           EXISTS (SELECT 1 FROM academy.google_identities g WHERE g.user_id = u.id) AS "googleLinked"
    FROM academy.users u WHERE u.id = $1 AND u.pending_delete_at IS NULL`, [userId]);
  if (!user) throw new AcademiaError(401, 'La cuenta no está disponible.');
  return user;
}

export async function linkNeonPassword(tx, userId, identity) {
  const email = normalizeEmail(identity.email);
  if (typeof identity.id !== 'string' || !identity.id.trim() || identity.id.length > 255 || identity.id.startsWith('local:')) {
    throw new AcademiaError(401, 'La identidad del correo no es válida.');
  }
  await assertAuthSubjectAllowed(tx, identity.id);
  const { rows: [user] } = await tx.query(`
    SELECT email, auth_subject FROM academy.users u WHERE id = $1 AND pending_delete_at IS NULL
      AND EXISTS (SELECT 1 FROM academy.google_identities g WHERE g.user_id = u.id) FOR UPDATE`, [userId]);
  if (!user) throw new AcademiaError(401, 'La cuenta no está disponible.');
  if (user.email !== email || (user.auth_subject && user.auth_subject !== identity.id)) {
    throw new AcademiaError(409, 'La identidad del correo ya está vinculada.');
  }
  try {
    await tx.query('UPDATE academy.users SET auth_subject = $2 WHERE id = $1', [userId, identity.id]);
  } catch (failure) {
    if (failure?.code === '23505') throw new AcademiaError(409, 'La identidad del correo ya está vinculada.');
    throw failure;
  }
  await tx.query('DELETE FROM academy.email_signup_reservations WHERE email = $1', [email]);
}

export function createGoogleAuth(event, db, env = process.env, exchange = exchangeCode) {
  const config = db ? googleConfig(event, env) : null;
  const hosted = db && event.url.protocol === 'https:' && env.ACADEMY_LOCAL_DEMO !== '1';
  const clearState = () => event.cookies.delete(stateCookie, secureCookie);
  const clearSession = () => event.cookies.delete(sessionCookie, secureCookie);
  let currentSession;

  async function session() {
    if (!hosted) return null;
    const token = readToken(event, sessionCookie);
    if (!token) return null;
    const { rows: [account] } = await db.query(`
      SELECT u.id, u.name, u.role, u.email, s.email_verified,
             s.created_at > now() - interval '15 minutes' AS recent
      FROM academy.google_sessions s JOIN academy.users u ON u.id = s.user_id
      JOIN academy.google_identities g ON g.user_id = u.id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND u.pending_delete_at IS NULL`, [hash(token)]);
    if (!account) clearSession();
    return account ?? null;
  }

  return {
    enabled: Boolean(config),
    clearState,

    async getUser() {
      currentSession ??= await session();
      if (!currentSession) return null;
      const { id, name, role, email, email_verified: verified } = currentSession;
      return withTrustedEmail({ id, name, role }, email, verified);
    },

    async isRecent(userId) {
      currentSession ??= await session();
      return currentSession?.id === userId && currentSession.recent === true;
    },

    async connectPassword(userId, identity) {
      const active = await session();
      if (active?.id !== userId || !active.recent) {
        throw new AcademiaError(403, 'Vuelve a iniciar sesión con Google para vincular la contraseña.');
      }
      await db.transaction((tx) => linkNeonPassword(tx, userId, identity));
    },

    async start(userId = null, { recover = false } = {}) {
      ensureSameOrigin(event);
      if (!config) throw new AcademiaError(503, 'El acceso con Google no está configurado.');
      if (recover && userId) throw new AcademiaError(400, 'Inicia la recuperación desde la pantalla de acceso.');
      const state = randomToken();
      const verifier = randomToken();
      const nonce = randomToken();
      await db.transaction(async (tx) => {
        if (userId) await readAccountMethods(tx, userId);
        await tx.query('DELETE FROM academy.google_oauth_requests WHERE expires_at <= now()');
        await tx.query(`
          INSERT INTO academy.google_oauth_requests (state_hash, verifier, nonce, origin, user_id, recover, expires_at)
          VALUES ($1,$2,$3,$4,$5,$6,now() + interval '10 minutes')`,
        [hash(state), verifier, nonce, event.url.origin, userId, recover === true]);
      });
      event.cookies.set(stateCookie, state, { ...secureCookie, maxAge: stateSeconds });
      const url = new URL(authorizationEndpoint);
      url.search = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: config.redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
        state,
        nonce,
        prompt: 'select_account',
      });
      return url.href;
    },

    async finish() {
      if (!config) throw new AcademiaError(503, 'El acceso con Google no está configurado.');
      const state = event.url.searchParams.get('state');
      const originalState = readToken(event, stateCookie);
      if (!tokensMatch(state, originalState)) throw new AcademiaError(401, 'La solicitud de Google ha caducado.');
      clearState();
      const { rows: [request] } = await db.query(`
        DELETE FROM academy.google_oauth_requests WHERE state_hash = $1 AND origin = $2 AND expires_at > now()
        RETURNING verifier, nonce, user_id, recover, created_at::text AS created_at`, [hash(state), event.url.origin]);
      const code = event.url.searchParams.get('code');
      if (!request || !code || code.length > 4096 || event.url.searchParams.has('error')) {
        throw new AcademiaError(401, 'La solicitud de Google no se completó. Inténtalo de nuevo.');
      }
      let identity;
      try {
        identity = await exchange(config, code, request);
      } catch (failure) {
        if (failure instanceof AcademiaError) throw failure;
        throw new AcademiaError(401, 'Google no ha confirmado la identidad solicitada.');
      }
      const priorSession = readToken(event, sessionCookie);
      const token = randomToken();
      await db.transaction(async (tx) => {
        const userId = await provisionGoogleIdentity(tx, identity,
          { userId: request.user_id, startedAt: request.created_at, recover: request.recover });
        await tx.query('DELETE FROM academy.google_sessions WHERE expires_at <= now()');
        if (priorSession) {
          await tx.query('DELETE FROM academy.google_sessions WHERE token_hash = $1', [hash(priorSession)]);
        }
        await tx.query(`
          INSERT INTO academy.google_sessions (token_hash, user_id, email_verified, expires_at)
          VALUES ($1,$2,$3,now() + interval '8 hours')`, [hash(token), userId, identity.authoritative]);
      });
      event.cookies.set(sessionCookie, token, { ...secureCookie, maxAge: sessionSeconds });
      return request.user_id ? '/perfil/acceso?google=vinculado' : '/mis-cursos';
    },

    async signOut() {
      const token = readToken(event, sessionCookie);
      if (hosted && token) await db.query('DELETE FROM academy.google_sessions WHERE token_hash = $1', [hash(token)]);
      clearSession();
      clearState();
      currentSession = null;
    },
  };
}
