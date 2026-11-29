<script>
  let { data } = $props();
  let certificate = $derived(data.certificate);
  const formatDate = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'Europe/Madrid' });
</script>

<svelte:head>
  <title>Certificado verificado · 480Academy</title>
  <meta name="robots" content="noindex,nofollow" />
</svelte:head>

<main class="page-shell certificate">
  <section class="panel">
    <h1>Certificado verificado</h1>
    <dl>
      <div><dt>Curso</dt><dd>{certificate.title}</dd></div>
      <div><dt>Titular</dt><dd>{certificate.holder}</dd></div>
      <div><dt>Fecha de emisión</dt><dd><time datetime={certificate.issuedAt}>{formatDate.format(new Date(certificate.issuedAt))}</time></dd></div>
    </dl>
    <p>Certificado propio de 480Academy, no reglado. Titular sintético del piloto.</p>
  </section>
</main>

<style>
  .certificate { max-width: 43rem; }
  dl { display: grid; gap: 10px; margin-block: 18px; }
  dt, p { color: var(--muted); }
  dd { margin: 0; font-weight: 650; overflow-wrap: anywhere; }
  p { margin-bottom: 0; }
</style>
