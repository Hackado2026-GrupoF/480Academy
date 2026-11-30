<script>
  let { dashboard, actorId, pilotCoursesRemaining, form } = $props();
  let editable = $derived(new Set(dashboard.teachingAssignments
    .filter(({ userId }) => userId === actorId).map(({ courseId }) => courseId)));
  let teachers = $derived(dashboard.users.filter((user) => user.role === 'teacher' && !user.pendingDeleteAt));
  let learners = $derived(dashboard.users.filter((user) => user.role === 'student' && !user.pendingDeleteAt));
  let deletion = $derived(form?.courseDeletion);
  const courseName = (id) => dashboard.courses.find((course) => course.id === id)?.title ?? id;
  const userName = (id) => dashboard.users.find((user) => user.id === id)?.name ?? id;
</script>

<section class="panel" id="cursos" aria-labelledby="cursos-titulo" tabindex="-1">
  <h2 id="cursos-titulo">Cursos</h2>
  {#if form?.courseError}<p class="feedback problem" role="alert">{form.courseError}</p>{/if}
  {#if form?.courseMessage}<p class="feedback" role="status">{form.courseMessage}</p>{/if}

  <h3>Nuevo curso</h3>
  <form method="POST" action="?/create#cursos" class="controls">
    <label>Título <input name="title" required maxlength="120" /></label>
    <label>Identificador <input name="courseId" required maxlength="60" pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
    <label>Descripción <input name="summary" maxlength="300" /></label>
    <label>Formato <select name="kind"><option value="flat">Curso plano</option><option value="thematic">Curso con temas</option></select></label>
    <button class="primary-button">Crear borrador</button>
  </form>

  {#if pilotCoursesRemaining}
    <details>
      <summary>Cargar cursos del anexo</summary>
      <p>Publica los cursos demostrativos que faltan, con vídeos y evaluaciones. Tu cuenta quedará asignada para editarlos.</p>
      <form method="POST" action="?/importPilotCourses#cursos" class="controls">
        <label>Docente adicional <select name="teacherId">
          <option value="">Sin docente adicional</option>
          {#each teachers as user (user.id)}<option value={user.id}>{user.name}</option>{/each}
        </select></label>
        <label>Acceso de alumno <select name="learnerId">
          <option value="">Sin concesión adicional</option>
          {#each learners as user (user.id)}<option value={user.id}>{user.name}</option>{/each}
        </select></label>
        <button class="primary-button">
          {pilotCoursesRemaining === 1 ? 'Publicar el curso del anexo' : `Publicar ${pilotCoursesRemaining} cursos del anexo`}
        </button>
      </form>
    </details>
  {/if}

  <h3>Gestionar cursos</h3>
  <p>Abre el editor del curso para revisar el contenido y publicarlo.</p>
  <ul class="courses">
    {#each dashboard.courses as course (course.id)}
      <li>
        <div class="course-name">
          <strong>{course.title}</strong>
          <span class="publication" class:published={course.publishedAt}>{course.publishedAt ? 'Publicado' : 'Borrador'}</span>
        </div>
        <div class="actions">
          {#if editable.has(course.id)}
            <a class="secondary-button" href={'/cursos/' + encodeURIComponent(course.id) + '/editar'}
              aria-label={'Editar ' + course.title}>Editar</a>
          {:else}
            <form method="POST" action="?/assignEditor#cursos">
              <input type="hidden" name="courseId" value={course.id} />
              <button class="secondary-button" aria-label={'Asignarme y editar ' + course.title}>Asignarme y editar</button>
            </form>
          {/if}
          {#if course.kind !== 'welcome'}
            <form method="POST" action="?/reviewCourseDeletion#eliminar-curso">
              <input type="hidden" name="courseId" value={course.id} />
              <button class="secondary-button danger" aria-label={'Revisar eliminación de ' + course.title}>Revisar eliminación</button>
            </form>
          {/if}
        </div>
      </li>
    {/each}
  </ul>

  {#if deletion}
    <section id="eliminar-curso" class="deletion" aria-labelledby="eliminar-curso-titulo" tabindex="-1">
      <h3 id="eliminar-curso-titulo">Eliminar {deletion.title}</h3>
      <p>La eliminación es permanente. Se borrarán el contenido, los accesos, el progreso, los foros, las evaluaciones, los certificados y las métricas de este curso.</p>
      <p>Vídeos {deletion.videos} · Accesos concedidos {deletion.readers} · Intentos {deletion.attempts} · Certificados {deletion.certificates}</p>
      <form method="POST" action="?/deleteCourse#cursos" class="controls">
        <input type="hidden" name="courseId" value={deletion.id} />
        <input type="hidden" name="stamp" value={deletion.stamp} />
        <label>Escribe <strong>{deletion.id}</strong> para confirmar
          <input name="confirmation" required autocomplete="off" />
        </label>
        <button class="secondary-button danger">Eliminar curso definitivamente</button>
        <a class="secondary-button" href="/admin#cursos">Cancelar</a>
      </form>
    </section>
  {/if}

  <details><summary>Concesiones de lectura y asignaciones docentes</summary>
    <dl class="memberships">
      <div><dt>Concesiones de lectura</dt><dd>
        <ul>{#each dashboard.readGrants as grant (grant.userId + '/' + grant.courseId)}
          <li>{userName(grant.userId)} · {courseName(grant.courseId)}</li>
        {:else}<li>Sin concesiones adicionales.</li>{/each}</ul>
      </dd></div>
      <div><dt>Asignaciones docentes</dt><dd>
        <ul>{#each dashboard.teachingAssignments as assignment (assignment.userId + '/' + assignment.courseId)}
          <li>{userName(assignment.userId)} · {courseName(assignment.courseId)}</li>
        {:else}<li>Sin docentes asignados.</li>{/each}</ul>
      </dd></div>
    </dl>
  </details>
</section>

<style>
  .panel { display: grid; gap: 16px; min-width: 0; scroll-margin-block-start: 16px; }
  h2, h3, p { margin: 0; overflow-wrap: anywhere; }
  summary { cursor: pointer; font-weight: 650; }
  details p, details form { margin-top: 10px; }
  .controls, .memberships, .actions { display: flex; flex-wrap: wrap; gap: 10px 20px; }
  .controls { align-items: end; }
  .controls label { display: grid; gap: 4px; min-width: 0; max-width: 100%; }
  .controls :is(input, select) {
    min-height: 44px; max-width: 100%; padding: 6px 8px; border: 1px solid var(--control-border);
    border-radius: 8px; background: var(--surface); color: var(--text);
  }
  .courses { list-style: none; padding: 0; margin: 0; }
  .courses > li {
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
    gap: 8px 16px; padding: 10px 0; border-top: 1px solid var(--border);
  }
  .course-name { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; overflow-wrap: anywhere; }
  .publication { border-radius: 999px; padding: 2px 9px; color: var(--warning-ink); background: var(--warning-soft); }
  .published { color: var(--success-ink); background: var(--success-soft); }
  .actions { gap: 8px; }
  .danger { color: var(--error-ink); background: var(--error-soft); }
  .deletion {
    display: grid; gap: 12px; padding: 14px; border: 1px solid var(--error);
    border-radius: 8px; scroll-margin-block-start: 16px;
  }
  .memberships dt { font-weight: 650; }
  .memberships dd { margin: 0; }
  .memberships ul { margin: 6px 0; padding-inline-start: 20px; }
  .feedback { padding: 12px; border-radius: 8px; background: var(--success-soft); color: var(--success-ink); }
  .problem { background: var(--error-soft); color: var(--error-ink); }
</style>
