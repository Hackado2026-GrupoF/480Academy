<script>
  let { certificate, form = null } = $props();
</script>

{#if certificate}
  <section class="panel certificate" class:available={certificate.issued || certificate.eligible} aria-label="Certificado del curso">
    <h2>Certificado del curso</h2>
    {#if certificate.issued}
      <p>Certificado emitido. <a href="/perfil#certificados">Ver mis certificados</a></p>
    {:else}
      {#if certificate.rule === 'videos'}
        <p>Para solicitarlo debes ver todos los vídeos del curso.</p>
        <p>{certificate.seenVideos} de {certificate.totalVideos} vídeos vistos.</p>
      {:else}
        <p>Para solicitarlo debes alcanzar al menos un {certificate.minimumScore} % en tu mejor intento del test final.</p>
      {/if}
      {#if certificate.eligible}
        <form method="POST" action="?/certificate">
          <button class="primary-button">Solicitar certificado</button>
        </form>
      {/if}
    {/if}
    {#if form?.error}<p role="alert">{form.error}</p>{/if}
  </section>
{/if}

<style>
  .certificate { margin-block: 16px; }
  .available { border-inline-start: 3px solid var(--success); }
  h2 { margin: 0 0 8px; }
  p { margin: 0 0 8px; }
  p:last-child { margin-bottom: 0; }
  p[role='alert'] { color: var(--error); }
</style>
