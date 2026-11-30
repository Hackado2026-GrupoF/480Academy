<script>
  import { enhance } from '$app/forms';
  import { nombresDeRol } from './roles.mjs';

  let { registro = false, form = null, localDemo = false, localAccounts = [], googleEnabled = false } = $props();
  let enviando = $state('');
  let campoPassword = $state();
  let titulo = $derived(registro ? 'Crear una cuenta' : 'Iniciar sesión');
  let admiteAlias = $derived(!registro && !localDemo);

  function seguimiento(tipo) {
    return ({ cancel }) => {
      if (enviando) {
        cancel();
        return;
      }
      enviando = tipo;
      return async ({ result, update }) => {
        try {
          if (tipo === 'cuenta' && result.type !== 'redirect' && campoPassword) {
            campoPassword.value = '';
          }
          await update({ reset: false });
        } finally {
          enviando = '';
        }
      };
    };
  }
</script>

<svelte:head>
  <title>{titulo} · 480Academy</title>
</svelte:head>

<main class="auth-shell">
  <section class="panel" aria-labelledby="auth-heading">
    <h1 id="auth-heading">{titulo}</h1>

    {#if form?.error}
      <p class="feedback error" role="alert" id="auth-error">{form.error}</p>
    {/if}
    {#if form?.message}
      <p class="feedback confirmation" role="status">{form.message}</p>
    {/if}

    <form method="POST" action={registro ? undefined : '?/entrar'}
      use:enhance={seguimiento('cuenta')} aria-busy={enviando === 'cuenta'}>
      {#if registro}
        <div class="campo">
          <label for="auth-name">Nombre</label>
          <input id="auth-name" name="name" autocomplete="name" required value={form?.name ?? ''} />
        </div>
      {/if}
      <div class="campo">
        <label for="auth-email">{admiteAlias ? 'Correo electrónico o alias de ensayo' : 'Correo electrónico'}</label>
        <input id="auth-email" name="email" type={admiteAlias ? 'text' : 'email'} inputmode="email"
          autocomplete={registro ? 'email' : 'username'} autocapitalize="none" spellcheck={false}
          required value={form?.email ?? ''} />
      </div>
      <div class="campo">
        <label for="auth-password">Contraseña</label>
        <input id="auth-password" name="password" type="password" bind:this={campoPassword}
          autocomplete={registro ? 'new-password' : 'current-password'}
          aria-describedby={form?.error ? 'auth-error' : undefined} required />
      </div>
      <button type="submit" class="primary-button" disabled={enviando !== ''}>
        {enviando === 'cuenta' ? 'Enviando…' : registro ? 'Crear mi cuenta' : 'Entrar en 480Academy'}
      </button>
      {#if !registro && !localDemo}
        <button type="submit" formaction="?/recuperar" class="secondary-button" disabled={enviando !== ''}>
          Recuperar con correo verificado
        </button>
      {/if}
    </form>

    {#if googleEnabled}
      <form class="social" method="POST" action="/acceso/google">
        <button type="submit" name="intent" value="access" class="secondary-button" disabled={enviando !== ''}>
          Continuar con Google
        </button>
        {#if !registro}
          <button type="submit" name="intent" value="recover" class="secondary-button" disabled={enviando !== ''}>
            Recuperar con Google
          </button>
        {/if}
      </form>
    {/if}

    <div class="auth-switch">
      {#if registro}
        <a href="/acceso">Ya tengo cuenta</a>
      {:else}
        <a href="/registro">Crear cuenta nueva</a>
      {/if}
    </div>

    {#if !registro && localDemo === true && localAccounts.length}
      <section class="local" aria-labelledby="ensayo-heading">
        <h2 id="ensayo-heading">Ensayo local</h2>
        <form action="?/local" method="POST" use:enhance={seguimiento('local')}
          aria-busy={enviando === 'local'}>
          {#each localAccounts as account (account.id)}
            <button type="submit" class="secondary-button" name="accountId" value={account.id}
              disabled={enviando !== ''}>
              <span>{account.name}</span>
              <span class="local-role">{nombresDeRol[account.role]}</span>
            </button>
          {/each}
        </form>
        {#if enviando === 'local'}
          <span class="sr-only" role="status">Abriendo la sesión de ensayo</span>
        {/if}
      </section>
    {/if}
  </section>
</main>

<style>
  .auth-shell {
    display: grid;
    justify-items: center;
    align-items: center;
    min-height: calc(100svh - 56px);
    padding: clamp(24px, 6vw, 64px) 16px;
  }

  .panel {
    width: min(100%, 26rem);
    padding: clamp(20px, 6vw, 28px);
  }

  h1 {
    margin-bottom: 22px;
  }

  h2 {
    margin-bottom: 12px;
    font-size: 1rem;
  }

  form {
    display: grid;
    gap: 16px;
  }

  .campo {
    display: grid;
    gap: 5px;
    min-width: 0;
  }

  .social {
    margin-top: 12px;
  }

  label {
    font-size: 0.875rem;
    font-weight: 650;
  }

  input {
    min-height: 46px;
    width: 100%;
    padding: 8px 12px;
    border: 1px solid var(--control-border);
    border-radius: 8px;
    color: var(--text);
    background: var(--surface);
  }

  .feedback {
    padding: 10px 12px;
    border-radius: 8px;
    overflow-wrap: anywhere;
  }

  .error {
    color: var(--error-ink);
    background: var(--error-soft);
  }

  .confirmation {
    color: var(--success-ink);
    background: var(--success-soft);
  }

  .auth-switch, .local {
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
  }

  .auth-switch a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    font-size: 0.875rem;
    font-weight: 650;
  }

  .local form {
    gap: 8px;
  }

  .local .secondary-button {
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0 8px;
    text-align: start;
  }

  .local-role {
    color: var(--muted);
    font-size: 0.8125rem;
    font-weight: 500;
  }
</style>
