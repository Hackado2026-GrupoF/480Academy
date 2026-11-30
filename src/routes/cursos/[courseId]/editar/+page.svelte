<script>
  let { data, form } = $props();
  let editor = $derived('/cursos/' + encodeURIComponent(data.course.id) + '/editar');
  let videoTargets = $derived(data.course.kind === 'flat'
    ? data.lists.filter(({ id }) => id === '')
    : data.lists.filter(({ id }) => id !== ''));

  let src = $state('');
  let width = $state('');
  let height = $state('');
  let durationSeconds = $state('');
  let probe = $state('idle');
  let probeSrc = $state('');

  function readMetadata() {
    probeSrc = '';
    if (!src.trim()) return;
    probe = 'loading';
    probeSrc = src.trim();
  }

  function metadataLoaded(event) {
    const media = event.currentTarget;
    width = String(media.videoWidth || '');
    height = String(media.videoHeight || '');
    durationSeconds = Number.isFinite(media.duration) ? String(Math.round(media.duration * 100) / 100) : '';
    probe = width && height && durationSeconds ? 'ready' : 'failed';
    probeSrc = '';
  }

  function metadataFailed() {
    probe = 'failed';
    probeSrc = '';
  }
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

      {#if data.course.kind !== 'welcome'}
        <section class="panel add-video" aria-labelledby="add-video-heading">
          <h3 id="add-video-heading">Añadir vídeo</h3>
          {#if videoTargets.length}
            <form class="fields" method="POST" action="?/video">
              {#if data.course.kind === 'flat'}
                <input type="hidden" name="listId" value="" />
              {:else}
                <label>Tema
                  <select name="listId" required>
                    {#each videoTargets as target (target.id)}<option value={target.id}>{target.title}</option>{/each}
                  </select>
                </label>
              {/if}
              <label>Título <input name="title" required maxlength="120" /></label>
              <label>URL del archivo de vídeo
                <input name="src" type="url" required maxlength="2000" bind:value={src} placeholder="https://upload.wikimedia.org/…" />
              </label>
              <p class="hint">Orígenes autorizados: {data.videoOrigins.join(', ')}.</p>
              <label>Formato
                <select name="mime" required>
                  {#each data.videoMimes as mime (mime)}<option value={mime}>{mime}</option>{/each}
                </select>
              </label>
              <div class="metadata">
                <button type="button" class="secondary-button" onclick={readMetadata} disabled={!src.trim() || probe === 'loading'}>
                  Leer datos del vídeo
                </button>
                <p role="status" class="hint">
                  {#if probe === 'loading'}Leyendo los datos del vídeo…
                  {:else if probe === 'ready'}Datos leídos del archivo. Revísalos antes de guardar.
                  {:else if probe === 'failed'}No se han podido leer los datos. Introdúcelos a mano.{/if}
                </p>
              </div>
              {#if probeSrc}
                <video class="probe" preload="metadata" muted src={probeSrc} onloadedmetadata={metadataLoaded} onerror={metadataFailed}></video>
              {/if}
              <div class="dimensions">
                <label>Ancho (px) <input name="width" type="number" min="1" max="8192" step="1" required bind:value={width} /></label>
                <label>Alto (px) <input name="height" type="number" min="1" max="8192" step="1" required bind:value={height} /></label>
                <label>Duración (s) <input name="durationSeconds" type="number" min="0.01" max="86400" step="0.01" required bind:value={durationSeconds} /></label>
              </div>
              <label>Página de origen <input name="sourceUrl" type="url" required maxlength="2000" /></label>
              <label>Autoría <input name="creator" required maxlength="200" /></label>
              <label>Licencia <input name="license" required maxlength="120" placeholder="CC BY-SA 4.0" /></label>
              <label>URL de la licencia <input name="licenseUrl" type="url" required maxlength="2000" /></label>
              <button class="primary-button">Añadir vídeo</button>
            </form>
          {:else}
            <p class="muted">Este curso necesita al menos un tema antes de añadir vídeos.</p>
          {/if}
        </section>
      {/if}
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
  .muted, .hint { color: var(--muted); }
  .add-video { display: grid; gap: 12px; }
  .metadata { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  .dimensions { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); }
  .probe { display: none; }
  .feedback { padding: 12px; border-radius: 8px; background: var(--success-soft); color: var(--success-ink); }
  .problem { background: var(--error-soft); color: var(--error-ink); }
  @media (min-width: 900px) {
    .workspace { grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); }
  }
</style>
