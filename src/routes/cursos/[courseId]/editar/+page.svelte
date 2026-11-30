<script>
  let { data, form } = $props();
  let editor = $derived('/cursos/' + encodeURIComponent(data.course.id) + '/editar');
</script>

<svelte:head><title>Editar {data.course.title} · 480Academy</title></svelte:head>

<main class="page-shell editor">
  <a href={'/cursos/' + encodeURIComponent(data.course.id)}>Volver al curso</a>
  <h1>Editar {data.course.title}</h1>
  {#if form?.error}<p class="feedback problem" role="alert">{form.error}</p>{/if}
  {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}

  <nav class="tools" aria-label="Herramientas docentes">
    <a class="secondary-button" href={editor + '/evaluaciones'}>Editar evaluaciones</a>
    <a class="secondary-button" href={editor + '/preguntas'}>Bancos de preguntas</a>
    <a class="secondary-button" href={editor + '/progreso'}>Progreso de alumnos</a>
    <a class="secondary-button" href={editor + '/integraciones'}>Integraciones y avisos</a>
  </nav>

  <section class="panel">
    <h2>Datos del curso</h2>
    <form class="fields" method="POST" action="?/metadata">
      <label>Título <input name="title" value={data.course.title} required maxlength="120" /></label>
      <label>Descripción <textarea name="summary" maxlength="300" rows="2" value={data.course.summary}></textarea></label>
      <label>Texto <textarea name="body" maxlength="8000" rows="4" value={data.course.body}></textarea></label>
      <button class="primary-button">Guardar contenido</button>
    </form>
    {#if !data.course.publishedAt}
      <form class="publish" method="POST" action="?/publish"><button class="secondary-button">Publicar curso</button></form>
    {:else}
      <p class="published">Publicado</p>
    {/if}
  </section>

  {#each data.lists as list (list.id)}
    <section class="panel">
      <div class="list-heading">
        <h2>{list.title}</h2>
        <form method="POST" action="?/mode" class="mode">
          <input type="hidden" name="listId" value={list.id} />
          <label>Modo de la lista
            <select name="mode" value={list.mode}>
              <option value="fixed">Fijo</option>
              <option value="adaptive">Adaptativo</option>
            </select>
          </label>
          <button class="secondary-button">Guardar modo</button>
        </form>
      </div>
      {#if list.items.length}
        <ol>
          {#each list.items as unit, index (unit.id)}
            <li>
              <div class="unit">
                <span>{unit.title}</span>
                <form method="POST" action="?/move">
                  <input type="hidden" name="listId" value={list.id} />
                  <input type="hidden" name="unitId" value={unit.id} />
                  <button class="secondary-button" name="direction" value="up" disabled={index === 0} aria-label={'Subir ' + unit.title}>Subir</button>
                  <button class="secondary-button" name="direction" value="down" disabled={index === list.items.length - 1} aria-label={'Bajar ' + unit.title}>Bajar</button>
                </form>
              </div>
            </li>
          {/each}
        </ol>
      {:else}
        <p>La lista todavía no tiene unidades.</p>
      {/if}
    </section>
  {/each}
</main>

<style>
  .editor { max-width: 960px; }
  h1 { margin: 8px 0 24px; }
  h2 { margin: 0 0 12px; }
  .panel { padding: 20px; }
  .panel + .panel { margin-top: 16px; }
  .tools { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
  .fields, label { display: grid; gap: 8px; }
  .fields { gap: 12px; }
  label { font-weight: 650; }
  input, textarea, select {
    width: 100%; min-width: 0; min-height: 44px; box-sizing: border-box;
    border: 1px solid var(--border, #d4d4d4); border-radius: 8px;
    background: var(--surface, white); color: inherit; padding: 8px 10px; font: inherit;
  }
  button { justify-self: start; min-height: 44px; }
  .publish, .published { margin-top: 16px; }
  .list-heading, .unit, .mode { display: flex; flex-wrap: wrap; gap: 12px; align-items: baseline; justify-content: space-between; }
  .mode { align-items: end; }
  .unit { align-items: center; padding: 8px 0; }
  ol { padding-inline-start: 24px; }
  li + li { border-top: 1px solid var(--border, #d4d4d4); }
  .unit form { display: flex; gap: 6px; }
  .feedback { padding: 12px; border-left: 3px solid var(--success, #28734d); }
  .problem { border-color: var(--error, #bc1227); }
</style>
