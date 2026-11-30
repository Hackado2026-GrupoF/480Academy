<script>
  import { enhance } from '$app/forms';

  let { data, form } = $props();
  let courseUrl = $derived('/cursos/' + encodeURIComponent(data.course.id));
</script>

<svelte:head><title>Bancos de preguntas · {data.course.title} · 480Academy</title></svelte:head>

{#snippet pregunta(bankId, question)}
  <form class="fields" method="POST" action="?/question" use:enhance>
    <input type="hidden" name="bankId" value={bankId} />
    {#if question}
      <input type="hidden" name="questionId" value={question.id} />
      <input type="hidden" name="version" value={question.version} />
    {/if}
    <label>Enunciado <textarea name="prompt" required maxlength="500" rows="2" value={question?.prompt ?? ''}></textarea></label>
    <label>Opciones, una por línea <textarea name="options" required maxlength="1325" rows="3"
      value={question?.options.map(({ text }) => text).join('\n') ?? ''}></textarea></label>
    <label>Número de línea de la opción correcta
      <input name="correct" type="number" min="1" max="6" required
        value={question ? question.options.findIndex(({ id }) => id === question.correctOptionId) + 1 : ''} />
    </label>
    <label>Dificultad relativa
      <select name="difficulty" value={question?.difficulty ?? 3} required>
        {#each [1, 2, 3, 4, 5] as difficulty (difficulty)}
          <option value={difficulty}>{difficulty} de 5</option>
        {/each}
      </select>
    </label>
    <label>Competencia <input name="competency" maxlength="120" value={question?.competency ?? ''} /></label>
    <label>Comentario de respuesta <textarea name="feedback" maxlength="500" rows="2" value={question?.feedback ?? ''}></textarea></label>
    <button class="primary-button">{question ? 'Guardar cambios' : 'Crear pregunta'}</button>
  </form>
{/snippet}

<main class="page-shell editor">
  <a href={courseUrl + '/editar'}>Volver al editor del curso</a>
  <h1>Bancos de preguntas</h1>
  <p><a href={courseUrl + '/editar/evaluaciones'}>Configurar test inicial, final y certificado</a></p>
  {#if form?.error}<p class="feedback problem" role="alert">{form.error}</p>{/if}
  {#if form?.message}<p class="feedback" role="status">{form.message}</p>{/if}

  <section class="panel">
    <h2>Crear banco</h2>
    <form method="POST" action="?/bank" class="fields" use:enhance>
      <label>Nombre <input name="name" required maxlength="120" /></label>
      <label>Uso
        <select name="usage">
          <option value="playback">Vídeos y evaluaciones del curso</option>
          <option value="assessments">Solo evaluaciones del curso</option>
        </select>
      </label>
      <button class="primary-button">Crear banco</button>
    </form>
  </section>

  {#each data.banks as bank (bank.id)}
    {@const preguntas = data.questions.filter((question) => question.bankId === bank.id)}
    {@const apariciones = data.cues.filter((cue) => cue.bankId === bank.id)}
    <section class="panel">
      <h2>{bank.name}</h2>
      <p class="usage">{bank.usage === 'assessments' ? 'Solo evaluaciones del curso' : 'Vídeos y evaluaciones del curso'}</p>
      <h3>Preguntas</h3>
      {#each preguntas as question (question.id)}
        <details>
          <summary>
            {question.prompt}
            <span class="difficulty">· dificultad {question.difficulty}</span>
            {#if question.origin === 'ai'}<span class="indicator ai">Generada con IA</span>{/if}
            {#if !question.reviewed}<span class="indicator review">Por revisar</span>{/if}
          </summary>
          {#if !question.reviewed}
            <form method="POST" action="?/approveQuestion" class="archive" use:enhance>
              <input type="hidden" name="questionId" value={question.id} />
              <input type="hidden" name="version" value={question.version} />
              <button class="secondary-button">Aprobar pregunta</button>
            </form>
          {/if}
          {@render pregunta(bank.id, question)}
          <form method="POST" action="?/archiveQuestion" class="archive" use:enhance>
            <input type="hidden" name="questionId" value={question.id} />
            <input type="hidden" name="version" value={question.version} />
            <button class="secondary-button">Archivar pregunta</button>
          </form>
        </details>
      {:else}
        <p>Este banco todavía no tiene preguntas.</p>
      {/each}
      <details>
        <summary>Añadir pregunta manual</summary>
        {@render pregunta(bank.id, null)}
      </details>
      <details>
        <summary>Generar preguntas con IA</summary>
        <form method="POST" action="?/generate" class="fields" use:enhance>
          <input type="hidden" name="bankId" value={bank.id} />
          <input type="hidden" name="requestId" value={bank.requestId} />
          <label>Tema o competencia <input name="topic" maxlength="120" required /></label>
          <label>Material didáctico de referencia <textarea name="context" maxlength="2000" rows="3"></textarea></label>
          <label>Dificultad relativa
            <select name="difficulty" value={3}>
              {#each [1, 2, 3, 4, 5] as difficulty (difficulty)}
                <option value={difficulty}>{difficulty} de 5</option>
              {/each}
            </select>
          </label>
          <label>Número de preguntas <input name="count" type="number" min="1" max="5" value="3" required /></label>
          <p>Las preguntas se añadirán a este banco para que puedas revisarlas antes de usarlas.</p>
          <button class="primary-button">Generar y añadir al banco</button>
        </form>
      </details>

      {#if bank.usage === 'playback'}
      <h3>Apariciones</h3>
      {#each apariciones as cue (cue.id)}
        <div class="cue">
          <p>
            {cue.target} · {cue.atSeconds} s
            {#if cue.everySeconds} · cada {cue.everySeconds} s{/if}
            {#if cue.segmentStart !== null} · segmento {cue.segmentStart}–{cue.segmentEnd} s{/if}
          </p>
          <form method="POST" action="?/archiveCue" use:enhance>
            <input type="hidden" name="cueId" value={cue.id} />
            <button class="secondary-button">Retirar aparición</button>
          </form>
        </div>
      {:else}
        <p>Este banco todavía no tiene apariciones programadas.</p>
      {/each}
      {#if data.videos.length || data.topics.length}
        <details>
          <summary>Programar aparición</summary>
          <form method="POST" action="?/cue" class="fields" use:enhance>
            <input type="hidden" name="bankId" value={bank.id} />
            <label>Vídeo o tema
              <select name="target" required>
                <option value="">Selecciona un destino</option>
                {#if data.videos.length}
                  <optgroup label="Vídeos">
                    {#each data.videos as video (video.id)}
                      <option value={'video:' + video.id}>{video.title} ({video.durationSeconds} s)</option>
                    {/each}
                  </optgroup>
                {/if}
                {#if data.topics.length}
                  <optgroup label="Temas">
                    {#each data.topics as topic (topic.id)}
                      <option value={'topic:' + topic.id}>{topic.title}</option>
                    {/each}
                  </optgroup>
                {/if}
              </select>
            </label>
            <p>En un tema, el horario se aplica a cada vídeo que alcanza el instante indicado.</p>
            <label>Primera aparición (s) <input name="atSeconds" type="number" min="0" step="any" required /></label>
            <label>Repetir cada (s, opcional) <input name="everySeconds" type="number" min="1" step="any" /></label>
            <fieldset>
              <legend>Segmento opcional para un vídeo</legend>
              <label>Inicio (s) <input name="segmentStart" type="number" min="0" step="any" /></label>
              <label>Fin (s) <input name="segmentEnd" type="number" min="0" step="any" /></label>
            </fieldset>
            <button class="primary-button">Programar aparición</button>
          </form>
        </details>
      {/if}
      {/if}
    </section>
  {/each}
</main>

<style>
  .editor { max-width: 840px; }
  h1 { margin-block: 8px 24px; }
  h2, h3, p { margin-block: 0 12px; }
  h3 { margin-top: 20px; }
  .panel { padding: clamp(12px, 3vw, 20px); overflow-wrap: anywhere; }
  .panel + .panel { margin-top: 16px; }
  .fields, label, fieldset { display: grid; gap: 8px; min-width: 0; }
  .fields { gap: 12px; }
  label { font-weight: 650; }
  input:not([type='hidden']), textarea, select {
    width: 100%; min-width: 0; min-height: 44px; box-sizing: border-box;
    border: 1px solid var(--control-border); border-radius: 8px;
    background: var(--surface); color: var(--text); padding: 8px 10px; font: inherit;
  }
  fieldset { margin: 0; padding: 8px 12px 12px; border: 1px solid var(--border); border-radius: 8px; }
  button { justify-self: start; min-height: 44px; }
  summary { cursor: pointer; overflow-wrap: anywhere; min-height: 44px; padding-block: 12px; }
  summary:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; border-radius: 4px; }
  details { border-top: 1px solid var(--border); }
  .usage, .difficulty { color: var(--muted); }
  .indicator {
    display: inline-block; margin-block: 2px; padding: 2px 8px; border-radius: 999px;
    font-size: 0.875rem; font-weight: 650;
  }
  .ai { background: var(--info-soft); color: var(--info-ink); }
  .review { background: var(--warning-soft); color: var(--warning-ink); }
  .archive { margin-block: 10px 16px; }
  .cue { display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px; margin-bottom: 8px; }
  .cue p { margin: 0; }
  .feedback { padding: 12px; border-radius: 8px; background: var(--success-soft); color: var(--success-ink); }
  .problem { background: var(--error-soft); color: var(--error-ink); }
</style>
