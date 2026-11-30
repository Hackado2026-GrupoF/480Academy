import { createAuthServer, extractNeonAuthCookies } from '@neondatabase/auth/server';
import { demo } from '../fixtures/p0.mjs';
import { AcademiaError, normalizeEmail } from './academia.mjs';
import { ensureSameOrigin, validatePassword } from './demo-local.mjs';

const silent = { debug() {}, info() {}, warn() {}, error() {} };
const requestOptions = { sameSite: 'strict', sessionDataTtl: 60, log: silent };

function normalizeAuthBaseUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash) {
      return url.href.replace(/\/$/u, '');
    }
  } catch {
    // Invalid server configuration is handled through the unavailable login state.
  }
  return null;
}

function signInEmail(value) {
  const alias = typeof value === 'string' ? value.trim().toLowerCase() : '';
  const account = demo.accounts.find(({ loginAlias }) => loginAlias === alias);
  return account?.email ?? normalizeEmail(value);
}

function identity(user) {
  if (typeof user?.id !== 'string' || user.id.startsWith('local:')) {
    throw new AcademiaError(401, 'La identidad de la sesión no es válida.');
  }
  return { id: user.id, email: user.email, name: user.name, emailVerified: user.emailVerified === true };
}

function authError(failure, fallback) {
  const status = failure?.status;
  if (status === 429) return new AcademiaError(429, 'Espera antes de volver a intentarlo.');
  if (status === 409 || failure?.code === 'USER_ALREADY_EXISTS' ||
    failure?.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL') {
    return new AcademiaError(409, 'El correo ya está en uso.');
  }
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return new AcademiaError(status, fallback);
  }
  return new AcademiaError(503, 'El servicio de sesión no está disponible.');
}

const localUnavailable = () => {
  throw new AcademiaError(404, 'Las cuentas sintéticas están disponibles en el ensayo local.');
};

export function createNeonAuth(event, academy, env = process.env) {
  const baseUrl = normalizeAuthBaseUrl(env.NEON_AUTH_BASE_URL);
  const cookieSecret = env.NEON_AUTH_COOKIE_SECRET;
  const problems = [];
  if (!academy) problems.push('DATABASE_URL ausente');
  if (env.ACADEMY_LOCAL_DEMO === '1') problems.push('ACADEMY_LOCAL_DEMO activo');
  if (!env.NEON_AUTH_BASE_URL) problems.push('NEON_AUTH_BASE_URL ausente');
  else if (!baseUrl) problems.push('NEON_AUTH_BASE_URL inválida');
  if (!cookieSecret) problems.push('NEON_AUTH_COOKIE_SECRET ausente');
  else if (typeof cookieSecret !== 'string' || cookieSecret.length < 32) {
    problems.push('NEON_AUTH_COOKIE_SECRET inválida');
  }

  if (problems.length > 0) {
    const unavailable = () => {
      console.warn('[480Academy] Configuración de Neon Auth:', problems.join(', '));
      throw new AcademiaError(503, 'El acceso aún no está configurado.');
    };
    return {
      getUser: () => null, signIn: unavailable, signUp: unavailable,
      signOut: unavailable, signInLocal: localUnavailable, isRecent: () => false, connectPassword: unavailable,
      recover: unavailable,
    };
  }

  async function request(operate) {
    const cookies = [];
    const auth = createAuthServer({
      ...requestOptions,
      baseUrl,
      cookieSecret,
      context: () => ({
        getCookies: () => extractNeonAuthCookies(event.request.headers.get('cookie') ?? ''),
        getHeader: (name) => event.request.headers.get(name),
        getOrigin: () => event.url.origin,
        getFramework: () => 'sveltekit',
        setCookie: (name, value, options) => cookies.push([name, value, options]),
      }),
    });

    try {
      return {
        ...(await operate(auth)),
        applyCookies() {
          for (const [name, value, options] of cookies) {
            event.cookies.set(name, value, { ...options, path: options.path ?? '/', secure: true });
          }
        },
      };
    } catch {
      throw new AcademiaError(503, 'El servicio de sesión no está disponible.');
    }
  }

  async function passwordSignIn({ email, password }, recover = false) {
    ensureSameOrigin(event);
    const fields = { email: signInEmail(email), password: validatePassword(password) };
    const result = await request((auth) => auth.signIn.email(fields));
    if (result.error || !result.data?.user) {
      throw authError(result.error, 'Revisa el correo, la contraseña o la verificación del correo.');
    }
    const authenticated = identity(result.data.user);
    if (recover) {
      if (!result.data.token || normalizeEmail(authenticated.email) !== fields.email) {
        throw new AcademiaError(401, 'No se ha podido confirmar la identidad del correo.');
      }
      await academy.recoverNeon(authenticated);
    } else {
      await academy.provision(authenticated);
    }
    result.applyCookies();
  }

  let recentUser = null;
  return {
    async getUser() {
      const incoming = extractNeonAuthCookies(event.request.headers.get('cookie') ?? '');
      if (!incoming) return null;
      const result = await request((auth) => auth.getSession({ query: { disableCookieCache: 'true' } }));
      if (result.error && result.error.status !== 401 && result.error.status !== 403) {
        throw authError(result.error, 'La sesión ha caducado.');
      }
      if (!result.data?.user || !result.data?.session) {
        result.applyCookies();
        return null;
      }
      const user = await academy.provision(identity(result.data.user));
      const sessionStarted = new Date(result.data.session.createdAt).getTime();
      const age = Date.now() - sessionStarted;
      if (age >= 0 && age <= 15 * 60 * 1000) recentUser = user.id;
      result.applyCookies();
      return user;
    },

    isRecent: (userId) => recentUser === userId,

    signIn: (fields) => passwordSignIn(fields),
    recover: (fields) => passwordSignIn(fields, true),

    async signUp({ email, name, password }) {
      ensureSameOrigin(event);
      const safeName = typeof name === 'string' ? name.trim() : '';
      if (!safeName || safeName.length > 120) throw new AcademiaError(400, 'Introduce un nombre válido.');
      const fields = { email: normalizeEmail(email), name: safeName, password: validatePassword(password) };
      let result;
      const registration = await academy.registerEmail(fields.email, async () => {
        result = await request((auth) => auth.signUp.email(fields));
        if (result.error || !result.data?.user) throw authError(result.error, 'Revisa los datos del alta.');
        return { identity: identity(result.data.user), verified: Boolean(result.data.token) };
      });
      result.applyCookies();
      return registration;
    },

    async connectPassword({ email, name, password, confirm }) {
      ensureSameOrigin(event);
      const fields = { email: normalizeEmail(email), password: validatePassword(password) };
      const result = await request((auth) => confirm
        ? auth.signIn.email(fields)
        : auth.signUp.email({ ...fields, name }));
      if (result.error || !result.data?.user) {
        throw authError(result.error, confirm
          ? 'Verifica el correo y comprueba la contraseña.'
          : 'Revisa los datos del alta. Si ya has creado la contraseña, usa la opción de vincular.');
      }
      return {
        identity: result.data.token && result.data.user ? identity(result.data.user) : null,
        requiresVerification: !result.data.token,
      };
    },

    async signOut() {
      ensureSameOrigin(event);
      const result = await request((auth) => auth.signOut());
      if (result.error) throw authError(result.error, 'No se pudo cerrar la sesión.');
      result.applyCookies();
    },

    signInLocal: localUnavailable,
  };
}

const authPaths = {
  GET: new Set(['get-session']),
  POST: new Set(['sign-in/email', 'sign-up/email', 'sign-out']),
};

export async function handleAuthEndpoint(event) {
  const headers = { 'cache-control': 'private, no-store' };
  if (!authPaths[event.request.method]?.has(event.params.path)) return new Response(null, { status: 404, headers });
  const auth = event.locals.auth;
  try {
    if (event.request.method === 'GET') {
      const user = await auth.getUser();
      return Response.json({ user }, { headers });
    }
    ensureSameOrigin(event);
    if (event.params.path === 'sign-out') {
      await auth.signOut();
      return new Response(null, { status: 204, headers });
    }
    const fields = await event.request.json().catch(() => null);
    if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
      throw new AcademiaError(400, 'Revisa los datos de acceso.');
    }
    if (event.params.path === 'sign-up/email') {
      const result = await auth.signUp(fields);
      return Response.json(result, { status: 201, headers });
    }
    await auth.signIn(fields);
    return new Response(null, { status: 204, headers });
  } catch (failure) {
    if (failure instanceof AcademiaError) {
      return Response.json({ message: failure.message }, { status: failure.status, headers });
    }
    return Response.json({ message: 'El servicio de sesión no está disponible.' }, { status: 503, headers });
  }
}
