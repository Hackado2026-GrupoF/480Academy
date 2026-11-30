<script>
  import { enhance } from '$app/forms';
  import CertificadoCurso from '$lib/components/CertificadoCurso.svelte';

  let { data, form } = $props();
  let courseHref = $derived('/cursos/' + encodeURIComponent(data.course.id));
  const evaluations = [
    { kind: 'initial', title: 'Test inicial' },
    { kind: 'final', title: 'Test final' },
  ];
  const grade = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
</script>

<svelte:head><title>Evaluaciones · {data.course.title} · 480Academy</title></svelte:head>

<main class="page-shell assessments">
  <header>
    <a href={courseHref}>Volver al curso</a>
    <h1>Evaluaciones</h1>
    <p>{data.course.title}</p>
  </header>

  {#if form?.error}<p class="feedback problem" role="alert">{form.error}</p>{/if}
  {#if form?.attempt}<p class="feedback" role="status">Resultado guardado. Nota {grade.format(form.attempt.score)} %.</p>{/if}

  {#each evaluations as { kind, title } (kind)}
    {@const test = data.tests[kind]}
    {@const isInitial = kind === 'initial'}
    {@const remaining = isInitial ? Number(!data.progress.initial) : data.progress.final.remaining}
    <section class="panel" aria-labelledby={'assessment-' + kind}>
      <div class="assessment-heading">
        <h2 id={'assessment-' + kind}>{title}</h2>
        {#if isInitial}
          <span class="badge">Opcional</span>
        {:else if data.progress.final.passed}
          <span class="badge passed">Superado</span>
        {/if}
      </div>

      {#if isInitial}
        <dl class="assessment-summary">
          <div><dt>Nivel inicial</dt><dd>{data.progress.initial ? `${grade.format(data.progress.initial.score)} %` : 'Desconocido'}</dd></div>
        </dl>
      {:else}
        <dl class="assessment-summary">
          <div><dt>Mejor nota</dt><dd>{data.progress.final.bestScore === null ? 'Pendiente' : `${grade.format(data.progress.final.bestScore)} %`}</dd></div>
          {#if test}
            <div><dt>Intentos disponibles</dt><dd>{remaining} de {data.progress.final.limit}</dd></div>
          {/if}
        </dl>
        {#if data.progress.final.attempts.length}
          <ul class="attempts" aria-label="Intentos realizados">
            {#each data.progress.final.attempts as attempt (attempt.id)}
              <li>Intento {attempt.number} · {grade.format(attempt.score)} % · {attempt.passed ? 'Aprobado' : 'No aprobado'}</li>
            {/each}
          </ul>
        {/if}
        {#if data.progress.improvement !== null}
          <p>Variación desde el test inicial · {grade.format(data.progress.improvement)} puntos porcentuales</p>
        {:else if data.progress.final.attempts.length}
          <p>Mejora desconocida.</p>
        {/if}
      {/if}

      {#if isInitial && data.learning.initial?.status === 'closed'}
        <p>El test inicial se cerró al completar el primer contenido del curso.</p>
      {:else if isInitial && data.progress.initial}
        <p>Ya has enviado tu test inicial.</p>
      {:else if !test}
        <p>La evaluación todavía no está disponible.</p>
      {:else if remaining > 0}
        {#if !isInitial}<p>Nota mínima · {test.threshold} %.</p>{/if}
        <form method="POST" action="?/submit" use:enhance>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="versionId" value={test.id} />
          <input type="hidden" name="requestId" value={test.requestId} />
          {#key test.id}
            {#each test.questions as { prompt, options }, questionIndex (questionIndex)}
              <label>
                <span>{questionIndex + 1}. {prompt}</span>
                <select name="answer" required>
                  <option value="" disabled selected>Selecciona una opción</option>
                  {#each options as option, optionIndex (optionIndex)}
                    <option value={optionIndex}>{option}</option>
                  {/each}
                </select>
              </label>
            {/each}
          {/key}
          <button class="primary-button">Enviar {title.toLowerCase()}</button>
        </form>
      {:else if !isInitial}
        <p>Has utilizado los intentos disponibles del test final.</p>
      {/if}
    </section>
  {/each}
  <CertificadoCurso certificate={data.learning.certificate} />
</main>

<style>
  .assessments { max-width: 780px; }
  h1 { margin: 8px 0; }
  header p { color: var(--muted); }
  .panel + .panel { margin-top: 16px; }
  .panel p:last-child { margin-bottom: 0; }
  .assessment-heading {
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center;
    gap: 8px 16px; margin-bottom: 12px;
  }
  .assessment-heading h2 { margin: 0; scroll-margin-block-start: 1rem; }
  .badge {
    padding: 3px 8px; border-radius: 999px; font-size: 0.75rem; font-weight: 650;
    background: var(--surface-container); color: var(--muted);
  }
  .passed { background: var(--success-soft); color: var(--success-ink); }
  .assessment-summary {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
    gap: 8px 16px; margin: 0 0 12px; padding: 10px 12px; border-radius: 8px;
    background: var(--surface-container);
  }
  .assessment-summary dt { color: var(--muted); font-size: 0.875rem; }
  .assessment-summary dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
  .attempts { padding-inline-start: 24px; }
  form, label { display: grid; gap: 12px; min-width: 0; }
  label { gap: 6px; font-weight: 650; }
  select {
    width: 100%; min-height: 44px; padding: 8px;
    border: 1px solid var(--control-border); border-radius: 8px; background: var(--surface); color: inherit;
  }
  button { justify-self: start; }
  .feedback {
    padding: 12px; border-inline-start: 3px solid var(--success); border-radius: 8px;
    background: var(--success-soft); color: var(--success-ink);
  }
  .problem { border-color: var(--error); background: var(--error-soft); color: var(--error-ink); }
</style>
