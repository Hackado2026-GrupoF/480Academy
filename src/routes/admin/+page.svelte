<script>
  let { data, form } = $props();
  import { nombresDeRol as roles } from '$lib/components/roles.mjs';
  let cuentasEditables = $derived(data.dashboard.users.filter(({ id }) => id !== data.user.id));
  const userName = (id) => data.dashboard.users.find((user) => user.id === id)?.name ?? id;
  const courseName = (id) => data.dashboard.courses.find((course) => course.id === id)?.title ?? id;
</script>

<svelte:head><title>Administración · 480Academy</title></svelte:head>

<main class="page-shell admin">
  <a class="back" href="/mis-cursos">Volver a Mis cursos</a>
  <h1>Administración</h1>
  {#if form?.error}<p class="feedback problem" role="alert">{form.error}</p>{/if}
  {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}

  <div class="admin-grid">
    <section class="panel" aria-labelledby="roles-heading">
      <h2 id="roles-heading">Roles</h2>
      {#if cuentasEditables.length}
        <form method="POST" action="?/role">
          <label>Cuenta
            <select name="userId" required>
              {#each cuentasEditables as user (user.id)}
                <option value={user.id}>{user.name} · {roles[user.role]}</option>
              {/each}
            </select>
          </label>
          <label>Nuevo rol
            <select name="role" required>
              {#each Object.entries(roles) as [value, label] (value)}
                <option {value}>{label}</option>
              {/each}
            </select>
          </label>
          <button class="primary-button">Actualizar rol</button>
        </form>
      {:else}
        <p>No hay otras cuentas para cambiar de rol.</p>
      {/if}
    </section>

    <section class="panel" aria-labelledby="create-heading">
      <h2 id="create-heading">Nuevo curso</h2>
      <form method="POST" action="?/create">
        <label>Título <input name="title" required maxlength="120" /></label>
        <label>Identificador <input name="courseId" required maxlength="60" pattern="[a-z0-9][a-z0-9-]*" /></label>
        <label>Descripción <textarea name="summary" maxlength="300" rows="2"></textarea></label>
        <label>Formato
          <select name="kind"><option value="flat">Curso plano</option><option value="thematic">Curso con temas</option></select>
        </label>
        <button class="primary-button">Crear borrador</button>
      </form>
    </section>

    <section class="panel" aria-labelledby="reading-heading">
      <h2 id="reading-heading">Permiso de lectura</h2>
      <form method="POST" action="?/reading">
        <label>Cuenta
          <select name="userId" required>
            {#each data.dashboard.users as user (user.id)}<option value={user.id}>{user.name}</option>{/each}
          </select>
        </label>
        <label>Curso
          <select name="courseId" required>
            {#each data.dashboard.courses.filter(({kind}) => kind !== 'welcome') as course (course.id)}
              <option value={course.id}>{course.title}</option>
            {/each}
          </select>
        </label>
        <label>Acción
          <select name="enable"><option value="yes">Conceder lectura</option><option value="no">Revocar lectura</option></select>
        </label>
        <button class="primary-button">Guardar lectura</button>
      </form>
      <h3>Concesiones vigentes</h3>
      {#if data.dashboard.readGrants.length}
        <ul>
          {#each data.dashboard.readGrants as grant (grant.userId + '/' + grant.courseId)}
            <li>{userName(grant.userId)} · {courseName(grant.courseId)}</li>
          {/each}
        </ul>
      {:else}
        <p>Sin concesiones adicionales.</p>
      {/if}
    </section>

    <section class="panel" aria-labelledby="teaching-heading">
      <h2 id="teaching-heading">Asignación docente</h2>
      <form method="POST" action="?/teaching">
        <label>Cuenta
          <select name="userId" required>
            {#each data.dashboard.users.filter(({role}) => role !== 'student') as user (user.id)}
              <option value={user.id}>{user.name}</option>
            {/each}
          </select>
        </label>
        <label>Curso
          <select name="courseId" required>
            {#each data.dashboard.courses as course (course.id)}<option value={course.id}>{course.title}</option>{/each}
          </select>
        </label>
        <label>Acción
          <select name="enable"><option value="yes">Asignar docencia</option><option value="no">Retirar asignación</option></select>
        </label>
        <button class="primary-button">Guardar asignación</button>
      </form>
      <h3>Asignaciones vigentes</h3>
      {#if data.dashboard.teachingAssignments.length}
        <ul>
          {#each data.dashboard.teachingAssignments as assignment (assignment.userId + '/' + assignment.courseId)}
            <li>{userName(assignment.userId)} · {courseName(assignment.courseId)}</li>
          {/each}
        </ul>
      {:else}
        <p>Sin docentes asignados.</p>
      {/if}
    </section>
  </div>
</main>

<style>
  .admin { max-width: 1200px; }
  .back { display: inline-block; margin-bottom: 8px; }
  h1 { margin: 0 0 24px; }
  h2, h3 { margin: 0 0 12px; }
  h3 { margin-top: 20px; font-size: 1rem; }
  .admin-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr)); gap: 16px; align-items: start; }
  .panel { padding: 20px; min-width: 0; }
  form, label { display: grid; gap: 8px; }
  form { gap: 12px; }
  label { font-weight: 650; }
  input, textarea, select {
    width: 100%; min-width: 0; min-height: 44px; box-sizing: border-box;
    border: 1px solid var(--border, #d4d4d4); border-radius: 8px;
    background: var(--surface, white); color: inherit; padding: 8px 10px; font: inherit;
  }
  button { justify-self: start; min-height: 44px; }
  ul { margin: 0; padding-inline-start: 20px; }
  li + li { margin-top: 6px; }
  .feedback { padding: 12px; border-left: 3px solid var(--success, #28734d); }
  .problem { border-color: var(--error, #bc1227); }
</style>
