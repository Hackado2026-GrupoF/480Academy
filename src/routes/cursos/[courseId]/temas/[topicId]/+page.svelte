<script>
  import DetalleCurso from '$lib/components/DetalleCurso.svelte';
  let { data } = $props();
</script>

<DetalleCurso course={data.course} topic={data.topic} />
