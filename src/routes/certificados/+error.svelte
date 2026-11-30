<script>
  import { page } from '$app/state';

  let title = $derived(page.status === 404 ? 'Certificado no verificado' : 'Verificación no disponible');
</script>

<svelte:head>
  <title>{title} · 480Academy</title>
  <meta name="robots" content="noindex,nofollow" />
</svelte:head>

<main class="page-shell">
  <section class="panel">
    <h1>{title}</h1>
    <p>{page.status === 404 ? 'Comprueba el enlace que has recibido.' : 'Puedes volver a intentarlo en unos minutos.'}</p>
  </section>
</main>

<style>
  .page-shell { max-width: 43rem; }
  p { margin-bottom: 0; }
</style>
