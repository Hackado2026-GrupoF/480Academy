<script>
  import { enhance } from '$app/forms';
  import { untrack } from 'svelte';

  let { data, form } = $props();
  let courseHref = $derived('/cursos/' + encodeURIComponent(data.course.id));
  let initialEnabled = $state(untrack(() => data.settings.initialEnabled));
  let initialDifficulty = $state(untrack(() => data.settings.initialDifficulty));
  let finalDifficulty = $state(untrack(() => data.settings.finalDifficulty));
  let certificateRule = $state(untrack(() => data.settings.certificateRule));
  const difficulties = [1, 2, 3, 4, 5];
  let initialQuestionCount = $derived(data.poolDifficulties.filter((level) => level <= initialDifficulty).length);
  let finalQuestionCount = $derived(data.poolDifficulties.filter((level) => level <= finalDifficulty).length);
</script>

<svelte:head><title>Editar evaluaciones · {data.course.title} · 480Academy</title></svelte:head>

<main class="page-shell editor">
  <a href={courseHref + '/editar'}>Volver a la edición del curso</a>
  <h1>Editar evaluaciones</h1>
  <p class="context">{data.course.title} · <a href={courseHref + '/editar/preguntas'}>Gestionar bancos de preguntas</a></p>
  {#if form?.error}<p class="feedback problem" role="alert">{form.error}</p>{/if}
  {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}

  <form method="POST" action="?/save" use:enhance>
    <input type="hidden" name="revision" value={data.settings.revision} />
    <section class="panel" aria-labelledby="initial-settings">
      <h2 id="initial-settings">Test inicial</h2>
      <label class="check">
        <input type="checkbox" name="initialEnabled" value="yes" bind:checked={initialEnabled} />
        Ofrecer test inicial en la portada del curso
      </label>
      <label>Dificultad máxima
        <select name="initialDifficulty" bind:value={initialDifficulty}>
          {#each difficulties as value (value)}<option {value}>{value} de 5</option>{/each}
        </select>
      </label>
      <p role="status">{Math.min(initialQuestionCount, data.limits.questions)} preguntas elegibles para publicar.</p>
    </section>

    <section class="panel" aria-labelledby="final-settings">
      <h2 id="final-settings">Test final</h2>
      <label>Dificultad máxima
        <select name="finalDifficulty" bind:value={finalDifficulty}>
          {#each difficulties as value (value)}<option {value}>{value} de 5</option>{/each}
        </select>
      </label>
      <p role="status">{Math.min(finalQuestionCount, data.limits.questions)} preguntas elegibles para publicar.</p>
      <label>Intentos permitidos
        <input name="finalAttempts" type="number" min="1" max="10" required value={data.settings.finalAttempts} />
      </label>
      <label class="check">
        <input type="checkbox" name="comparable" value="yes" checked={data.settings.comparable}
          disabled={!initialEnabled || initialQuestionCount === 0 || finalQuestionCount === 0} />
        Las dos evaluaciones miden competencias y un nivel comparables
      </label>
    </section>

    <section class="panel certificate" aria-labelledby="certificate-settings">
      <h2 id="certificate-settings">Certificado</h2>
      <label>Requisito para solicitarlo
        <select name="certificateRule" bind:value={certificateRule}>
          <option value="none">Solicitud desactivada</option>
          <option value="videos">Ver todos los vídeos</option>
          <option value="final" disabled={!finalQuestionCount}>Alcanzar una nota mínima en el test final</option>
        </select>
      </label>
      {#if finalQuestionCount === 0}
        <p>Añade preguntas elegibles en los bancos del curso para habilitar el requisito de nota.</p>
        <input type="hidden" name="minimumScore" value={data.settings.minimumScore} />
      {:else}
        <label>Nota mínima del test final (%)
          <input name="minimumScore" type="number" min="0" max="100" required value={data.settings.minimumScore} />
        </label>
      {/if}
    </section>
    <button class="primary-button">Guardar y publicar evaluaciones</button>
  </form>
</main>

<style>
  .editor { max-width: 1040px; }
  h1 { margin: 8px 0; }
  h2, p { margin: 0 0 8px; }
  form, .panel, label { display: grid; gap: 12px; min-width: 0; }
  form { align-items: start; }
  .panel { padding: clamp(12px, 3vw, 20px); }
  label { max-width: 32rem; font-weight: 650; }
  label.check { display: flex; align-items: center; gap: 10px; min-height: 44px; }
  input[type="checkbox"] { accent-color: var(--primary); }
  input:not([type="checkbox"]), select {
    width: 100%; min-width: 0; min-height: 44px; padding: 8px; color: var(--text); background: var(--surface);
    border: 1px solid var(--control-border); border-radius: 8px;
  }
  .context, .panel p { color: var(--muted); }
  .feedback { padding: 12px; border-radius: 8px; background: var(--success-soft); color: var(--success-ink); }
  .problem { background: var(--error-soft); color: var(--error-ink); }
  button { justify-self: start; white-space: normal; }
  @media (min-width: 760px) {
    form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .certificate, button { grid-column: 1 / -1; }
  }
</style>
