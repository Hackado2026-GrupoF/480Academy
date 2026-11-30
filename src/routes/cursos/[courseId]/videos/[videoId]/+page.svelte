<script>
  import Leccion from '$lib/components/Leccion.svelte';

  let { data } = $props();
</script>

<svelte:head><title>{data.video.title} · 480Academy</title></svelte:head>

<main class="page-shell leccion">
  {#key data.video.id}
    <Leccion
      course={data.course}
      video={data.video}
      progress={data.progress}
      questions={data.questions}
      questionsEnabled={data.questionsEnabled}
    />
  {/key}
  <nav aria-label="Navegación de la lección">
    <a href={'/cursos/' + encodeURIComponent(data.course.id)}>{data.course.title}</a>
    {#if data.video.topicId}
      <a href={'/cursos/' + encodeURIComponent(data.course.id) + '/temas/' + encodeURIComponent(data.video.topicId)}>Volver al tema</a>
    {/if}
    <a href={'/cursos/' + encodeURIComponent(data.course.id) + '/foro'}>Foro del curso</a>
    {#if data.course.mayEdit}
      <a href={'/cursos/' + encodeURIComponent(data.course.id) + '/editar/preguntas'}>Editar banco de preguntas</a>
    {/if}
  </nav>
</main>

<style>
  .leccion { max-width: 1280px; padding-block-start: 16px; }
  nav { display: flex; gap: 4px 20px; flex-wrap: wrap; margin-top: 16px; }
  nav a { display: inline-flex; align-items: center; min-height: 44px; }
</style>
