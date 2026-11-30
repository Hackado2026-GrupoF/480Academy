<script>
  import '@fontsource-variable/figtree';
  import '$lib/components/interfaz.css';
  import { navigating, page } from '$app/state';
  import Apariencia from '$lib/components/Apariencia.svelte';
  import NavegacionPrincipal from '$lib/components/NavegacionPrincipal.svelte';
  import PestanasCurso from '$lib/components/PestanasCurso.svelte';
  import { nombresDeRol } from '$lib/components/roles.mjs';

  let { data, children } = $props();
  let user = $derived(data.user ?? page.data.user ?? null);
  let course = $derived(page.data.course ?? null);
  let courseHref = $derived(course ? '/cursos/' + encodeURIComponent(course.id) : null);
  let volver = $derived(destinoAnterior(page.url.pathname, courseHref, page.data.video));

  /* La flecha sube un nivel; las pestañas del curso y la barra inferior cubren los destinos hermanos. */
  function destinoAnterior(pathname, curso, video) {
    if (pathname.startsWith('/perfil/')) return { href: '/perfil', label: 'Volver a mi perfil' };
    if (!curso || !pathname.startsWith(curso)) return null;
    const resto = pathname.slice(curso.length);
    if (resto.startsWith('/editar/')) return { href: curso + '/editar', label: 'Volver a la edición del curso' };
    if (resto.startsWith('/videos/') && video?.topicId) {
      return { href: curso + '/temas/' + encodeURIComponent(video.topicId), label: 'Volver al tema' };
    }
    if (resto.startsWith('/videos/') || resto.startsWith('/temas/')) return { href: curso, label: 'Volver al curso' };
    return { href: '/mis-cursos', label: 'Volver a Mis cursos' };
  }
</script>

<a class="skip-link" href="#contenido">Saltar al contenido</a>

<header class="app-header">
  <div class="header-leading">
    {#if volver}
      <a class="back" href={volver.href} aria-label={volver.label} title={volver.label}>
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
    <Apariencia />
  </div>
</header>

{#if user && course}
  <PestanasCurso {course} pathname={page.url.pathname} />
{/if}

{#if navigating.to}
  <span class="sr-only" role="status">Cargando página</span>
{/if}

<div id="contenido" tabindex="-1" class:with-menu={user != null}>
  {@render children()}
</div>

{#if user}
  <NavegacionPrincipal {user} pathname={page.url.pathname} />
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
    padding-block-end: calc(92px + env(safe-area-inset-bottom));
  }

  /* En móvil, la identidad está en la pestaña Mi perfil. */
  @media (max-width: 479px) {
    .session {
      display: none;
    }
  }
</style>
