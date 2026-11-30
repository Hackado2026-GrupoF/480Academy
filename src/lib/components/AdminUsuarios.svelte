<script>
  import { nombresDeRol as roles } from './roles.mjs';
  let { dashboard, actorId, verifiedEmail, form, purges } = $props();
  let search = $state('');
  let role = $state('');
  let batch = $state('');
  let course = $state('');
  let access = $state('');
  let checked = $state([]);
  let operation = $state('role');
  let batches = $derived([...new Set(dashboard.users.map((user) => user.batchId).filter(Boolean))]);
  let filtered = $derived(dashboard.users.filter((user) => {
    const query = search.trim().toLocaleLowerCase('es');
    return (!query || (user.name + ' ' + user.email).toLocaleLowerCase('es').includes(query)) &&
      (!role || user.role === role) && (!batch || user.batchId === batch) &&
      (!course || (course === 'none' ?
        !dashboard.readGrants.some((grant) => grant.userId === user.id && dashboard.courses.some((c) => c.id === grant.courseId && c.kind !== 'welcome')) :
        dashboard.readGrants.some((grant) => grant.userId === user.id && grant.courseId === course))) &&
      (!access || (access === 'pending' ? user.pendingDeleteAt : Boolean(user.passwordLinked || user.googleLinked) === (access === 'linked')));
  }));
  let eligible = $derived(filtered.filter((user) => (operation !== 'role' || user.id !== actorId) && !user.pendingDeleteAt));
  let selected = $derived(checked.filter((id) => (operation !== 'role' || id !== actorId) &&
    dashboard.users.some((user) => user.id === id && !user.pendingDeleteAt)));
  let allVisible = $derived(eligible.length > 0 && eligible.every(({ id }) => selected.includes(id)));
  const name = (id) => dashboard.users.find((user) => user.id === id)?.name ?? id;
  function choose(id, enabled) {
    checked = enabled ? [...new Set([...selected, id])] : selected.filter((value) => value !== id);
  }
  function chooseVisible() {
    const visible = eligible.map(({ id }) => id);
    checked = allVisible ? selected.filter((id) => !visible.includes(id)) : [...new Set([...selected, ...visible])];
  }
</script>

<section class="panel card" aria-labelledby="accounts">
  <h2 id="accounts">Usuarios</h2>
  <div class="filters">
    <label>Buscar <input type="search" bind:value={search} placeholder="Nombre o correo" /></label>
    <label>Rol <select bind:value={role}><option value="">Todos</option>
      {#each Object.entries(roles) as [key, label]}<option value={key}>{label}</option>{/each}
    </select></label>
    <label>Lote <select bind:value={batch}><option value="">Todos</option>
      {#each batches as id (id)}<option value={id}>{id.slice(0, 8)}</option>{/each}
    </select></label>
    <label>Lectura <select bind:value={course}><option value="">Todos los cursos</option><option value="none">Sin cursos</option>
      {#each dashboard.courses.filter(({ kind }) => kind !== 'welcome') as item (item.id)}<option value={item.id}>{item.title}</option>{/each}
    </select></label>
    <label>Acceso <select bind:value={access}>
      <option value="">Todos</option><option value="linked">Vinculado</option><option value="unlinked">Sin inicio de sesión</option>
      <option value="pending">Baja pendiente</option>
    </select></label>
  </div>
  <form method="POST" action="?/bulk" class="card">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (La región desplazable debe poder recibir el foco para recorrer la tabla con el teclado.) -->
    <div class="table-scroll" role="region" aria-label="Tabla de usuarios" tabindex="0">
      <table>
        <thead><tr>
          <th scope="col"><input type="checkbox" aria-label="Seleccionar todos los usuarios visibles" checked={allVisible} disabled={!eligible.length} onchange={chooseVisible} /></th>
          <th scope="col">Usuario</th><th scope="col">Rol</th><th scope="col">Acceso</th><th scope="col">Lote</th>
        </tr></thead>
        <tbody>
          {#each filtered as user (user.id)}
            <tr>
              <td><input type="checkbox" checked={selected.includes(user.id)} disabled={(operation === 'role' && user.id === actorId) || Boolean(user.pendingDeleteAt)}
                aria-label={'Seleccionar ' + user.name} onchange={(event) => choose(user.id, event.currentTarget.checked)} /></td>
              <td><strong>{user.name}</strong><span>{user.email}</span></td><td>{roles[user.role]}</td>
              <td>{user.pendingDeleteAt ? 'Baja pendiente' : [user.passwordLinked && 'Correo', user.googleLinked && 'Google'].filter(Boolean).join(' · ') || 'Sin vincular'}</td>
              <td>{#if user.batchId}<a href={'/admin/lotes/' + user.batchId} aria-label={'Descargar lote ' + user.batchId}>{user.batchId.slice(0, 8)}</a>{:else}—{/if}</td>
            </tr>
          {:else}
            <tr><td colspan="5">Ningún usuario coincide con los filtros.</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
    {#each selected as id (id)}<input type="hidden" name="userIds" value={id} />{/each}
    <div class="filters">
      <p role="status">{selected.length} seleccionados</p>
      {#if selected.length}<button type="button" class="secondary-button" onclick={() => { checked = []; }}>Limpiar selección</button>{/if}
      {#if form?.batchId}
        <button type="button" class="secondary-button" onclick={() => {
          batch = form.batchId; checked = dashboard.users.filter((user) => user.batchId === form.batchId).map(({ id }) => id);
        }}>Seleccionar último lote</button>
      {/if}
    </div>
    <div class="filters">
      <label>Acción <select name="operation" bind:value={operation}>
        <option value="role">Cambiar rol</option><option value="reading">Permiso de lectura</option>
        <option value="teaching">Asignación docente</option>
      </select></label>
      {#if operation === 'role'}
        <label>Nuevo rol <select name="role">{#each Object.entries(roles) as [key, label]}<option value={key}>{label}</option>{/each}</select></label>
      {:else}
        <label>Curso <select name="courseId" required>
          {#each dashboard.courses.filter(({ kind }) => operation === 'teaching' || kind !== 'welcome') as item (item.id)}
            <option value={item.id}>{item.title}</option>
          {/each}
        </select></label>
        <label>Cambio <select name="enable"><option value="yes">Conceder</option><option value="no">Retirar</option></select></label>
      {/if}
      <button class="primary-button" disabled={!selected.length}>Aplicar a la selección</button>
      <button class="secondary-button danger" formaction="?/previewPurge" formnovalidate disabled={!selected.length || selected.includes(actorId)}>Revisar baja</button>
    </div>
  </form>
  {#if form?.issues?.length}
    <ul>{#each form.issues as issue (issue.id)}<li>{name(issue.id)} · {issue.message}</li>{/each}</ul>
  {/if}
  {#if form?.purgePreview}
    <div class="warning card">
      <h3>Borrar {form.purgePreview.targets.length} cuentas</h3>
      <p>Se eliminarán los perfiles, sus accesos y su historial del piloto.</p>
      <ul>
        {#each form.purgePreview.targets as target (target.id)}<li>{target.name} · {target.email}</li>{/each}
      </ul>
      <p>{form.purgePreview.counts.attempts} intentos · {form.purgePreview.counts.certificates} certificados · {form.purgePreview.counts.forum} aportaciones · {form.purgePreview.counts.events} eventos</p>
      <form method="POST" action="?/purge" class="filters">
        {#each form.purgePreview.targets as target (target.id)}<input type="hidden" name="userIds" value={target.id} />{/each}
        <label class="check"><input type="checkbox" name="backup" value="yes" disabled={!verifiedEmail} /> Enviar enlace de copia a mi correo verificado</label>
        {#if !verifiedEmail}<p>Verifica tu correo para pedir la copia.</p>{/if}
        <label>Escribe BORRAR <input name="confirmation" required autocomplete="off" /></label>
        <button class="primary-button">Borrar cuentas</button>
      </form>
    </div>
  {/if}
</section>

<section class="panel card">
  <h2>Alumnos ficticios y copias</h2>
  <form method="POST" action="?/batch" class="filters">
    <label>Alumnos del lote <input name="count" type="number" min="1" max="100" value="72" required /></label>
    <button class="secondary-button">Generar lote</button>
    {#if form?.batchId}<a href={'/admin/lotes/' + form.batchId}>Descargar CSV</a>{/if}
  </form>
  {#if purges.length}
    <ul class="purges">{#each purges as job (job.id)}
      <li>{job.count} {job.count === 1 ? 'cuenta' : 'cuentas'} · {job.state === 'complete' ? 'Baja completada' : 'Baja pendiente'}
        {#if job.downloadable}<a href={'/admin/copias/' + job.id}>Descargar copia</a>{/if}
        {#if job.state !== 'complete'}<form method="POST" action="?/retryPurge">
          <input type="hidden" name="jobId" value={job.id} /><button class="secondary-button">Reintentar</button>
        </form>{/if}
      </li>
    {/each}</ul>
  {/if}
  <form method="POST" action="?/restore" enctype="multipart/form-data" class="filters">
    <label>Archivo cifrado de una baja <input type="file" name="archive" accept=".json,application/json" required /></label>
    <button class="secondary-button" name="mode" value="preview">Comprobar copia</button>
    {#if form?.restoreReady}<button class="primary-button" name="mode" value="apply">Restaurar archivo seleccionado</button>{/if}
  </form>
  {#if form?.restoreReady}<p>Vuelve a adjuntar la copia comprobada para restaurarla.</p>{/if}
</section>

<style>
  .card { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; min-width: 0; }
  h2, h3, p, ul { margin: 0; }
  .filters, .purges li { display: flex; flex-wrap: wrap; align-items: end; gap: 8px 12px; }
  label { display: grid; gap: 4px; min-width: 0; max-width: 100%; }
  .check { display: flex; align-items: center; min-height: 44px; }
  :is(input, select):not([type='checkbox']) {
    min-height: 44px;
    padding: 6px 8px;
    min-width: 0;
    max-width: 100%;
    border: 1px solid var(--control-border);
    border-radius: 8px;
    background: var(--surface);
    color: var(--text);
  }
  input[type='checkbox'] { width: 18px; height: 18px; accent-color: var(--primary); }
  .table-scroll { overflow: auto; max-height: 32rem; border: 1px solid var(--border); border-radius: 8px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: start; padding: 8px 12px; border-bottom: 1px solid var(--border); }
  th { position: sticky; top: 0; background: var(--surface-container); }
  tbody tr:focus-within { background: var(--surface-container); }
  td span { display: block; color: var(--muted); }
  td:first-child, th:first-child { width: 36px; }
  .purges { display: grid; gap: 8px; list-style: none; padding: 0; }
  .warning {
    padding: 12px;
    border-inline-start: 3px solid var(--warning, #904d00);
    border-radius: 8px;
    background: var(--warning-soft, #ffede3);
    color: var(--warning-ink, #2f1500);
  }
  .danger { color: var(--error); }
</style>
