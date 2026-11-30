<script>
  let { data, form } = $props();
</script>

<svelte:head><title>Acceso a mi cuenta · 480Academy</title></svelte:head>

<main class="page-shell account-access">
  <header><h1>Acceso a mi cuenta</h1><p>{data.methods.email}</p></header>
  {#if form?.error}<p class="feedback error" role="alert">{form.error}</p>{/if}
  {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}
  {#if data.linkedNow && data.methods.googleLinked}
    <p class="feedback" role="status">Google se ha vinculado a tu cuenta.</p>
  {/if}

  <section class="panel" aria-labelledby="google-account">
    <h2 id="google-account">Google</h2>
    {#if data.methods.googleLinked}
      <p>Vinculado</p>
    {:else if data.googleEnabled}
      <p>Usa en Google el mismo correo que figura en tu cuenta.</p>
      <form method="POST" action="?/google">
        <button type="submit" class="secondary-button">Vincular Google</button>
      </form>
    {:else}
      <p>Vinculación disponible cuando el acceso con Google esté configurado.</p>
    {/if}
  </section>

  <section class="panel" aria-labelledby="password-account">
    <h2 id="password-account">Correo y contraseña</h2>
    {#if data.methods.passwordLinked}
      <p>Vinculado</p>
    {:else if data.recentlyGoogle}
      <form method="POST" action="?/password">
        <label for="access-password">Contraseña</label>
        <input id="access-password" type="password" name="password" required minlength="8" maxlength="128"
          autocomplete="new-password" />
        <div class="actions">
          <button class="primary-button" name="intent" value="create">Añadir contraseña</button>
          <button class="secondary-button" name="intent" value="confirm">Vincular contraseña verificada</button>
        </div>
      </form>
    {:else}
      <p>Inicia sesión con Google para añadir una contraseña a esta cuenta.</p>
    {/if}
  </section>
  <a href="/perfil">Volver a mi perfil</a>
</main>

<style>
  .account-access { display: grid; gap: 16px; max-width: 40rem; }
  h1, h2, p { margin-block: 0 8px; }
  header p, section p { color: var(--muted); }
  form, .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  input { width: 100%; min-height: 44px; padding: 8px; border: 1px solid var(--control-border); border-radius: 8px; color: var(--text); background: var(--surface); }
  .feedback { padding: 8px 12px; border-radius: 8px; background: var(--success-soft); color: var(--success-ink); }
  .error { background: var(--error-soft); color: var(--error-ink); }
</style>
