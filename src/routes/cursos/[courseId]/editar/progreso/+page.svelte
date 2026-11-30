<script>
  let { data } = $props();
  const scoreFormat = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
  const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'Europe/Madrid' });
</script>

<svelte:head><title>Progreso de alumnos · {data.course.title} · 480Academy</title></svelte:head>

<main class="page-shell progress">
  <header>
    <a href={'/cursos/' + encodeURIComponent(data.course.id) + '/editar'}>Volver a la edición del curso</a>
    <h1>Progreso de alumnos</h1>
    <p>{data.course.title}</p>
  </header>
  {#if data.learners.length}
    <div class="workspace">
      <form class="panel" method="GET">
        {#if data.cutoff}<input type="hidden" name="corte" value={data.cutoff} />{/if}
        <label for="alumno">Alumno</label>
        <select id="alumno" name="alumno" value={data.learner?.id ?? ''} required>
          <option value="" disabled>Selecciona un alumno</option>
          {#each data.learners as learner (learner.id)}
            <option value={learner.id}>{learner.name}</option>
          {/each}
        </select>
        <button class="primary-button">Ver progreso</button>
      </form>

      {#if data.learner && data.summary}
        <section class="panel report" aria-labelledby="learner-heading">
          <h2 id="learner-heading">{data.learner.name}</h2>
          {#if data.summary.kind === 'insufficient'}
            <p class="summary insufficient"><strong>Datos insuficientes</strong></p>
          {:else if data.summary.kind === 'observed'}
            <dl class="summary observed">
              <dt>Mejor nota final</dt>
              <dd class="score">{scoreFormat.format(data.summary.score)} <small>/ 100</small></dd>
            </dl>
          {:else}
            <div class="summary estimated">
              <dl>
                <dt>Probabilidad estimada de aprobar si se presenta al final</dt>
                <dd class="score">{scoreFormat.format(data.summary.score)} <small>%</small></dd>
              </dl>
              <p>Estimación experimental con confianza {data.summary.confidence}.</p>
              <p>
                Modelo {data.summary.modelVersion} · Corte del
                <time datetime={data.summary.cutoff}>{dateFormat.format(new Date(data.summary.cutoff))}</time>
              </p>
            </div>
          {/if}
        </section>
      {:else}
        <p class="panel empty">Selecciona un alumno para consultar su informe individual.</p>
      {/if}
    </div>
  {:else}
    <p class="panel empty">Aún no hay alumnos con acceso al curso.</p>
  {/if}
</main>

<style>
  .progress { max-width: 1200px; display: grid; gap: 20px; }
  h1 { margin: 8px 0 4px; }
  h2, p, dl, dd { margin: 0; overflow-wrap: anywhere; }
  header p, .empty { color: var(--muted); }
  .workspace { display: grid; gap: 16px; align-items: start; }
  form, .report { min-width: 0; display: grid; gap: 12px; }
  label { font-weight: 650; }
  select {
    width: 100%; min-width: 0; min-height: 44px; padding-inline: 8px;
    border: 1px solid var(--control-border); border-radius: 8px;
    background: var(--surface); color: var(--text);
  }
  button { justify-self: start; }
  .panel { padding: clamp(12px, 3vw, 20px); }
  .summary { padding: 12px; border-radius: 8px; }
  .insufficient, .observed { background: var(--surface-container); color: var(--text); }
  .estimated { display: grid; gap: 8px; background: var(--info-soft); color: var(--info-ink); }
  .score { font-size: 2rem; font-weight: 700; font-variant-numeric: tabular-nums; }
  .score small { font-size: 1rem; font-weight: 500; }
  @media (min-width: 760px) {
    .workspace { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); }
  }
</style>
