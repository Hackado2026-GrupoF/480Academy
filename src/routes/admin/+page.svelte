<script>
  import AdminMetricas from '$lib/components/AdminMetricas.svelte';
  import AdminUsuarios from '$lib/components/AdminUsuarios.svelte';
  let { data, form } = $props();
  let courseId = $state('');
  let purpose = $state('forum');
  let assigned = $derived(data.models.find((model) => model.courseId === courseId && model.purpose === purpose));
  const purposeLabels = { forum: 'Foro', patterns: 'Patrones e informes', questions: 'Banco de preguntas' };
  const courseName = (id) => data.dashboard.courses.find((course) => course.id === id)?.title ?? id;
  const userName = (id) => data.dashboard.users.find((user) => user.id === id)?.name ?? id;
  const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'Europe/Madrid' });
</script>

<svelte:head><title>Administración · 480Academy</title></svelte:head>

<main class="page-shell admin">
  <header><a href="/mis-cursos">Volver a Mis cursos</a><h1>Administración</h1></header>
  <nav class="links" aria-label="Secciones de administración">
    <a href="#usuarios">Usuarios</a>
    <a href="#metricas">Métricas</a>
    <a class="secondary-button" href="#generar-metricas">Generar métricas sintéticas</a>
    <a href="#modelos">Modelos de IA</a>
    <a href="#cursos">Cursos</a>
  </nav>
  {#if form?.error}<p class="feedback problem" role="alert">{form.error}</p>{/if}
  {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}

  <div class="sections" id="usuarios">
    <AdminUsuarios dashboard={data.dashboard} actorId={data.user.id} verifiedEmail={data.verifiedEmail} {form} purges={data.purges} />
  </div>

  <div class="sections" id="metricas">
    <AdminMetricas metrics={data.metrics} courses={data.dashboard.courses} selectedCourse={data.courseId}
      environment={data.metricsEnvironment} preview={form?.metricsPreview} message={form?.metricsMessage} error={form?.metricsError} />
  </div>

  <section class="panel section" id="modelos">
    <h2>Modelos de IA</h2>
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

  <section class="panel section" id="cursos">
    <h2>Nuevo curso</h2>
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
</main>

<style>
  .admin, .sections, .section { display: grid; gap: 16px; }
  .admin { max-width: 1150px; }
  h1, h2, p { margin: 0; }
  .links, .controls, .memberships { display: flex; flex-wrap: wrap; gap: 10px 20px; }
  .links { align-items: center; padding-block: 4px; }
  .controls { align-items: end; }
  .controls label { display: grid; gap: 4px; }
  .controls :is(input, select) { min-height: 44px; max-width: 100%; padding: 6px 8px; }
  .compact { margin: 6px 0; padding-inline-start: 20px; }
  .compact li + li { margin-top: 5px; }
  .memberships dt { font-weight: 650; }
  .memberships dd { margin: 0; }
  .feedback { padding: 12px; border-inline-start: 3px solid var(--success, #28734d); }
  .problem { border-color: var(--error, #bc1227); }
</style>
