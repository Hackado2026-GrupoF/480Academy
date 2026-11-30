<script>
  import Acceso from '$lib/components/Acceso.svelte';
  let { data, form } = $props();
</script>

<Acceso registro {form} googleEnabled={data.googleEnabled} />
