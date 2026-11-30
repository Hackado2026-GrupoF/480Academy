<script>
  let { courseId, items = [], selectedId = null, emptyText = 'Aún no hay contenidos en esta lista.' } = $props();

  function enlace(item) {
    const seccion = item.kind === 'topic' ? '/temas/' : '/videos/';
    return '/cursos/' + encodeURIComponent(courseId) + seccion + encodeURIComponent(item.id);
  }

  function reloj(seconds) {
    const enteros = Math.floor(seconds);
    const minutos = Math.floor(enteros / 60);
    return minutos + ':' + String(enteros % 60).padStart(2, '0');
  }
</script>

{#if items.length}
  <ol class="lista" role="list">
    {#each items as item (item.id)}
      {@const continuar = !item.seen && item.kind === 'video' && item.resumeSeconds > 0}
      <li>
        <a href={enlace(item)} aria-current={item.id === selectedId ? 'page' : undefined}
          class:continuar>
          <span class="texto">
            {#if continuar}
              <span class="retomar">Retomar en {reloj(item.resumeSeconds)}</span>
            {/if}
            <strong class="titulo">
              {#if item.ordinal != null}
                <span class="ordinal">{item.ordinal}.</span>
              {/if}
              {item.title}
            </strong>
            {#if item.seen}
              <span class="visto">{item.kind === 'topic' ? 'Completado' : 'Visto'}</span>
            {:else if item.kind === 'video' && Number.isFinite(item.durationSeconds)}
              <span class="duracion">{reloj(item.durationSeconds)}</span>
            {/if}
          </span>
          {#if item.seen}
            <span class="simbolo completado" aria-hidden="true">✓</span>
          {:else if item.kind === 'video'}
            <span class="simbolo reproducir" aria-hidden="true"></span>
          {:else}
            <span class="flecha" aria-hidden="true"></span>
          {/if}
        </a>
      </li>
    {/each}
  </ol>
{:else}
  <p class="panel vacio">{emptyText}</p>
{/if}

<style>
  .lista {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 58px;
    padding: 13px 16px;
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    color: var(--text);
    background: var(--surface);
    box-shadow: var(--card-shadow);
    text-decoration: none;
    transition: border-color 120ms ease, background-color 120ms ease;
  }

  a:hover, a[aria-current='page'] {
    border-color: var(--primary);
    background: var(--primary-soft);
  }

  a.continuar:not(:hover) {
    background: var(--surface-container);
    border-color: var(--control-border);
  }

  a.continuar .reproducir {
    color: var(--primary);
  }

  .texto {
    display: grid;
    justify-items: start;
    gap: 4px;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .titulo {
    font-size: 1rem;
    line-height: 1.35;
  }

  .ordinal {
    margin-inline-end: 3px;
    font-variant-numeric: tabular-nums;
  }

  .visto, .retomar {
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 650;
  }

  .visto {
    color: var(--success-ink, var(--success));
    background: var(--success-soft, var(--surface-container));
  }

  .retomar {
    color: var(--primary-ink);
    background: var(--primary-soft);
  }

  .duracion, .vacio {
    color: var(--muted);
    font-size: 0.875rem;
  }

  .simbolo {
    display: grid;
    place-items: center;
    flex: none;
    width: 21px;
    height: 21px;
    border: 1.5px solid currentColor;
    border-radius: 50%;
  }

  .completado {
    color: var(--success);
    font-size: 0.75rem;
  }

  .reproducir::before {
    width: 0;
    height: 0;
    margin-inline-start: 2px;
    border: 4px solid transparent;
    border-inline-start: 6px solid currentColor;
    border-inline-end: 0;
    content: '';
  }

  .flecha {
    flex: none;
    width: 7px;
    height: 7px;
    margin-inline: 4px;
    border-block-start: 2px solid currentColor;
    border-inline-end: 2px solid currentColor;
    transform: rotate(45deg);
  }
</style>
