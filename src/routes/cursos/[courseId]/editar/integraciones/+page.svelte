<script>
  let { data, form } = $props();
  let course = $derived('/cursos/' + encodeURIComponent(data.course.id));
  const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'Europe/Madrid' });
</script>

<svelte:head><title>Integraciones · {data.course.title} · 480Academy</title></svelte:head>

<main class="page-shell page">
  <a href={course + '/editar'}>Volver a la edición</a>
  <h1>Integraciones de {data.course.title}</h1>
  {#if form?.error}<p class="feedback problem" role="alert">{form.error}</p>{/if}
  {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}
  <section class="panel">
    <h2>Intervención y moderación del foro</h2>
    {#if !data.forumAvailable}<p>Administración debe asignar un modelo de foro.</p>{/if}
    <form method="POST" action="?/forum">
      <label class="check"><input type="checkbox" name="enabled" value="yes" checked={data.forum.enabled && data.forumAvailable} disabled={!data.forumAvailable} /> Activar IA del foro</label>
      <label>Espera mínima en minutos <input type="number" name="minutes" min="15" max="10080" value={data.forum.minutes} required /></label>
      <button class="secondary-button">Guardar foro</button>
    </form>
  </section>
  <section class="panel">
    <h2>Mis informes de seguimiento</h2>
    {#if !data.reportsAvailable}<p>Administración debe asignar un modelo de patrones.</p>{/if}
    <form method="POST" action="?/reports">
      <label class="check"><input type="checkbox" name="enabled" value="yes" checked={data.reports.enabled && data.reportsAvailable} disabled={!data.reportsAvailable} /> Recibir informes en la plataforma</label>
      <label>Periodicidad <select name="weeks" value={data.reports.weeks}>
        <option value={1}>Cada semana</option><option value={2}>Cada dos semanas</option><option value={4}>Cada cuatro semanas</option>
      </select></label>
      <button class="secondary-button">Guardar periodicidad</button>
    </form>
    {#if data.notices.length}
      <ul>{#each data.notices as notice}<li><a href={course + '/editar/progreso?corte=' + encodeURIComponent(new Date(notice.cutoff).toISOString())}>Informe disponible · {date.format(new Date(notice.createdAt))}</a></li>{/each}</ul>
    {/if}
  </section>
  {#if data.alerts.length}
    <section class="panel">
      <h2>Alertas privadas del foro</h2>
      <ul>{#each data.alerts as item (item.key)}
        <li><a href={course + '/foro'}>{item.title}</a> · {item.alert}
          {#if !item.reviewedAt}
            <form method="POST" action="?/review"><input type="hidden" name="key" value={item.key} /><button class="secondary-button">Marcar revisada</button></form>
          {:else}<span>Revisada</span>{/if}
        </li>
      {/each}</ul>
    </section>
  {/if}
  <form method="POST" action="?/pending">
    <button class="primary-button" disabled={!(data.forumAvailable && data.forum.enabled) && !(data.reportsAvailable && data.reports.enabled)}>Procesar pendientes</button>
  </form>
</main>

<style>
  .page { max-width: 52rem; display: grid; gap: 14px; }
  h1, h2 { margin: 0; }
  form { display: flex; flex-wrap: wrap; align-items: end; gap: 10px; }
  label { display: grid; gap: 4px; }
  .check { display: flex; align-items: center; min-height: 44px; }
  select, input[type='number'] { min-height: 44px; padding-inline: 8px; max-width: 100%; }
  li + li { margin-top: 10px; }
</style>
