<script>
  import { enhance } from '$app/forms';
  import ForoMensaje from './ForoMensaje.svelte';

  let { mensaje, hilo, requestId, docente, nivel = 0 } = $props();
  let raiz = $derived(nivel === 0);
  let opcionElegida = $derived(mensaje.poll?.options.find(({ selected }) => selected));
  const formato = new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Madrid',
  });
  const fecha = (valor) => formato.format(new Date(valor));
</script>

{#snippet objetivo()}
  <input type="hidden" name="threadId" value={hilo} />
  {#if !raiz}<input type="hidden" name="replyId" value={mensaje.id} />{/if}
{/snippet}

<article class:panel={raiz} class:respuesta={!raiz} class:fijada={mensaje.pinned}>
  <p class="meta">
    <strong>{mensaje.author}</strong>
    <time datetime={mensaje.createdAt}>{fecha(mensaje.createdAt)}</time>
    {#if !raiz && mensaje.rating != null}
      <span class="valoracion">Valoración docente · {mensaje.rating}/10</span>
    {/if}
  </p>

  {#if raiz}
    {#if mensaje.kind === 'announcement'}
      <p class="estado">{mensaje.pinned ? 'Anuncio fijado' : 'Anuncio desactivado'}</p>
    {:else if mensaje.kind === 'poll'}
      <p class="estado">{mensaje.pinned ? 'Encuesta abierta · Fijada' : 'Encuesta cerrada'}</p>
    {:else if mensaje.resolved}
      <p class="estado util">Consulta con respuesta útil</p>
    {/if}
    <h2>{mensaje.title}</h2>
  {/if}

  <p class="texto">{mensaje.body}</p>

  {#if mensaje.editedAt}
    {#if mensaje.history?.length}
      <details class="historial">
        <summary>Última edición <time datetime={mensaje.editedAt}>{fecha(mensaje.editedAt)}</time></summary>
        <ol>
          {#each mensaje.history as version}
            <li>
              <p class="meta"><time datetime={version.savedAt}>{fecha(version.savedAt)}</time> · {version.editor}</p>
              {#if version.title}<strong>{version.title}</strong>{/if}
              <p class="texto">{version.body}</p>
            </li>
          {/each}
        </ol>
      </details>
    {:else}
      <p class="edicion">Última edición <time datetime={mensaje.editedAt}>{fecha(mensaje.editedAt)}</time></p>
    {/if}
  {/if}

  {#if mensaje.poll}
    {@const poll = mensaje.poll}
    {#if poll.active && poll.endsAt}
      <p class="edicion">Cierre programado <time datetime={poll.endsAt}>{fecha(poll.endsAt)}</time></p>
    {/if}
    {#if poll.active && !opcionElegida}
      <form class="voto" method="POST" action="?/votar" use:enhance>
        {@render objetivo()}
        <fieldset>
          <legend>Elige una opción</legend>
          {#each poll.options as option (option.position)}
            <label class="opcion">
              <input type="radio" name="position" value={option.position} required /> {option.label}
            </label>
          {/each}
        </fieldset>
        <button class="secondary-button">Votar</button>
      </form>
    {:else if !poll.active}
      <h3>Resultados de la encuesta</h3>
      <ul class="resultados">
        {#each poll.options as option (option.position)}
          <li>{option.label} · {option.votes} {option.votes === 1 ? 'voto' : 'votos'}</li>
        {/each}
      </ul>
    {/if}
    {#if opcionElegida}<p class="edicion">Tu voto · {opcionElegida.label}</p>{/if}
  {/if}

  {#if raiz && mensaje.replies.length}
    <p class="edicion">Última respuesta <time datetime={mensaje.lastActivityAt}>{fecha(mensaje.lastActivityAt)}</time></p>
  {/if}
  {#if raiz && mensaje.newReplies > 0}
    <form class="lectura" method="POST" action="?/leido" use:enhance>
      {@render objetivo()}
      <span>{mensaje.newReplies === 1 ? '1 respuesta nueva' : mensaje.newReplies + ' respuestas nuevas'}</span>
      <button class="secondary-button">Marcar como leído</button>
    </form>
  {/if}

  <div class="acciones">
    <details>
      <summary>Responder</summary>
      <form class="campos" method="POST" action="?/responder" use:enhance>
        {@render objetivo()}
        <input type="hidden" name="requestId" value={requestId} />
        <label>Respuesta <textarea name="body" rows="3" required maxlength="5000"></textarea></label>
        <button class="primary-button">Publicar respuesta</button>
      </form>
    </details>

    {#if mensaje.canEdit}
      <details>
        <summary>Editar mensaje</summary>
        <form class="campos" method="POST" action="?/editar" use:enhance>
          {@render objetivo()}
          <input type="hidden" name="revision" value={mensaje.revision} />
          {#if raiz}<label>Título <input name="title" value={mensaje.title} required maxlength="120" /></label>{/if}
          <label>Mensaje <textarea name="body" rows="3" value={mensaje.body} required maxlength="5000"></textarea></label>
          <button class="secondary-button">Guardar mensaje</button>
        </form>
      </details>
    {/if}

    {#if docente && raiz && mensaje.pinned}
      <form class="desactivar" method="POST" action="?/desactivar" use:enhance>
        {@render objetivo()}
        <button class="secondary-button">{mensaje.kind === 'poll' ? 'Cerrar encuesta' : 'Desactivar anuncio'}</button>
      </form>
    {/if}

    {#if mensaje.ratingRevision != null}
      <details>
        <summary>{mensaje.rating == null ? 'Valorar respuesta' : 'Corregir valoración'}</summary>
        <form class="campos" method="POST" action="?/valorar" use:enhance>
          {@render objetivo()}
          <input type="hidden" name="revision" value={mensaje.ratingRevision} />
          <label>Puntuación del 0 al 10
            <input type="number" name="score" min="0" max="10" step="1" value={mensaje.rating ?? undefined} required />
          </label>
          <button class="secondary-button">Guardar valoración</button>
        </form>
      </details>
    {/if}
  </div>
</article>

{#if mensaje.replies.length}
  <ol class="respuestas" class:sangrada={nivel < 3} aria-label={raiz ? 'Respuestas al hilo' : 'Respuestas anidadas'}>
    {#each mensaje.replies as respuesta (respuesta.id)}
      <li><ForoMensaje mensaje={respuesta} {hilo} {requestId} {docente} nivel={nivel + 1} /></li>
    {/each}
  </ol>
{/if}

<style>
  article { min-width: 0; overflow-wrap: anywhere; }
  h2 { margin-bottom: 8px; }
  h3 { font-size: 1rem; margin: 14px 0 4px; }
  .fijada { border-inline-start: 4px solid var(--primary); }
  .estado, .valoracion {
    width: fit-content; max-width: 100%; padding: 2px 8px; border-radius: 999px;
    color: var(--primary-ink); background: var(--primary-soft); font-size: 0.75rem; font-weight: 650;
  }
  .estado { margin-bottom: 8px; }
  .util { color: var(--success-ink); background: var(--success-soft); }
  .valoracion { color: var(--warning-ink); background: var(--warning-soft); }
  .meta { display: flex; gap: 4px 12px; flex-wrap: wrap; align-items: baseline; margin-bottom: 8px; }
  .meta strong { color: var(--text); }
  .texto { white-space: pre-wrap; margin-bottom: 8px; }
  .meta, .edicion, .historial { color: var(--muted); font-size: 0.9rem; }
  .edicion { margin-bottom: 4px; }
  .respuesta {
    margin-block-start: 8px; padding: 12px; border: 1px solid var(--border);
    border-radius: var(--radius-card); background: var(--surface-container);
  }
  .respuestas { list-style: none; margin: 0; padding: 0; }
  .respuestas.sangrada {
    margin-inline-start: 4px; padding-inline-start: clamp(5px, 1.5vw, 12px);
    border-inline-start: 1px solid var(--control-border);
  }
  .historial ol, .resultados { padding-inline-start: 1.25rem; margin-block: 4px 12px; }
  .historial li + li { border-top: 1px solid var(--border); padding-top: 6px; }
  .acciones { border-top: 1px solid var(--border); margin-top: 12px; }
  .acciones details + details { border-top: 1px solid var(--border); }
  .lectura { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
  .lectura span { font-weight: 650; }
  .desactivar { padding-block: 8px; }
  summary { cursor: pointer; font-weight: 650; min-height: 44px; align-content: center; }
  summary:focus-visible { outline: 3px solid var(--focus, var(--primary)); outline-offset: 2px; }
  .campos { display: grid; gap: 10px; padding: 6px 0 12px; }
  .campos label { display: grid; gap: 4px; font-weight: 650; }
  .campos input, .campos textarea {
    width: 100%; min-width: 0; min-height: 44px;
    border: 1px solid var(--control-border); border-radius: 8px;
    background: var(--surface); color: inherit; padding: 8px 10px;
  }
  button { justify-self: start; }
  .voto { padding-top: 10px; }
  fieldset { border: 0; padding: 0; margin: 0 0 8px; min-inline-size: 0; }
  legend { font-weight: 650; padding: 0; }
  .opcion { display: flex; gap: 8px; align-items: center; min-height: 44px; }
  .opcion input { flex: 0 0 auto; }
</style>
