<script>
  import Reproductor from '$lib/components/reproductor/Reproductor.svelte';

  let { course, video, progress, questions, questionsEnabled } = $props();
  let currentRevision = $state(null);

  async function send(action, fields) {
    const endpoint = '/cursos/' + encodeURIComponent(course.id) + '/videos/' + encodeURIComponent(video.id) + '/actividad';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...fields, action, revision: currentRevision ?? progress.revision }),
      keepalive: action === 'progress',
    });
    const value = await response.json().catch(() => null);
    if (!response.ok || !value) throw new Error(value?.error ?? 'No se pudo guardar el cambio.');
    if (Number.isInteger(value.revision)) currentRevision = value.revision;
    return value;
  }
</script>

<Reproductor
  {video}
  {progress}
  {questions}
  {questionsEnabled}
  onProgress={(event) => send('progress', event)}
  onSeen={(seen) => send('seen', { seen })}
  onPreference={(enabled) => send('preference', { enabled })}
  onQuestion={(cue) => send('question', cue)}
  onAnswer={(answer) => send('answer', answer)}
/>
