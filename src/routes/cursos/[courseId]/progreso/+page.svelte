<script>
  import ResumenProgreso from '$lib/components/ResumenProgreso.svelte';

  let { data } = $props();
</script>

<svelte:head><title>Mi progreso · {data.course.title} · 480Academy</title></svelte:head>

<main class="page-shell progress">
  <header>
    <h1>Mi progreso</h1>
    <p>{data.course.title}</p>
  </header>
  <ResumenProgreso progress={data.progress} />
</main>

<style>
  .progress { max-width: 58rem; }
  h1 { margin-bottom: 4px; }
  header p { color: var(--muted); }
</style>
