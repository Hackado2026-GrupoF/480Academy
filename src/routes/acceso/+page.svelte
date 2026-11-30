<script>
  import Acceso from '$lib/components/Acceso.svelte';
  let { data, form } = $props();
</script>

<Acceso {form} localDemo={data.localDemo} localAccounts={data.localAccounts} googleEnabled={data.googleEnabled} />
