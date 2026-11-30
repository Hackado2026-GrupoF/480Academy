<script>
  let { progress } = $props();
  const format = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
  const score = (value, placeholder) => value === null ? placeholder : format.format(value) + ' %';
</script>

<div class="summary">
  <section class="panel" aria-labelledby="resumen-evaluaciones">
    <h2 id="resumen-evaluaciones">Evaluaciones y certificado</h2>
    <dl class="results">
      <div><dt>Evaluación inicial</dt><dd>{score(progress.initialScore, 'Desconocido')}</dd></div>
      <div><dt>Mejor nota final</dt><dd>{score(progress.finalScore, 'Sin intentos')}</dd></div>
      <div><dt>Evaluación final</dt><dd>{progress.passed ? 'Superada' : 'Por superar'}</dd></div>
      {#if progress.improvement !== null}
        <div><dt>Variación inicial a final</dt><dd>{format.format(progress.improvement)} puntos porcentuales</dd></div>
      {/if}
      <div><dt>Certificado</dt><dd>{progress.certificateIssued ? 'Emitido' : 'Sin emitir'}</dd></div>
    </dl>
  </section>

  {#if progress.topics.length}
    <section class="panel" aria-labelledby="resumen-temas">
      <h2 id="resumen-temas">Temas</h2>
      <ul class="lines">
        {#each progress.topics as topic (topic.id)}
          <li>
            <strong>{topic.title}</strong>
            <span>{topic.total > 0 && topic.seen === topic.total ? 'Completado' : `${topic.seen} de ${topic.total} vídeos vistos`}</span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <section class="panel" aria-labelledby="resumen-videos">
    <h2 id="resumen-videos">Vídeos</h2>
    {#if progress.videos.length}
      <p>{progress.seen} de {progress.videos.length} vistos</p>
      <ul class="lines">
        {#each progress.videos as video (video.id)}
          <li>
            <strong>{video.title}</strong>
            <span>{video.seen ? (video.seenOrigin === 'manual' ? 'Visto, marcado manualmente' : 'Visto por reproducción') : 'Pendiente'}</span>
            {#if video.observedSeconds > 0}
              <span>{video.observedSeconds} s de vídeo reproducidos</span>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p>El curso aún no tiene vídeos.</p>
    {/if}
  </section>
</div>

<style>
  .summary { display: grid; gap: 16px; }
  .results, .lines { margin-block: 0; padding: 0; }
  .results > div, .lines > li { display: flex; flex-wrap: wrap; gap: 4px 12px; padding-block: 8px; }
  .results > div { justify-content: space-between; }
  .lines > li { border-top: 1px solid var(--border); }
  .lines > li strong { flex: 1 1 14rem; overflow-wrap: anywhere; }
  dd { margin: 0; font-weight: 650; }
  li span, dt { color: var(--muted); }
</style>
