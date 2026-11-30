<script>
  import { enhance } from '$app/forms';
  import ForoMensaje from '$lib/components/ForoMensaje.svelte';

  let { data, form } = $props();

  const discussion = { kind: 'discussion', label: 'Nueva consulta' };
  const specialPosts = [
    { kind: 'announcement', label: 'Nuevo anuncio' },
    { kind: 'poll', label: 'Nueva encuesta' },
  ];
  let titulo = $derived(data.course.kind === 'welcome' ? 'Foro general' : 'Foro del curso');
  let tipos = $derived(data.course.mayEdit ? [discussion, ...specialPosts] : [discussion]);
</script>

<svelte:head>
  <title>{titulo} · 480Academy</title>
</svelte:head>

<main class="page-shell foro">
  <header>
    <h1>{titulo}</h1>
    <a class="curso" href={'/cursos/' + encodeURIComponent(data.course.id)}>{data.course.title}</a>
  </header>

  {#if form?.error}<p class="feedback problema" role="alert">{form.error}</p>{/if}
  {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}

  <section class="panel publicacion" aria-label="Crear publicación">
    {#each tipos as tipo (tipo.kind)}
      <details>
        <summary>{tipo.label}</summary>
        <form method="POST" action="?/publicar" use:enhance>
          <input type="hidden" name="requestId" value={data.requestId} />
          <input type="hidden" name="kind" value={tipo.kind} />
          <label>Título <input name="title" required maxlength="120" /></label>
          <label>Mensaje <textarea name="body" rows="3" required maxlength="5000"></textarea></label>
          {#if tipo.kind === 'poll'}
            <label>Opciones (una por línea)
              <textarea name="options" rows="3" required maxlength="1944"></textarea>
            </label>
            <label>Plazo de respuesta en minutos (opcional)
              <input name="duration" type="number" min="1" max="525600" step="1" />
            </label>
          {/if}
          <button class="primary-button">Publicar</button>
        </form>
      </details>
    {/each}
  </section>

  {#if data.posts.length}
    <ol class="publicaciones" aria-label="Publicaciones del foro">
      {#each data.posts as post (post.id)}
        <li><ForoMensaje mensaje={post} hilo={post.id} requestId={data.requestId} docente={data.course.mayEdit} /></li>
      {/each}
    </ol>
  {:else}
    <p class="panel">Aún no hay publicaciones en el foro.</p>
  {/if}
</main>

<style>
  .foro { max-width: 58rem; }
  header { margin-bottom: 16px; }
  h1 { margin-bottom: 2px; }
  .curso { display: inline-flex; align-items: center; min-height: 44px; }
  .publicacion { margin-bottom: 16px; padding-block: 4px; }
  .publicacion details + details { border-top: 1px solid var(--border); }
  .publicaciones { display: grid; gap: 18px; padding: 0; margin: 0; list-style: none; }
  .feedback {
    padding: 10px 14px; border-inline-start: 3px solid var(--success);
    border-radius: 8px; background: var(--success-soft); color: var(--success-ink);
  }
  .problema { border-color: var(--error); background: var(--error-soft); color: var(--error-ink); }
  summary { cursor: pointer; font-weight: 650; min-height: 44px; align-content: center; }
  summary:focus-visible { outline: 3px solid var(--focus, var(--primary)); outline-offset: 2px; }
  form { display: grid; gap: 12px; padding-block: 6px 12px; }
  label { display: grid; gap: 4px; font-weight: 650; }
  input, textarea {
    width: 100%; min-width: 0; min-height: 44px;
    border: 1px solid var(--control-border); border-radius: 8px;
    background: var(--surface); color: inherit; padding: 8px 10px;
  }
  button { justify-self: start; }
</style>
