<script>
  import { tick } from 'svelte';
  import { AVISO_CURSO_BLOQUEADO } from '$lib/domain/catalogo.mjs';

  let { catalog = [] } = $props();
  let dialogo = $state();
  let nombreBloqueado = $state('');
  let origen;

  const estados = {
    1: 'Edición',
    2: 'Bienvenida',
    3: 'Visitado',
    4: 'Disponible',
    5: 'Sin acceso',
  };

  async function mostrarAviso(event, titulo) {
    origen = event.currentTarget;
    nombreBloqueado = titulo;
    await tick();
    if (dialogo && !dialogo.open) dialogo.showModal();
  }

  function devolverFoco() {
    origen?.focus();
    origen = undefined;
  }
</script>

{#snippet tarjeta(curso)}
  <span class="texto">
    <span class="estado" class:activo={curso.group <= 3}>{estados[curso.group]}</span>
    <strong class="titulo">{curso.title}</strong>
    {#if curso.summary}
      <span class="resumen">{curso.summary}</span>
    {/if}
    {#if curso.group === 3 && curso.kind !== 'welcome'}
      <span class="retomar">Continuar</span>
    {/if}
  </span>
  {#if curso.action === 'notice'}
    <span class="candado" aria-hidden="true"></span>
  {:else}
    <span class="flecha" aria-hidden="true"></span>
  {/if}
{/snippet}

{#if catalog.length}
  <ul class="catalogo" role="list">
    {#each catalog as curso (curso.id)}
      <li class:bloqueado={curso.action === 'notice'}>
        {#if curso.action === 'notice'}
          <button class="tarjeta" type="button" aria-haspopup="dialog"
            onclick={(event) => mostrarAviso(event, curso.title)}>
            {@render tarjeta(curso)}
          </button>
        {:else}
          <a class="tarjeta" href={'/cursos/' + encodeURIComponent(curso.id)}>
            {@render tarjeta(curso)}
          </a>
        {/if}
      </li>
    {/each}
  </ul>
{:else}
  <p class="panel vacio">Aún no hay cursos disponibles.</p>
{/if}

<dialog aria-labelledby="curso-bloqueado-titulo" aria-describedby="curso-bloqueado-aviso"
  bind:this={dialogo} onclose={devolverFoco}>
  <h2 id="curso-bloqueado-titulo">{nombreBloqueado}</h2>
  <p id="curso-bloqueado-aviso">{AVISO_CURSO_BLOQUEADO}</p>
  <form method="dialog">
    <button class="primary-button" type="submit">Entendido</button>
  </form>
</dialog>

<style>
  .catalogo {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    min-width: 0;
  }

  .tarjeta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    height: 100%;
    min-height: 106px;
    padding: clamp(16px, 2.4vw, 24px);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    color: var(--text);
    background: var(--surface);
    box-shadow: var(--card-shadow);
    text-align: start;
    text-decoration: none;
    cursor: pointer;
    transition: border-color 120ms ease, background-color 120ms ease;
  }

  .tarjeta:hover {
    border-color: var(--primary);
  }

  .bloqueado .tarjeta {
    background: var(--surface-container);
    box-shadow: none;
  }

  .texto {
    display: grid;
    justify-items: start;
    gap: 5px;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .estado {
    padding: 2px 8px;
    border-radius: 24px;
    color: var(--muted);
    background: var(--surface-container);
    font-size: 0.75rem;
    font-weight: 650;
  }

  .estado.activo {
    color: var(--primary-ink);
    background: var(--primary-soft);
  }

  .bloqueado .estado {
    background: var(--surface);
  }

  .bloqueado .tarjeta, .flecha {
    color: var(--muted);
  }

  .titulo {
    font-size: 1.125rem;
    line-height: 1.35;
  }

  .resumen, .vacio, .retomar {
    color: var(--muted);
    font-size: 0.875rem;
  }

  .retomar {
    color: var(--primary);
    font-weight: 650;
  }

  .flecha {
    flex: none;
    width: 8px;
    height: 8px;
    margin-inline: 4px;
    border-block-start: 2px solid currentColor;
    border-inline-end: 2px solid currentColor;
    transform: rotate(45deg);
  }

  .candado {
    position: relative;
    flex: none;
    width: 13px;
    height: 10px;
    margin-inline: 2px;
    margin-block-start: 5px;
    border: 1.5px solid currentColor;
    border-radius: 2px;
  }

  .candado::before {
    position: absolute;
    inset: -7px 1.5px auto;
    height: 7px;
    border: 1.5px solid currentColor;
    border-block-end: 0;
    border-radius: 5px 5px 0 0;
    content: '';
  }

  dialog {
    width: min(calc(100% - 32px), 29rem);
    padding: 24px;
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    color: var(--text);
    background: var(--surface);
    box-shadow: 0 12px 32px rgb(0 0 0 / 30%);
  }

  dialog::backdrop {
    background: rgb(20 20 20 / 52%);
  }

  dialog h2 {
    margin-bottom: 8px;
  }

  dialog p {
    color: var(--muted);
  }

  dialog form {
    display: flex;
    justify-content: flex-end;
  }

  @media (min-width: 720px) {
    .catalogo {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    .catalogo li.bloqueado:nth-child(odd):last-child {
      grid-column: 1 / -1;
    }
  }
</style>
