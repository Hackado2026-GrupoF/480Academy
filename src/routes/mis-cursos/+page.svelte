<script>
  import Catalogo from '$lib/components/Catalogo.svelte';
  let { data } = $props();
</script>

<svelte:head>
  <title>Mis cursos · 480Academy</title>
</svelte:head>

<main class="page-shell">
  <h1>Mis cursos</h1>
  <Catalogo catalog={data.catalog} />
</main>

<style>
  h1 {
    margin-bottom: 16px;
  }
</style>
