<script>
  let { user, pathname } = $props();

  let destinos = $derived([
    { href: '/mis-cursos', label: 'Mis cursos', icono: 'cursos',
      activo: pathname === '/mis-cursos' || pathname.startsWith('/cursos/') },
    { href: '/foros', label: 'Foros', icono: 'foros', activo: pathname === '/foros' },
    { href: '/perfil', label: 'Mi perfil', icono: 'perfil', activo: pathname.startsWith('/perfil') },
    ...(user.role === 'admin' ?
      [{ href: '/admin', label: 'Administración', corto: 'Admin', icono: 'admin',
        activo: pathname.startsWith('/admin') }] : []),
  ]);
</script>

<nav class="barra" aria-label="Navegación principal">
  <ul role="list" style:--columnas={destinos.length}>
    {#each destinos as destino (destino.href)}
      <li>
        <a href={destino.href} aria-current={destino.activo ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {#if destino.icono === 'cursos'}
              <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z" />
              <path d="M13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13z" />
              <path d="M7 8h1M16 8h1" />
            {:else if destino.icono === 'foros'}
              <path d="M4 5h11v8H8l-4 3z" />
              <path d="M15 9h5v8l-3-2h-6v-2" />
            {:else if destino.icono === 'perfil'}
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
            {:else}
              <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
              <path d="M9 12l2 2 4-4" />
            {/if}
          </svg>
          {#if destino.corto}
            <span class="largo">{destino.label}</span>
            <span class="corto" aria-hidden="true">{destino.corto}</span>
            <span class="sr-only corto">{destino.label}</span>
          {:else}
            <span>{destino.label}</span>
          {/if}
        </a>
      </li>
    {/each}
  </ul>
</nav>

<style>
  .barra {
    position: fixed;
    inset-inline: 0;
    inset-block-end: max(12px, env(safe-area-inset-bottom));
    z-index: 3;
    display: flex;
    justify-content: center;
    padding-inline: max(12px, env(safe-area-inset-left)) max(12px, env(safe-area-inset-right));
    pointer-events: none;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(var(--columnas), minmax(0, 1fr));
    gap: 4px;
    inline-size: min(100%, 520px);
    margin: 0;
    padding: 6px;
    list-style: none;
    border: 1px solid var(--border);
    border-radius: 32px;
    background: var(--surface);
    box-shadow: var(--floating-shadow);
    pointer-events: auto;
  }

  a {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-block-size: 52px;
    padding: 4px 6px;
    border-radius: 26px;
    color: var(--text);
    text-decoration: none;
    font-size: 0.6875rem;
    font-weight: 600;
    letter-spacing: 0.2px;
    line-height: 14px;
    text-align: center;
    transition: background-color 120ms ease, color 120ms ease;
  }

  a span {
    max-inline-size: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .corto { display: none; }

  @media (max-width: 479px) {
    .largo { display: none; }
    .corto { display: inline; }
    .corto.sr-only { display: block; }
  }

  a:hover { background: var(--surface-container); }

  a[aria-current='page'] {
    color: var(--primary-ink);
    background: var(--primary-soft);
  }

  svg {
    inline-size: 22px;
    block-size: 22px;
    fill: none;
    stroke: var(--primary);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
