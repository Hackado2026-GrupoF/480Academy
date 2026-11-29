<script>
  import EditorEvaluacion from './EditorEvaluacion.svelte';

  let { data, form } = $props();
  let courseHref = $derived('/cursos/' + encodeURIComponent(data.course.id));
  const evaluations = [
    { kind: 'initial', title: 'Test inicial' },
    { kind: 'final', title: 'Test final' },
  ];
</script>

<svelte:head><title>Editar evaluaciones · {data.course.title} · 480Academy</title></svelte:head>

<main class="page-shell editor">
  <a href={courseHref + '/editar'}>Volver a la edición del curso</a>
  <h1>Editar evaluaciones</h1>
  <p>{data.course.title}</p>
  {#if form?.error}<p class="feedback problem" role="alert">{form.error}</p>{/if}
  {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}

  <div class="forms">
    {#each evaluations as { kind, title } (kind)}
      {#key data.tests[kind].id}
        <EditorEvaluacion {kind} {title} test={data.tests[kind]} limits={data.limits} />
      {/key}
    {/each}
  </div>
</main>

<style>
  .editor { max-width: 960px; }
  h1 { margin: 8px 0; }
  .forms { display: grid; gap: 16px; }
  .feedback { padding: 12px; border-left: 3px solid var(--success); }
  .problem { border-color: var(--error); }
</style>
