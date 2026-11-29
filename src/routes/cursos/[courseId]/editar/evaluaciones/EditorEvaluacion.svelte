<script>
  import { enhance } from '$app/forms';
  import { untrack } from 'svelte';

  let { kind, title, test, limits } = $props();
  let questionId = 0;
  let questions = $state(untrack(() => test.questions.map(({ prompt, options, correct }) => ({
    id: questionId++, prompt, options: [...options], correct,
  }))));

  function addQuestion() {
    questions.push({ id: questionId++, prompt: '', options: ['', ''], correct: '' });
  }

  function removeOption(question, index) {
    question.options.splice(index, 1);
    if (question.correct === index) question.correct = '';
    else if (typeof question.correct === 'number' && question.correct > index) question.correct -= 1;
  }
</script>

<section class="panel" aria-labelledby={'editor-' + kind}>
  <h2 id={'editor-' + kind}>{title}</h2>
  <form method="POST" action="?/save" use:enhance>
    <input type="hidden" name="kind" value={kind} />
    <input type="hidden" name="versionId" value={test.id} />
    {#if kind === 'final'}
      <label class="threshold">Nota mínima (%)
        <input name="threshold" type="number" min="0" max="100" step="1" value={test.threshold} required />
      </label>
    {/if}

    {#each questions as question, questionIndex (question.id)}
      <fieldset>
        <legend>Pregunta {questionIndex + 1}</legend>
        <label>Enunciado
          <textarea name="prompt" rows="2" maxlength={limits.promptLength} bind:value={question.prompt} required></textarea>
        </label>
        {#each question.options as _, optionIndex (optionIndex)}
          <div class="option">
            <label>Opción {optionIndex + 1}
              <input name={`options-${questionIndex}`} maxlength={limits.optionLength}
                bind:value={question.options[optionIndex]} required />
            </label>
            {#if question.options.length > 2}
              <button class="secondary-button" type="button" onclick={() => removeOption(question, optionIndex)}
                aria-label={`Eliminar opción ${optionIndex + 1} de la pregunta ${questionIndex + 1}`}>Eliminar</button>
            {/if}
          </div>
        {/each}

        {#if question.options.length < limits.options}
          <button class="secondary-button" type="button" onclick={() => question.options.push('')}>Añadir opción</button>
        {/if}

        <label>Opción correcta
          <select name={`correct-${questionIndex}`} bind:value={question.correct} required>
            <option value="" disabled>Selecciona una opción</option>
            {#each question.options as _, index (index)}
              <option value={index}>Opción {index + 1}</option>
            {/each}
          </select>
        </label>
        <button class="secondary-button" type="button" onclick={() => questions.splice(questionIndex, 1)}
          aria-label={`Eliminar pregunta ${questionIndex + 1}`}>Eliminar pregunta</button>
      </fieldset>
    {:else}
      <p>Esta evaluación está vacía.</p>
    {/each}

    <div class="actions">
      {#if questions.length < limits.questions}
        <button class="secondary-button" type="button" onclick={addQuestion}>Añadir pregunta</button>
      {/if}
      {#if questions.length}
        <button class="primary-button">Guardar {title.toLowerCase()}</button>
      {:else if test.questions.length}
        <button class="primary-button">Retirar {title.toLowerCase()}</button>
      {/if}
    </div>
  </form>
</section>

<style>
  form, label, fieldset { display: grid; gap: 10px; min-width: 0; }
  form { gap: 16px; }
  label { font-weight: 650; }
  .threshold { width: fit-content; }
  input, textarea, select {
    width: 100%; min-width: 0; min-height: 44px; padding: 8px 10px;
    border: 1px solid var(--control-border); border-radius: 8px; background: var(--surface); color: inherit;
  }
  fieldset {
    margin: 0; padding: 12px; border: 1px solid var(--border); border-radius: 8px;
  }
  legend { padding-inline: 6px; font-weight: 650; }
  .option { display: flex; flex-wrap: wrap; align-items: end; gap: 8px; }
  .option label { flex: 1 1 220px; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  button { justify-self: start; }
  p { margin-bottom: 0; }
</style>
