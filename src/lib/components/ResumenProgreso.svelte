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
      <div class="video-progress">
        <p>{progress.seen} de {progress.videos.length} vistos</p>
        <progress max={progress.videos.length} value={progress.seen} aria-label="Progreso de vídeos"></progress>
      </div>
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
  .results { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); gap: 8px; }
  .results > div { padding: 10px 12px; border-radius: 8px; background: var(--surface-container); }
  .lines > li { display: flex; flex-wrap: wrap; gap: 4px 12px; padding-block: 8px; }
  .lines > li { border-top: 1px solid var(--border); }
  .lines > li strong { flex: 1 1 14rem; overflow-wrap: anywhere; }
  dd { margin: 0; font-weight: 650; font-variant-numeric: tabular-nums; }
  li span, dt { color: var(--muted); }
  .video-progress { margin-block-end: 12px; }
  .video-progress p { margin-block-end: 4px; }
  progress {
    display: block; width: 100%; max-width: 28rem; height: 8px; overflow: hidden; border: 0;
    border-radius: 999px; background: var(--surface-container); accent-color: var(--primary);
  }
  progress::-webkit-progress-bar { background: var(--surface-container); }
  progress::-webkit-progress-value { background: var(--primary); border-radius: 999px; }
  progress::-moz-progress-bar { background: var(--primary); border-radius: 999px; }
</style>
