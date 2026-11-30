<script>
  let { data, form } = $props();
  let profile = $derived(data.profile);
  let reputation = $derived(profile.reputation);
  let copyStatus = $state('');
  const formatDate = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'Europe/Madrid' });
  const badges = {
    'video-first-correct': 'Primer acierto en vídeo',
    'forum-first-useful': 'Primera aportación útil en el foro',
  };

  async function copyLink(path) {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      copyStatus = 'Enlace copiado.';
    } catch {
      copyStatus = 'Puedes copiar la dirección desde el enlace de verificación.';
    }
  }
</script>

<svelte:head><title>Mi perfil · 480Academy</title></svelte:head>

<main class="page-shell profile">
  <header>
    <h1>Mi perfil</h1>
    <a href="/perfil/acceso">Métodos de acceso</a>
    <p>{profile.name}</p>
    {#if form?.error}<p class="feedback error" role="alert">{form.error}</p>{/if}
  </header>

  <div class="columns">
    <section class="panel" aria-labelledby="reputacion">
      <h2 id="reputacion">Reputación y logros</h2>
      <p class="totals"><strong>{reputation.total} {reputation.total === 1 ? 'punto' : 'puntos'}</strong> <span>Nivel {reputation.level}</span></p>
      <dl class="points">
        <div><dt>Preguntas de vídeo</dt><dd>{reputation.video}</dd></div>
        <div><dt>Aportaciones al foro</dt><dd>{reputation.forum}</dd></div>
      </dl>
      {#if reputation.badges.length}
        <ul class="lines">
          {#each reputation.badges as badge (badge.id)}
            <li>{badges[badge.id]} · <time datetime={badge.earnedAt}>{formatDate.format(new Date(badge.earnedAt))}</time></li>
          {/each}
        </ul>
      {:else}
        <p class="muted">Aún no tienes insignias.</p>
      {/if}
    </section>

    <section class="panel" aria-labelledby="intereses">
      <h2 id="intereses">Mis intereses</h2>
      <form action="?/interests" method="POST">
        <fieldset>
          <legend>Elige los temas que te interesan.</legend>
          {#each profile.interestOptions as interest (interest.id)}
            <label>
              <input type="checkbox" name="interests" value={interest.id} checked={profile.interests.includes(interest.id)} />
              {interest.label}
            </label>
          {/each}
        </fieldset>
        <button class="primary-button">Guardar intereses</button>
        {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}
      </form>
    </section>
  </div>

  <section class="panel" aria-labelledby="progreso">
    <h2 id="progreso">Mi progreso</h2>
    <ul class="lines">
      {#each profile.courses as course (course.id)}
        <li class="row">
          <a href={'/cursos/' + encodeURIComponent(course.id) + '/progreso'}>{course.title}</a>
          {#if course.total}<span>{course.seen} de {course.total} vídeos vistos</span>{/if}
        </li>
      {/each}
    </ul>
  </section>

  <section class="panel" id="certificados" aria-labelledby="titulo-certificados">
    <h2 id="titulo-certificados">Mis certificados</h2>
    {#if form?.mintMessage}<p role="status">{form.mintMessage}</p>{/if}
    {#if profile.certificates.length}
      <ul class="lines">
        {#each profile.certificates as certificate (certificate.token)}
          {@const path = '/certificados/' + certificate.token}
          <li class="row">
            <div>
              <strong>{certificate.title}</strong>
              <p class="muted"><time datetime={certificate.issuedAt}>{formatDate.format(new Date(certificate.issuedAt))}</time></p>
            </div>
            <div class="row actions">
              <a href={path} data-sveltekit-reload>Verificar certificado</a>
              <button class="secondary-button" type="button" onclick={() => copyLink(path)}>Copiar enlace</button>
              {#if certificate.mintRequestedAt}
                <span class="muted">Interés en acuñación registrado</span>
              {:else}
                <form method="POST" action="?/mint#certificados">
                  <input type="hidden" name="certificate" value={certificate.token} />
                  <button class="secondary-button">Solicitar acuñación</button>
                </form>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
      <p class="feedback" role="status">{copyStatus}</p>
    {:else}
      <p class="muted">Los certificados de tus cursos aparecen aquí después de su emisión.</p>
    {/if}
    <p class="muted">La solicitud de acuñación registra tu interés. El piloto utiliza certificados propios de la academia.</p>
  </section>
</main>

<style>
  .profile { display: grid; gap: 16px; max-width: 60rem; }
  header p { margin: 0; color: var(--muted); }
  h1 { margin-bottom: 4px; }
  .columns { display: grid; gap: 16px; }
  .totals { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 14px; }
  .totals strong { font-size: 1.35rem; font-variant-numeric: tabular-nums; }
  .points, .lines { padding: 0; list-style: none; margin: 0; }
  .points { margin-bottom: 12px; }
  .points > div, .row { display: flex; justify-content: space-between; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
  .points dd, .muted, .feedback { margin: 0; color: var(--muted); }
  .lines li { padding-block: 8px; border-top: 1px solid var(--border); overflow-wrap: anywhere; }
  .lines a, label { display: inline-flex; min-height: 44px; align-items: center; }
  fieldset { padding: 0; margin: 0 0 8px; border: 0; }
  legend { padding: 0; }
  label { display: flex; gap: 8px; }
  label input { width: 18px; height: 18px; accent-color: var(--primary); }
  .feedback:not(:empty) { margin-top: 8px; }
  .feedback.error { color: var(--error); }
  @media (min-width: 650px) { .columns { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
