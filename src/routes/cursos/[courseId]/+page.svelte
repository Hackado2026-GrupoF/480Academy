<script>
  import DetalleCurso from '$lib/components/DetalleCurso.svelte';
  let { data, form } = $props();
</script>

<DetalleCurso course={data.course} learning={data.learning} {form} />
