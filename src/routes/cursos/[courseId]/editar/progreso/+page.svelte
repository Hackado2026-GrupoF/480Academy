<script>
  import ResumenProgreso from '$lib/components/ResumenProgreso.svelte';

  let { data } = $props();
</script>

<svelte:head><title>Progreso de alumnos · {data.course.title} · 480Academy</title></svelte:head>

<main class="page-shell progress">
  <header>
    <h1>Progreso de alumnos</h1>
    <p>{data.course.title}</p>
  </header>
  {#if data.learners.length}
    <form class="panel" method="GET">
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
  {#if data.learner}
    <h2 class="learner">{data.learner.name}</h2>
    <ResumenProgreso progress={data.progress} />
  {/if}
</main>

<style>
  .progress { max-width: 58rem; }
  h1 { margin-bottom: 4px; }
  header p { color: var(--muted); }
  form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  select { width: min(100%, 18rem); min-height: 44px; padding-inline: 8px; border: 1px solid var(--control-border); border-radius: 8px; background: var(--surface); }
  .learner { margin-top: 20px; }
</style>
