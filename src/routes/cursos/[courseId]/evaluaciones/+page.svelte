<script>
  import { enhance } from '$app/forms';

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
      <h2 id={'assessment-' + kind}>{title}</h2>

      {#if isInitial}
        <p>Nivel inicial · <strong>{data.progress.initial ? `${grade.format(data.progress.initial.score)} %` : 'Desconocido'}</strong></p>
      {:else}
        <p>Mejor nota · <strong>{data.progress.final.bestScore === null ? 'Pendiente' : `${grade.format(data.progress.final.bestScore)} %`}</strong></p>
        {#if data.progress.final.attempts.length}
          <ul class="attempts" aria-label="Intentos realizados">
            {#each data.progress.final.attempts as attempt (attempt.id)}
              <li>Intento {attempt.number} · {grade.format(attempt.score)} % · {attempt.passed ? 'Aprobado' : 'No aprobado'}</li>
            {/each}
          </ul>
        {/if}
        {#if data.progress.final.passed}
          <p class="issued">Certificado emitido · <a href="/perfil#certificados">Ver mis certificados</a></p>
        {/if}
        {#if data.progress.improvement !== null}
          <p>Variación desde el test inicial · {grade.format(data.progress.improvement)} puntos porcentuales</p>
        {/if}
      {/if}

      {#if !test}
        <p>La evaluación todavía no está disponible.</p>
      {:else if remaining > 0}
        <p>{isInitial ? 'Evaluación voluntaria' : `Intentos disponibles · ${remaining} de 2. Nota mínima · ${test.threshold} %.`}</p>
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
        <p>Has utilizado los dos intentos del test final.</p>
      {/if}
    </section>
  {/each}
</main>

<style>
  .assessments { max-width: 780px; }
  h1 { margin: 8px 0; }
  .panel + .panel { margin-top: 16px; }
  .panel p:last-child { margin-bottom: 0; }
  .attempts { padding-inline-start: 24px; }
  .issued { color: var(--success); font-weight: 650; }
  form, label { display: grid; gap: 12px; min-width: 0; }
  label { gap: 6px; font-weight: 650; }
  select {
    width: 100%; min-height: 44px; padding: 8px;
    border: 1px solid var(--control-border); border-radius: 8px; background: var(--surface); color: inherit;
  }
  button { justify-self: start; }
  .feedback { padding: 12px; border-left: 3px solid var(--success); }
  .problem { border-color: var(--error); }
</style>
