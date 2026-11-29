<script>
  import { page } from '$app/state';

  const estados = {
    401: ['Inicia sesión', 'Entra en tu cuenta para abrir esta página.'],
    403: ['Acceso restringido', 'Tu cuenta no tiene permiso para abrir este contenido.'],
    404: ['Página no encontrada', 'Comprueba el enlace o vuelve a la lista de cursos.'],
  };
  let [titulo, descripcion] = $derived(estados[page.status] ?? [
    'La página no se pudo cargar', 'Puedes volver a intentarlo o regresar al inicio.',
  ]);
</script>

<svelte:head>
  <title>{titulo} · 480Academy</title>
</svelte:head>

<main class="page-shell">
  <section class="panel">
    <h1>{titulo}</h1>
    <p>{descripcion}</p>
    <div class="acciones">
      <a class="primary-button" href={page.data.user ? '/mis-cursos' : '/acceso'}>
        {page.data.user ? 'Volver a Mis cursos' : 'Ir a Iniciar sesión'}
      </a>
      {#if page.status >= 500}
        <a class="secondary-button" href={page.url.pathname} data-sveltekit-reload>Reintentar</a>
      {/if}
    </div>
  </section>
</main>

<style>
  .panel {
    max-width: 38rem;
    margin: clamp(16px, 5vh, 48px) auto;
  }

  p {
    color: var(--muted);
  }

  .acciones {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
