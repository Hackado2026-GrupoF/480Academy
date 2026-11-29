<script>
  let { data } = $props();

  const formato = new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
    timeZone: 'Europe/Madrid',
  });

  function fecha(valor) {
    if (valor == null) return null;
    const instante = new Date(valor);
    return Number.isFinite(instante.getTime()) ? formato.format(instante) : null;
  }

  let titulo = $derived(data.course.kind === 'welcome' ? 'Foro general' : 'Foro del curso');
</script>

<svelte:head>
  <title>{titulo} · 480Academy</title>
</svelte:head>

<main class="page-shell">
  <header>
    <h1>{titulo}</h1>
    <a class="curso" href={'/cursos/' + encodeURIComponent(data.course.id)}>{data.course.title}</a>
  </header>

  {#if data.posts.length}
    <ul role="list">
      {#each data.posts as post (post.id)}
        {@const fechaPost = fecha(post.createdAt)}
        <li>
          <article class="panel">
            {#if post.author || fechaPost}
              <p class="meta">
                {#if post.author}<span>{post.author}</span>{/if}
                {#if fechaPost}
                  <time datetime={post.createdAt}>{fechaPost}</time>
                {/if}
              </p>
            {/if}
            <h2>{post.title}</h2>
            <p class="mensaje">{post.body}</p>
          </article>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="panel">Aún no hay publicaciones en el foro.</p>
  {/if}
</main>

<style>
  .page-shell {
    max-width: 58rem;
  }

  header {
    margin-bottom: 16px;
  }

  h1 {
    margin-bottom: 2px;
  }

  .curso {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }

  ul {
    display: grid;
    gap: 12px;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .meta {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px 8px;
    margin-bottom: 8px;
    color: var(--muted);
    font-size: 0.875rem;
  }

  h2 {
    margin-bottom: 5px;
  }

  .mensaje {
    margin-bottom: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
