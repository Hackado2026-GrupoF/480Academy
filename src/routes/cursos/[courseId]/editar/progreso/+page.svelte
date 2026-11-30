<script>
  let { data } = $props();
  const scoreFormat = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
  const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'Europe/Madrid' });
</script>

<svelte:head><title>Progreso de alumnos · {data.course.title} · 480Academy</title></svelte:head>

<main class="page-shell progress">
  <header>
    <h1>Progreso de alumnos</h1>
    <p>{data.course.title}</p>
  </header>
  {#if data.learners.length}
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
  {:else}
    <p class="panel">Aún no hay alumnos con acceso al curso.</p>
  {/if}
  {#if data.learner && data.summary}
    <section class="panel report" aria-labelledby="learner-heading">
      <h2 id="learner-heading">{data.learner.name}</h2>
      {#if data.summary.kind === 'insufficient'}
        <p>Datos insuficientes</p>
      {:else if data.summary.kind === 'observed'}
        <p>Mejor nota final</p>
        <p class="score">{scoreFormat.format(data.summary.score)} <small>/ 100</small></p>
      {:else}
        <p>Probabilidad estimada de aprobar si se presenta al final</p>
        <p class="score">{scoreFormat.format(data.summary.score)} <small>%</small></p>
        <p class="details">Estimación experimental con confianza {data.summary.confidence}.</p>
        <p class="details">
          Modelo {data.summary.modelVersion} ·
          <time datetime={data.summary.cutoff}>{dateFormat.format(new Date(data.summary.cutoff))}</time>
        </p>
      {/if}
    </section>
  {/if}
</main>

<style>
  .progress { max-width: 58rem; }
  h1 { margin-bottom: 4px; }
  header p { color: var(--muted); }
  form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  select { width: min(100%, 18rem); min-height: 44px; padding-inline: 8px; border: 1px solid var(--control-border); border-radius: 8px; background: var(--surface); }
  .report { margin-top: 20px; }
  .score { font-size: 2.25rem; font-weight: 700; margin: 0.25em 0; }
  .score small, .details { color: var(--muted); font-size: 0.95rem; font-weight: 500; }
</style>
