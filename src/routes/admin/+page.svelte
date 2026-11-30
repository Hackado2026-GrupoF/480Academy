<script>
  import { page } from '$app/state';
  import AdminMetricas from '$lib/components/AdminMetricas.svelte';
  import AdminUsuarios from '$lib/components/AdminUsuarios.svelte';

  const sections = [
    { id: 'usuarios', label: 'Usuarios' },
    { id: 'metricas', label: 'Métricas' },
    { id: 'generar-metricas', label: 'Generar métricas sintéticas' },
    { id: 'modelos', label: 'Modelos de IA' },
    { id: 'cursos', label: 'Cursos' },
  ];
  let { data, form } = $props();
  let current = $derived(sections.find(({ id }) => page.url.hash === '#' + id)?.id ??
    (form?.metricsPreview || form?.metricsMessage || form?.metricsError ? 'generar-metricas' : 'usuarios'));
  let courseId = $state('');
  let purpose = $state('forum');
  let assigned = $derived(data.models.find((model) => model.courseId === courseId && model.purpose === purpose));
  const purposeLabels = { forum: 'Foro', patterns: 'Patrones e informes', questions: 'Banco de preguntas' };
  const courseName = (id) => data.dashboard.courses.find((course) => course.id === id)?.title ?? id;
  const userName = (id) => data.dashboard.users.find((user) => user.id === id)?.name ?? id;
  const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'Europe/Madrid' });
</script>

<svelte:head><title>Administración · 480Academy</title></svelte:head>

<main class="admin">
  <div class="sidebar">
    <nav class="sections-nav" aria-label="Secciones de administración">
      <ul>
        {#each sections as { id, label } (id)}
          <li><a aria-current={current === id ? 'location' : undefined}
            class:metrics-shortcut={id === 'generar-metricas'} href={'#' + id}>{label}</a></li>
        {/each}
      </ul>
      <a class="back" href="/mis-cursos">Volver a Mis cursos</a>
    </nav>
  </div>
  <div class="admin-content">
    <header><h1>Administración</h1></header>
    {#if form?.error}<p class="feedback problem" role="alert">{form.error}</p>{/if}
    {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}

    <div class="sections" id="usuarios" tabindex="-1">
      <AdminUsuarios dashboard={data.dashboard} actorId={data.user.id} verifiedEmail={data.verifiedEmail} {form} purges={data.purges} />
    </div>

    <div class="sections" id="metricas" tabindex="-1">
      <AdminMetricas metrics={data.metrics} courses={data.dashboard.courses} selectedCourse={data.courseId}
        environment={data.metricsEnvironment} preview={form?.metricsPreview} message={form?.metricsMessage} error={form?.metricsError} />
    </div>

    <section class="panel section" id="modelos" aria-labelledby="modelos-titulo" tabindex="-1">
      <h2 id="modelos-titulo">Modelos de IA</h2>
      {#if !data.providers.some(({ ready }) => ready)}<p>La integración necesita un proveedor autorizado y su referencia privada en este entorno.</p>{/if}
      <form method="POST" action="?/setModel" class="controls">
        <label>Curso <select name="courseId" bind:value={courseId} required>
          <option value="" disabled>Elige un curso</option>
          {#each data.dashboard.courses as course (course.id)}<option value={course.id}>{course.title}</option>{/each}
        </select></label>
        <label>Función <select name="purpose" bind:value={purpose}>
          {#each Object.entries(purposeLabels) as [key, label]}<option value={key}>{label}</option>{/each}
        </select></label>
        {#key courseId + purpose}
          <label>Modelo <select name="modelRef" value={assigned ? assigned.provider + '|' + assigned.model : ''}>
            <option value="">Sin modelo</option>
            {#each data.providers.filter(({ ready }) => ready) as provider (provider.id)}
              <optgroup label={provider.id}>
                {#each provider.models as model (model)}<option value={provider.id + '|' + model}>{model}</option>{/each}
              </optgroup>
            {/each}
          </select></label>
        {/key}
        <button class="primary-button">Guardar asignación</button>
        <button class="secondary-button" formaction="?/testModel" formnovalidate>Probar modelo elegido</button>
      </form>
      {#if data.models.length}
        <ul class="compact">
          {#each data.models as model (model.courseId + model.purpose)}
            <li>{courseName(model.courseId)} · {purposeLabels[model.purpose]} · {model.provider} / {model.model}</li>
          {/each}
        </ul>
      {/if}
      {#if data.patterns.length}
        <details><summary>Resultados de búsqueda de patrones</summary>
          <ul class="compact">
            {#each data.patterns as pattern}
              <li>
                <strong>{courseName(pattern.courseId)} · {date.format(new Date(pattern.createdAt))}</strong>
                <p>{pattern.result?.summary ?? { running: 'En curso', failed: 'Fallido', superseded: 'Configuración sustituida' }[pattern.state] ?? 'Completado'}</p>
              </li>
            {/each}
          </ul>
        </details>
      {/if}
    </section>

    <section class="panel section" id="cursos" aria-labelledby="cursos-titulo" tabindex="-1">
      <h2 id="cursos-titulo">Nuevo curso</h2>
      <form method="POST" action="?/create" class="controls">
        <label>Título <input name="title" required maxlength="120" /></label>
        <label>Identificador <input name="courseId" required maxlength="60" pattern="[a-z0-9][a-z0-9-]*" /></label>
        <label>Descripción <input name="summary" maxlength="300" /></label>
        <label>Formato <select name="kind"><option value="flat">Curso plano</option><option value="thematic">Curso con temas</option></select></label>
        <button class="primary-button">Crear borrador</button>
      </form>
      <details><summary>Concesiones de lectura y asignaciones docentes</summary>
        <dl class="memberships">
          <div><dt>Concesiones de lectura</dt><dd>
            <ul class="compact">{#each data.dashboard.readGrants as grant (grant.userId + '/' + grant.courseId)}
              <li>{userName(grant.userId)} · {courseName(grant.courseId)}</li>
            {:else}<li>Sin concesiones adicionales.</li>{/each}</ul>
          </dd></div>
          <div><dt>Asignaciones docentes</dt><dd>
            <ul class="compact">{#each data.dashboard.teachingAssignments as assignment (assignment.userId + '/' + assignment.courseId)}
              <li>{userName(assignment.userId)} · {courseName(assignment.courseId)}</li>
            {:else}<li>Sin docentes asignados.</li>{/each}</ul>
          </dd></div>
        </dl>
      </details>
    </section>
  </div>
</main>

<style>
  .admin, .admin-content, .sections, .section { display: grid; }
  .admin-content { gap: 24px; min-width: 0; width: 100%; max-width: 72rem; padding: 24px clamp(16px, 3vw, 40px); }
  .sections, .section { gap: 16px; min-width: 0; scroll-margin-block-start: 16px; }
  h1, h2, p { margin: 0; }
  .sidebar { background: var(--brand-black); color: #fff; }
  .sections-nav { display: grid; gap: 8px; padding: 12px 16px; }
  .sections-nav ul { display: flex; flex-wrap: wrap; gap: 4px; list-style: none; margin: 0; padding: 0; }
  .sections-nav a {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 6px 10px;
    border: 1px solid transparent;
    border-radius: 8px;
    color: #fff;
    font-weight: 650;
    text-decoration: none;
  }
  .sections-nav a:hover { background: #262626; }
  .sections-nav a:focus-visible { outline-color: #fff; }
  .sections-nav [aria-current='location'] { background: #323232; border-inline-start-color: var(--brand-red); }
  .sections-nav .metrics-shortcut { text-decoration: underline; text-underline-offset: 0.18em; }
  .sections-nav .back { width: fit-content; text-decoration: underline; text-underline-offset: 0.18em; }
  .controls, .memberships { display: flex; flex-wrap: wrap; gap: 10px 20px; }
  .controls { align-items: end; }
  .controls label { display: grid; gap: 4px; min-width: 0; max-width: 100%; }
  .controls :is(input, select) {
    min-height: 44px;
    max-width: 100%;
    padding: 6px 8px;
    border: 1px solid var(--control-border);
    border-radius: 8px;
    background: var(--surface);
    color: var(--text);
  }
  .compact { margin: 6px 0; padding-inline-start: 20px; }
  .compact li + li { margin-top: 5px; }
  .memberships dt { font-weight: 650; }
  .memberships dd { margin: 0; }
  .feedback {
    padding: 12px;
    border-inline-start: 3px solid var(--success);
    border-radius: 8px;
    background: var(--success-soft, #c5ffc8);
    color: var(--success-ink, #002109);
  }
  .problem { border-color: var(--error); background: var(--error-soft, #ffedea); color: var(--error-ink, #410002); }

  @media (min-width: 850px) {
    .admin { grid-template-columns: clamp(13rem, 18.1vw, 16.25rem) minmax(0, 1fr); min-height: calc(100svh - 56px); }
    .sidebar { border-inline-end: 1px solid #323232; }
    .sections-nav { position: sticky; inset-block-start: 0; max-height: 100dvh; overflow-y: auto; padding: 24px; }
    .sections-nav ul { display: grid; gap: 4px; }
    .sections-nav .back { width: 100%; margin-top: 12px; padding-top: 12px; border-top: 1px solid #444; border-radius: 0; }
  }
</style>
