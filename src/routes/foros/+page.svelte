<script>
  let { data } = $props();
</script>

<svelte:head>
  <title>Foros · 480Academy</title>
</svelte:head>

<main class="page-shell">
  <h1>Foros</h1>
  <p class="intro">Pregunta, responde y sigue los hilos de todos tus cursos.</p>
  {#if data.forums.length}
    <ul class="foros" role="list">
      {#each data.forums as foro (foro.id)}
        <li>
          <a class="tarjeta" href={'/cursos/' + encodeURIComponent(foro.id) + '/foro'}>
            <span class="texto">
              <span class="etiqueta" class:general={foro.general}>{foro.general ? 'Foro general' : 'Foro del curso'}</span>
              <strong class="titulo">{foro.title}</strong>
            </span>
            <span class="flecha" aria-hidden="true"></span>
          </a>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="panel vacio">Los foros aparecen aquí cuando tienes acceso a un curso.</p>
  {/if}
</main>

<style>
  h1 { margin-bottom: 4px; }

  .intro, .vacio {
    margin-bottom: 16px;
    color: var(--muted);
  }

  .foros {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .tarjeta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 88px;
    padding: clamp(16px, 2.4vw, 24px);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    color: var(--text);
    background: var(--surface);
    box-shadow: var(--card-shadow);
    text-decoration: none;
    transition: border-color 120ms ease;
  }

  .tarjeta:hover { border-color: var(--primary); }

  .texto {
    display: grid;
    justify-items: start;
    gap: 5px;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .etiqueta {
    padding: 2px 8px;
    border-radius: 24px;
    color: var(--muted);
    background: var(--surface-container);
    font-size: 0.75rem;
    font-weight: 650;
  }

  .etiqueta.general {
    color: var(--primary-ink);
    background: var(--primary-soft);
  }

  .titulo {
    font-size: 1.125rem;
    line-height: 1.35;
  }

  .flecha {
    flex: none;
    width: 8px;
    height: 8px;
    margin-inline: 4px;
    border-block-start: 2px solid currentColor;
    border-inline-end: 2px solid currentColor;
    color: var(--muted);
    transform: rotate(45deg);
  }

  @media (min-width: 760px) {
    .foros { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
