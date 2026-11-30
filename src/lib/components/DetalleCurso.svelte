<script>
  import ListaUnidades from './ListaUnidades.svelte';
  import CertificadoCurso from './CertificadoCurso.svelte';

  let { course, topic = null, learning = null, form = null } = $props();
  let items = $derived(course.items ?? []);
  let vistos = $derived(items.filter((item) => item.seen).length);
  let courseHref = $derived('/cursos/' + encodeURIComponent(course.id));
  let tematico = $derived(course.kind === 'thematic');
  let progreso = $derived(tematico
    ? vistos + ' de ' + items.length + ' temas completados'
    : vistos + ' de ' + items.length + ' vídeos vistos');
  let modos = { fixed: 'Orden fijo', adaptive: 'Orden adaptativo' };
</script>

<svelte:head>
  <title>{topic ? topic.title + ' · ' : ''}{course.title} · 480Academy</title>
</svelte:head>

<main class="page-shell">
  <header class="course-heading">
    <div>
      <h1>{course.title}</h1>
      {#if course.summary && !topic}
        <p class="summary">{course.summary}</p>
      {/if}
    </div>
    {#if course.mayEdit}
      <a class="secondary-button" href={courseHref + '/editar'}>Editar curso</a>
    {/if}
  </header>

  {#if items.length}
    <div class="progreso">
      <span>{progreso}</span>
      <progress max={items.length} value={vistos} aria-label={progreso}></progress>
    </div>
  {/if}

  {#if learning?.initial}
    <section class="panel initial" aria-labelledby="test-inicial">
      <h2 id="test-inicial">Test inicial</h2>
      {#if learning.initial.status === 'available'}
        <p>Esta evaluación opcional mide tu punto de partida. Puedes hacerla antes de completar el primer {tematico ? 'tema' : 'vídeo'} del curso.</p>
        <a class="primary-button" href={courseHref + '/evaluaciones#assessment-initial'}>Abrir test inicial</a>
      {:else if learning.initial.status === 'submitted'}
        <p>Ya has enviado tu test inicial. <a href={courseHref + '/evaluaciones#assessment-initial'}>Consultar resultado</a></p>
      {:else}
        <p>El test inicial se cerró al completar el primer {tematico ? 'tema' : 'vídeo'} del curso.</p>
      {/if}
    </section>
  {/if}

  <CertificadoCurso certificate={learning?.certificate} {form} />

  {#if course.kind === 'welcome'}
    <article class="panel bienvenida">
      <p>{course.body}</p>
      <a class="primary-button" href={courseHref + '/foro'}>Abrir el foro general</a>
    </article>
  {:else}
    {#if topic}
      <div class="tema-layout">
        <section class="tema-actual panel" aria-labelledby="tema-titulo">
          <header class="tema-cabecera">
            <h2 id="tema-titulo">{topic.title}</h2>
            <p class="modo">{modos[topic.mode]}</p>
          </header>
          <ListaUnidades courseId={course.id} items={topic.items} />
        </section>
        <nav class="temas" aria-label="Temas">
          <h2>Temas</h2>
          <ListaUnidades courseId={course.id} {items} selectedId={topic.id} />
        </nav>
      </div>
    {:else}
      {#if course.body}
        <p class="descripcion">{course.body}</p>
      {/if}
      <section aria-labelledby="contenido-titulo">
        <div class="titulo-lista">
          <h2 id="contenido-titulo">{tematico ? 'Temas' : 'Vídeos'}</h2>
          <p class="modo">{modos[course.mode]}</p>
        </div>
        <ListaUnidades courseId={course.id} {items}
          emptyText={tematico ? 'Este curso aún no tiene temas.' : 'Este curso aún no tiene vídeos.'} />
      </section>
    {/if}
  {/if}
</main>

<style>
  .course-heading, .titulo-lista {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
  }

  .course-heading {
    margin-bottom: 16px;
  }

  .course-heading > div {
    flex: 1 1 18rem;
    min-width: 0;
  }

  h1 {
    margin-bottom: 0;
  }

  h2 {
    margin-bottom: 8px;
  }

  .summary {
    margin-top: 5px;
    margin-bottom: 0;
  }

  .summary, .descripcion, .modo, .progreso span {
    color: var(--muted);
  }

  .descripcion {
    margin-block: 0 20px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .bienvenida {
    max-width: 48rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .bienvenida .primary-button {
    white-space: normal;
  }

  .initial { margin-block: 16px; border-inline-start: 3px solid var(--primary); }
  .initial h2 { margin-top: 0; }
  .initial p { margin-bottom: 8px; }
  .initial p:last-child { margin-bottom: 0; }

  .progreso {
    display: grid;
    gap: 5px;
    max-width: 30rem;
    margin-bottom: 20px;
    font-size: 0.8125rem;
  }

  progress {
    width: 100%;
    height: 8px;
    overflow: hidden;
    border: 0;
    border-radius: 12px;
    color: var(--primary);
    background: var(--surface-container);
    accent-color: var(--primary);
  }

  progress::-webkit-progress-bar {
    background: var(--surface-container);
  }

  progress::-webkit-progress-value {
    border-radius: 12px;
    background: var(--primary);
  }

  progress::-moz-progress-bar {
    border-radius: 12px;
    background: var(--primary);
  }

  .titulo-lista {
    margin-bottom: 8px;
  }

  .titulo-lista :is(h2, p) {
    margin-bottom: 0;
  }

  .modo {
    font-size: 0.875rem;
  }

  .tema-layout {
    display: grid;
    gap: 16px;
  }

  .tema-layout > * {
    min-width: 0;
  }

  .tema-cabecera {
    padding-block-end: 12px;
    margin-block-end: 12px;
    border-block-end: 1px solid var(--border);
  }

  .tema-cabecera .modo {
    margin: 0;
  }

  .temas h2 {
    color: var(--muted);
    font-size: 0.875rem;
  }

  @media (min-width: 850px) {
    .tema-layout {
      grid-template-columns: minmax(200px, 1fr) minmax(0, 2fr);
      align-items: start;
      gap: 20px;
    }

    .temas {
      grid-column: 1;
      grid-row: 1;
    }

    .tema-actual {
      grid-column: 2;
      grid-row: 1;
    }
  }
</style>
