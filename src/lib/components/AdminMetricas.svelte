<script>
  let { metrics, courses, selectedCourse, environment, preview, message, error } = $props();
  const number = new Intl.NumberFormat('es-ES');
  const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'Europe/Madrid' });
  const labels = { visit: 'Visitas', playback: 'Reproducción', video_mark: 'Vídeos vistos', question_shown: 'Preguntas mostradas',
    question_answer: 'Respuestas de vídeo', forum: 'Participación en foros', assessment: 'Evaluaciones' };
  let max = $derived(Math.max(1, ...metrics.days.map(({ total }) => total)));
  const courseName = (id) => courses.find((course) => course.id === id)?.title ?? id;
</script>

<section class="panel section" aria-labelledby="metrics-heading">
  <div class="heading">
    <div><h2 id="metrics-heading">Métricas de aprendizaje</h2><p>Historial activo del piloto</p></div>
    <div class="controls">
      <form method="GET" action="/admin#metricas" class="controls">
      <label>Curso <select name="curso" value={selectedCourse ?? ''}>
          <option value="">Todos los cursos</option>
          {#each courses as course (course.id)}<option value={course.id}>{course.title}</option>{/each}
        </select></label>
        <button class="secondary-button">Ver métricas</button>
      </form>
      <a class="secondary-button" href="#generar-metricas">Generar métricas sintéticas</a>
    </div>
  </div>
  <dl class="totals">
    <div><dt>Eventos</dt><dd>{number.format(metrics.total)}</dd></div>
    <div><dt>Perfiles con actividad</dt><dd>{number.format(metrics.learners)}</dd></div>
    <div><dt>Capturados</dt><dd>{number.format(metrics.observed)}</dd></div>
    <div><dt>Simulados</dt><dd>{number.format(metrics.seeded)}</dd></div>
  </dl>
  {#if metrics.lastReset}<p>Última inicialización · {date.format(new Date(metrics.lastReset.completedAt))}</p>{/if}
  {#if metrics.days.length}
    <figure>
      <figcaption>Eventos diarios</figcaption>
      <div class="plot" aria-hidden="true">
        {#each metrics.days as day (day.day)}
          <div class="bar" title={day.day + ' · ' + day.total}>
            <span class="observed" style:height={day.observed / max * 100 + '%'}></span>
            <span class="seeded" style:height={day.seeded / max * 100 + '%'}></span>
          </div>
        {/each}
      </div>
      <p class="legend"><span class="observed">Capturados</span> <span class="seeded">Simulados</span></p>
      <details><summary>Consultar valores diarios</summary>
        <table><thead><tr><th>Día</th><th>Total</th><th>Capturados</th><th>Simulados</th></tr></thead><tbody>
          {#each metrics.days as day (day.day)}
            <tr><td>{day.day}</td><td>{day.total}</td><td>{day.observed}</td><td>{day.seeded}</td></tr>
          {/each}
        </tbody></table>
      </details>
    </figure>
    <ul class="signals">{#each metrics.signals as signal (signal.kind)}<li>{labels[signal.kind] ?? signal.kind} <strong>{number.format(signal.count)}</strong></li>{/each}</ul>
  {:else}<p>Todavía no hay eventos para la selección.</p>{/if}
  <div class="controls">
    <form method="POST" action="?/recalibrate" class="controls">
      <label>Curso para recalibrar <select name="courseId" required value={selectedCourse ?? ''}>
        <option value="" disabled>Elige un curso</option>
        {#each courses as course (course.id)}<option value={course.id}>{course.title}</option>{/each}
      </select></label>
      <button class="secondary-button">Recalibrar</button>
    </form>
    <form method="POST" action="?/patterns" class="controls">
      <label>Curso para investigar <select name="courseId" required value={selectedCourse ?? ''}>
        <option value="" disabled>Elige un curso</option>
        {#each courses as course (course.id)}<option value={course.id}>{course.title}</option>{/each}
      </select></label>
      <button class="secondary-button">Buscar patrones con IA</button>
    </form>
  </div>
  {#if metrics.models.length}
    <details><summary>Historial de recalibración</summary>
      <ul class="models">{#each metrics.models as model (model.id)}
        <li>
          <strong>{courseName(model.courseId)} · versión {model.number}</strong>
          <span>{model.active ? 'Activa y experimental' : 'Sin activar'} · {date.format(new Date(model.createdAt))}</span>
          <span>Éxito · {model.statistics?.success?.training ?? 0} ejemplos de ajuste y {model.statistics?.success?.validation ?? 0} de validación</span>
        </li>
      {/each}</ul>
    </details>
  {/if}
</section>

<section class="panel section" id="generar-metricas" aria-labelledby="initialize-heading" tabindex="-1">
  <h2 id="initialize-heading">Generar métricas sintéticas</h2>
  {#if error}<p class="feedback problem" role="alert">{error}</p>{/if}
  {#if message}<p class="feedback" role="status">{message}</p>{/if}
  <p class="warning"><strong>Se sustituirá todo el historial de métricas {environment}.</strong>
    El reinicio afecta a todos los cursos. La captura continuará después de generar los datos simulados.</p>
  <form method="POST" action="?/previewMetrics#generar-metricas" class="controls">
    <label>Semilla de la simulación <input name="seed" value={preview?.seed ?? 'piloto-p2'} required maxlength="64" /></label>
    <button class="secondary-button">Previsualizar reinicio</button>
  </form>
  {#if preview}
    <div class="section warning">
      <p>{number.format(preview.eventCount)} eventos actuales · {number.format(preview.learnerCount)} perfiles y {number.format(preview.courseCount)} cursos previstos.</p>
      <form method="POST" action="?/resetMetrics#generar-metricas" class="controls">
        <input type="hidden" name="seed" value={preview.seed} />
        <input type="hidden" name="expected" value={preview.expected} />
        <input type="hidden" name="requestId" value={preview.requestId} />
        <label>Escribe REINICIAR <input name="confirmation" required autocomplete="off" pattern="REINICIAR" /></label>
        <button class="primary-button">Aplicar reinicio</button>
      </form>
    </div>
  {/if}
</section>

<style>
  .section { display: grid; gap: 16px; min-width: 0; }
  .heading, .controls { display: flex; flex-wrap: wrap; align-items: end; gap: 10px 20px; }
  .heading { justify-content: space-between; }
  h2, p, figure, dl, dd { margin: 0; }
  .heading p { color: var(--muted); }
  label { display: grid; gap: 4px; min-width: 0; max-width: 100%; }
  input, select {
    min-height: 44px;
    padding: 6px 8px;
    max-width: 100%;
    border: 1px solid var(--control-border);
    border-radius: 8px;
    background: var(--surface);
    color: var(--text);
  }
  .totals { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 12px; }
  .totals div {
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--surface-container);
  }
  dt { color: var(--muted); }
  dd { font-size: 1.4rem; font-weight: 700; font-variant-numeric: tabular-nums; }
  .plot { display: flex; align-items: stretch; gap: 2px; height: 8rem; border-bottom: 1px solid var(--border); margin-block: 8px; }
  .bar { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; }
  .seeded { --marker: repeating-linear-gradient(135deg, var(--primary) 0 3px, var(--surface) 3px 4px); }
  .observed { --marker: var(--info, #0053db); }
  .bar span { background: var(--marker); }
  .legend { margin-bottom: 12px; display: flex; gap: 14px; flex-wrap: wrap; }
  .legend span { display: inline-flex; gap: 6px; align-items: center; }
  .legend span::before { content: ''; width: 12px; height: 12px; background: var(--marker); border-radius: 2px; }
  .signals { display: flex; flex-wrap: wrap; gap: 8px; list-style: none; margin: 0; padding: 0; }
  .signals li { padding: 5px 8px; border: 1px solid var(--border); border-radius: 8px; }
  table { border-collapse: collapse; }
  th, td { text-align: start; padding: 5px 10px 5px 0; }
  .models { display: grid; gap: 8px; padding-inline-start: 20px; }
  .models li span { display: block; }
  #generar-metricas { scroll-margin-block-start: 16px; }
  .warning {
    padding: 12px;
    border-inline-start: 3px solid var(--warning, #904d00);
    border-radius: 8px;
    background: var(--warning-soft, #ffede3);
    color: var(--warning-ink, #2f1500);
  }
  .feedback {
    padding: 12px;
    border-inline-start: 3px solid var(--success);
    border-radius: 8px;
    background: var(--success-soft, #c5ffc8);
    color: var(--success-ink, #002109);
  }
  .problem { border-color: var(--error); background: var(--error-soft, #ffedea); color: var(--error-ink, #410002); }
</style>
