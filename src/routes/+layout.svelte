<script>
  import '@fontsource-variable/figtree';
  import '$lib/components/interfaz.css';
  import { navigating, page } from '$app/state';
  import Apariencia from '$lib/components/Apariencia.svelte';
  import NavegacionNueva from '$lib/components/NavegacionNueva.svelte';
  import PestanasCurso from '$lib/components/PestanasCurso.svelte';
  import SelectorNavegacion from '$lib/components/SelectorNavegacion.svelte';
  import { nombresDeRol } from '$lib/components/roles.mjs';

  let { data, children } = $props();
  let user = $derived(data.user ?? page.data.user ?? null);
  let course = $derived(page.data.course ?? null);
  let courseHref = $derived(course ? '/cursos/' + encodeURIComponent(course.id) : null);
  let backHref = $derived(courseHref === page.url.pathname ? '/mis-cursos' : courseHref);
  let menuOpen = $state(false);
  let menuButton = $state();
  let menuContainer = $state();

  $effect(() => {
    void page.url.pathname;
    menuOpen = false;
  });

  function cerrarConEscape(event) {
    if (event.key !== 'Escape' || !menuOpen) return;
    event.preventDefault();
    menuOpen = false;
    menuButton?.focus();
  }

  function cerrarFuera(event) {
    if (menuOpen && !menuContainer?.contains(event.target)) menuOpen = false;
  }
</script>

<svelte:window onkeydown={cerrarConEscape} onpointerdown={cerrarFuera} />

<a class="skip-link" href="#contenido">Saltar al contenido</a>

<header class="app-header">
  <div class="header-leading">
    {#if backHref}
      <a class="back" href={backHref}
        aria-label={backHref === '/mis-cursos' ? 'Volver a Mis cursos' : 'Volver al curso'}>
        <span aria-hidden="true">←</span>
      </a>
    {/if}
    <a class="brand" href={user ? '/mis-cursos' : '/acceso'} aria-label="480Academy">
      <span>480<span class="brand-accent">Academy</span></span>
    </a>
  </div>
  <div class="header-end">
    {#if user}
      <div class="session" title={user.name}>
        <span class="session-name">{user.name}</span>
        <span class="session-role">{nombresDeRol[user.role]}</span>
      </div>
    {/if}
    {#if user}
      <SelectorNavegacion onchange={() => { menuOpen = false; }} />
    {/if}
    <Apariencia />
  </div>
</header>

{#if user && course}
  <div class="nav-nueva">
    <PestanasCurso {course} pathname={page.url.pathname} />
  </div>
{/if}

{#if navigating.to}
  <span class="sr-only" role="status">Cargando página</span>
{/if}

<div id="contenido" tabindex="-1" class:with-menu={user != null}>
  {@render children()}
</div>

{#if user}
  <div class="context" bind:this={menuContainer}>
    <button type="button" class="context-toggle" aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
      aria-expanded={menuOpen} aria-controls="menu-contextual" bind:this={menuButton}
      onclick={() => { menuOpen = !menuOpen; }}>
      {#if menuOpen}
        <span aria-hidden="true" class="close-symbol">×</span>
      {:else}
        <span aria-hidden="true" class="dots"></span>
      {/if}
    </button>
    <nav id="menu-contextual" class="context-links" aria-label="Navegación" hidden={!menuOpen}>
      <a href="/mis-cursos" aria-current={page.url.pathname === '/mis-cursos' ? 'page' : undefined}>
        Mis cursos
      </a>
      <a href="/perfil" aria-current={page.url.pathname === '/perfil' && !page.url.hash ? 'page' : undefined}>
        Mi perfil
      </a>
      <a href="/perfil#certificados" onclick={() => { menuOpen = false; }}>Mis certificados</a>
      {#if courseHref}
        <a href={courseHref + '/evaluaciones'}
          aria-current={page.url.pathname === courseHref + '/evaluaciones' ? 'page' : undefined}>
          Evaluaciones
        </a>
        <a href={courseHref + '/progreso'}
          aria-current={page.url.pathname === courseHref + '/progreso' ? 'page' : undefined}>
          Mi progreso
        </a>
        <a href={courseHref + '/foro'}
          aria-current={page.url.pathname === courseHref + '/foro' ? 'page' : undefined}>
          {course.kind === 'welcome' ? 'Foro general' : 'Foro del curso'}
        </a>
        {#if course.mayEdit}
          <a href={courseHref + '/editar'}
            aria-current={page.url.pathname === courseHref + '/editar' ? 'page' : undefined}>
            Editar curso
          </a>
        {/if}
      {/if}
      {#if user.role === 'admin'}
        <a href="/admin" aria-current={page.url.pathname === '/admin' ? 'page' : undefined}>
          Administración
        </a>
      {/if}
      <form action="/salir" method="POST">
        <button type="submit">Cerrar sesión</button>
      </form>
    </nav>
  </div>
  <div class="nav-nueva">
    <NavegacionNueva {user} pathname={page.url.pathname} />
  </div>
{/if}

<style>
  .skip-link {
    position: fixed;
    inset-block-start: 8px;
    inset-inline-start: 8px;
    z-index: 5;
    padding: 10px 14px;
    transform: translateY(-150%);
    border-radius: 8px;
    background: var(--surface);
  }

  .skip-link:focus {
    transform: translateY(0);
  }

  .app-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 56px;
    padding: 0 clamp(16px, 2.5vw, 32px);
    color: #fff;
    background: var(--brand-black);
  }

  .app-header :is(a, button):focus-visible {
    outline-color: #fff;
  }

  .header-leading, .header-end {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .header-end { min-width: 0; }

  .brand, .back {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: #fff;
    text-decoration: none;
  }

  .brand {
    font-weight: 700;
    font-size: 1.25rem;
    letter-spacing: -0.028em;
  }

  .brand-accent {
    color: var(--brand-red);
  }

  .back {
    justify-content: center;
    width: 44px;
    margin-inline-start: -12px;
    font-size: 1.25rem;
  }

  .session {
    display: grid;
    justify-items: end;
    min-width: 0;
    line-height: 1.22;
  }

  .session-name {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.875rem;
    font-weight: 600;
  }

  .session-role {
    color: #dedbdc;
    font-size: 0.6875rem;
  }

  .with-menu {
    padding-block-end: calc(76px + env(safe-area-inset-bottom));
  }

  /* Ambas navegaciones se renderizan; el selector decide cuál se muestra, sin parpadeo al cargar. */
  :global(html:not([data-nav='nueva'])) .nav-nueva,
  :global(html[data-nav='nueva']) .context {
    display: none;
  }

  :global(html[data-nav='nueva']) .with-menu {
    padding-block-end: calc(92px + env(safe-area-inset-bottom));
  }

  .nav-nueva {
    display: contents;
  }

  /* En móvil, la identidad está en la pestaña Mi perfil y deja sitio al selector. */
  @media (max-width: 479px) {
    :global(html[data-nav='nueva']) .session {
      display: none;
    }
  }

  @media (max-width: 379px) {
    .session {
      display: none;
    }
  }

  .context {
    position: fixed;
    inset-inline-end: max(16px, env(safe-area-inset-right));
    inset-block-end: max(16px, env(safe-area-inset-bottom));
    z-index: 3;
    display: flex;
    flex-direction: column-reverse;
    align-items: end;
    gap: 10px;
    max-width: calc(100vw - 32px);
  }

  .context-toggle {
    display: grid;
    place-items: center;
    flex: none;
    width: 52px;
    height: 52px;
    border: 0;
    border-radius: 50%;
    color: #fff;
    background: var(--brand-black);
    box-shadow: var(--floating-shadow);
    cursor: pointer;
  }

  .context-toggle:hover {
    background: #323232;
  }

  :global(html[data-theme='dark']) .context-toggle {
    background: var(--surface-container);
    border: 1px solid var(--control-border);
  }

  :global(html[data-theme='dark']) .context-toggle:hover { background: var(--surface); }

  .dots {
    width: 19px;
    height: 19px;
    /* Los puntos se centran en cada celda de la cuadrícula. */
    background: radial-gradient(circle, #fff 1.45px, transparent 1.9px) repeat;
    background-size: calc(100% / 3) calc(100% / 3);
  }

  .close-symbol {
    font-size: 1.6rem;
    line-height: 1;
  }

  .context-links:not([hidden]) {
    display: grid;
    justify-items: end;
    gap: 6px;
    max-height: calc(100dvh - 96px);
    overflow-y: auto;
    padding: 5px;
    margin: -5px;
    animation: abrir 160ms ease-out;
  }

  .context-links :is(a, button) {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid var(--border);
    border-radius: 24px;
    color: var(--text);
    background: var(--surface);
    box-shadow: var(--floating-shadow);
    text-decoration: none;
    font-weight: 600;
    font-size: 0.875rem;
    cursor: pointer;
  }

  .context-links :is(a:hover, button:hover, [aria-current='page']) {
    color: var(--primary-ink);
    background: var(--primary-soft);
  }

  @keyframes abrir {
    from { opacity: 0; transform: translateY(5px); }
    to { opacity: 1; transform: translateY(0); }
  }
</style>
