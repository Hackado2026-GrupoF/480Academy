<script>
  let { data, form } = $props();
  let editor = $derived('/cursos/' + encodeURIComponent(data.course.id) + '/editar');
</script>

<svelte:head><title>Editar {data.course.title} · 480Academy</title></svelte:head>

<main class="page-shell editor">
  <header>
    <a href={'/cursos/' + encodeURIComponent(data.course.id)}>Volver al curso</a>
    <div class="course-heading">
      <h1>Editar {data.course.title}</h1>
      <span class="publication" class:published={data.course.publishedAt}>
        {data.course.publishedAt ? 'Publicado' : 'Borrador'}
      </span>
    </div>
  </header>
  {#if form?.error}<p class="feedback problem" role="alert">{form.error}</p>{/if}
  {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}

  <nav class="tools" aria-label="Herramientas docentes">
    <a class="secondary-button" href={editor + '/evaluaciones'}>Editar evaluaciones</a>
    <a class="secondary-button" href={editor + '/preguntas'}>Bancos de preguntas</a>
    <a class="secondary-button" href={editor + '/progreso'}>Progreso de alumnos</a>
    <a class="secondary-button" href={editor + '/integraciones'}>Integraciones y avisos</a>
  </nav>

  <div class="workspace">
    <section class="structure" aria-labelledby="canonical-heading">
      <h2 id="canonical-heading">Orden canónico</h2>
      {#each data.lists as list (list.id)}
        <section class="panel list">
          <h3>{list.title}</h3>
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
            <p class="muted">La lista todavía no tiene unidades.</p>
          {/if}
        </section>
      {:else}
        <p class="panel muted">El curso todavía no tiene listas.</p>
      {/each}
    </section>

    <section class="panel details" aria-labelledby="course-details">
      <h2 id="course-details">Datos del curso</h2>
      <form class="fields" method="POST" action="?/metadata">
        <label>Título <input name="title" value={data.course.title} required maxlength="120" /></label>
        <label>Descripción <textarea name="summary" maxlength="300" rows="2" value={data.course.summary}></textarea></label>
        <label>Texto <textarea name="body" maxlength="8000" rows="4" value={data.course.body}></textarea></label>
        <button class="primary-button">Guardar contenido</button>
      </form>
      {#if !data.course.publishedAt}
        <form class="publish" method="POST" action="?/publish"><button class="secondary-button">Publicar curso</button></form>
      {/if}
    </section>
  </div>
</main>

<style>
  .editor { max-width: 1200px; display: grid; gap: 20px; }
  h1, h2, h3, p { margin: 0; overflow-wrap: anywhere; }
  .course-heading { display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; gap: 8px 16px; margin-top: 8px; }
  .publication { padding: 4px 12px; border-radius: 999px; color: var(--warning-ink); background: var(--warning-soft); font-weight: 650; }
  .published { color: var(--success-ink); background: var(--success-soft); }
  .tools { display: flex; flex-wrap: wrap; gap: 8px; }
  .workspace, .structure, .list { display: grid; gap: 12px; min-width: 0; }
  .workspace { align-items: start; gap: 20px; }
  .panel { padding: clamp(12px, 3vw, 20px); }
  .details h2 { margin-bottom: 12px; }
  .fields, label { display: grid; gap: 8px; }
  .fields { gap: 12px; }
  label { font-weight: 650; }
  input:not([type='hidden']), textarea, select {
    width: 100%; min-width: 0; min-height: 44px; box-sizing: border-box;
    border: 1px solid var(--control-border); border-radius: 8px;
    background: var(--surface); color: var(--text); padding: 8px 10px; font: inherit;
  }
  button { justify-self: start; }
  .publish { margin-top: 16px; }
  .mode, .unit, .unit form { display: flex; flex-wrap: wrap; gap: 8px; }
  .mode { align-items: end; padding: 12px; border-radius: 8px; background: var(--surface-container); }
  .unit { align-items: center; justify-content: space-between; }
  .unit span { overflow-wrap: anywhere; }
  ol { margin: 0; padding-inline-start: 22px; }
  ol li { padding: 8px; }
  li + li { border-top: 1px solid var(--border); }
  li::marker { color: var(--muted); font-variant-numeric: tabular-nums; }
  button:disabled { opacity: 0.6; cursor: default; }
  .muted { color: var(--muted); }
  .feedback { padding: 12px; border-radius: 8px; background: var(--success-soft); color: var(--success-ink); }
  .problem { background: var(--error-soft); color: var(--error-ink); }
  @media (min-width: 900px) {
    .workspace { grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); }
  }
</style>
