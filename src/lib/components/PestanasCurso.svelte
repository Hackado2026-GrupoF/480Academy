<script>
  let { course, pathname } = $props();

  let base = $derived('/cursos/' + encodeURIComponent(course.id));
  let pestanas = $derived([
    { href: base, label: 'Contenido',
      activo: pathname === base || pathname.startsWith(base + '/temas/') || pathname.startsWith(base + '/videos/') },
    { href: base + '/evaluaciones', label: 'Evaluaciones', activo: pathname === base + '/evaluaciones' },
    { href: base + '/progreso', label: 'Mi progreso', activo: pathname === base + '/progreso' },
    { href: base + '/foro', label: course.kind === 'welcome' ? 'Foro general' : 'Foro',
      activo: pathname === base + '/foro' },
    ...(course.mayEdit ?
      [{ href: base + '/editar', label: 'Editar curso', activo: pathname.startsWith(base + '/editar') }] : []),
  ]);
</script>

<nav class="pestanas" aria-label="Secciones del curso">
  <ul role="list">
    {#each pestanas as pestana (pestana.href)}
      <li>
        <a href={pestana.href} aria-current={pestana.activo ? 'page' : undefined}>{pestana.label}</a>
      </li>
    {/each}
  </ul>
</nav>

<style>
  .pestanas {
    position: sticky;
    inset-block-start: 0;
    z-index: 2;
    border-block-end: 1px solid var(--border);
    background: var(--surface);
  }

  ul {
    display: flex;
    gap: 4px;
    width: min(100%, var(--content-width));
    margin: 0 auto;
    padding: 0 clamp(8px, 2.5vw, 16px);
    overflow-x: auto;
    list-style: none;
    scrollbar-width: none;
  }

  ul::-webkit-scrollbar { display: none; }

  li { flex: none; }

  a {
    display: flex;
    align-items: center;
    min-block-size: 48px;
    padding: 0 12px;
    border-block-end: 3px solid transparent;
    color: var(--muted);
    text-decoration: none;
    font-size: 0.875rem;
    font-weight: 600;
    letter-spacing: 0.1px;
    white-space: nowrap;
    transition: color 120ms ease, border-color 120ms ease;
  }

  a:hover { color: var(--text); }

  a[aria-current='page'] {
    color: var(--text);
    border-block-end-color: var(--brand-red);
  }

  a:focus-visible { outline-offset: -3px; }
</style>
