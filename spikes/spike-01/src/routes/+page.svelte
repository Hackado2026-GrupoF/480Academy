<script>
  const clips = [
    {
      id: 'C02-V03',
      title: 'La caja diferencial',
      file: 'Differential_(mechanical_device).webm',
      creator: 'Raquel García Martínez',
      aspectRatio: '960 / 540',
    },
    {
      id: 'C03-V03',
      title: 'Observar un proceso de pintura',
      file: 'Painting_process.webm',
      creator: 'Alvin Ategyeka',
      aspectRatio: '721 / 1184',
    },
  ];
</script>

<svelte:head>
  <title>Ensayo audiovisual · 480Academy</title>
</svelte:head>

<main>
  <h1>Ensayo audiovisual de 480Academy</h1>
  <p>Reproduce cada clip y comprueba que puedes avanzar y retroceder con los controles.</p>

  {#each clips as clip (clip.id)}
    <section>
      <h2>{clip.title}</h2>
      <!-- svelte-ignore a11y_media_has_caption (clips externos para el ensayo de transporte) -->
      <video
        aria-label={clip.title}
        controls
        playsinline
        preload="none"
        style:aspect-ratio={clip.aspectRatio}
      >
        <source src={'https://commons.wikimedia.org/wiki/Special:FilePath/' + clip.file} type="video/webm" />
      </video>
      <p>
        {clip.id} · {clip.creator} ·
        <a href={'https://commons.wikimedia.org/wiki/File:' + clip.file}>Ficha original</a> ·
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>
      </p>
    </section>
  {/each}
</main>

<style>
  main {
    margin: 2rem auto;
    padding: 0 1rem;
    max-width: 42rem;
    font: 1rem / 1.5 system-ui, sans-serif;
  }

  section {
    margin-block: 2rem;
  }

  video {
    display: block;
    width: min(100%, 28rem);
    max-height: 65vh;
    background: #141414;
  }
</style>
