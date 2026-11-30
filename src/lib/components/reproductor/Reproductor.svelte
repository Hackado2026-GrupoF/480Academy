<script>
  import { onMount, tick, untrack } from 'svelte';
  import { crearObservacion } from './observacion.mjs';
  import {
    disposicion,
    gestoDePregunta,
    intervaloObservado,
    posicionReanudada,
    preguntaAlAvanzar,
    unirIntervalos,
  } from './reproduccion.mjs';

  let { video, progress, questionsEnabled, questions, onProgress, onSeen, onPreference, onQuestion, onAnswer } = $props();

  let reproductor = $state();
  let medio = $state();
  let zonaPregunta = $state();
  let botonOcultar = $state();
  let botonRecuperar = $state();
  let botonPreferencia = $state();
  let pendiente = $state(null);
  let preferenciaActiva = $state(untrack(() => questionsEnabled));
  let guardandoPreferencia = $state(false);
  let guardandoVisto = $state(false);
  let visto = $state(untrack(() => progress.seen));
  let origenVisto = $state(untrack(() => progress.seenOrigin));
  let buscando = false;
  let cargando = $state(false);
  let errorMedio = $state(false);
  let errorAvance = $state(false);
  let aviso = $state('');
  let completaPropia = $state(false);
  let completaNativa = $state(false);
  let proporcionMedio = $state(null);
  let ancho = $state(390);
  let alto = $state(844);

  let proporcion = $derived(proporcionMedio ?? (video.width && video.height ? video.width / video.height : 16 / 9));
  let modo = $derived(disposicion(ancho, alto, proporcion, completaPropia));
  let suspendida = $derived(completaNativa || modo === 'sin-espacio');

  let montado = false;
  let enNativaWebkit = false;
  let orientacionBloqueada = false;
  let medioPreparado = false;
  let posicionAlReintentar = null;
  let reanudando = false;
  let muestra = null;
  let intervalos = [];
  let medicionesFallidas = [];
  let observacion = crearObservacion();
  let observacionesFallidas = [];
  let historialLocal = [];
  let repeticionPendiente = false;
  let finFallido = null;
  let inicioFallido = false;
  let inicioInformado = false;
  let ultimoEnvio = -Infinity;
  let ultimaPosicionEnviada;
  let cola = Promise.resolve();
  let idAparicion = 0;
  let temporizador;
  let idMedio;

  $effect(() => {
    const id = video.id;
    if (idMedio === id) return;
    idMedio = id;
    medioPreparado = false;
    posicionAlReintentar = null;
    reanudando = false;
    buscando = false;
    muestra = null;
    intervalos = [];
    medicionesFallidas = [];
    observacion = crearObservacion();
    observacionesFallidas = [];
    historialLocal = [];
    repeticionPendiente = false;
    if (montado) medirEstancia();
    finFallido = null;
    inicioFallido = false;
    inicioInformado = false;
    ultimoEnvio = -Infinity;
    ultimaPosicionEnviada = undefined;
    proporcionMedio = null;
    errorMedio = false;
    errorAvance = false;
    aviso = '';
    cerrarPregunta();
  });

  $effect(() => {
    preferenciaActiva = questionsEnabled;
    if (!questionsEnabled) cerrarPregunta();
  });

  $effect(() => {
    aplicarVisto(progress);
  });

  function aplicarVisto(estado) {
    if (typeof estado?.seen !== 'boolean') return;
    visto = estado.seen;
    origenVisto = estado.seenOrigin ?? null;
  }

  function encolar(escritura) {
    const operacion = cola.then(escritura);
    cola = operacion.catch(() => {});
    return operacion;
  }

  function alCargarMetadatos() {
    if (medioPreparado) return;
    const posicionGuardada = posicionAlReintentar ?? progress.resumeSeconds;
    posicionAlReintentar = null;
    proporcionMedio = medio.videoWidth > 0 && medio.videoHeight > 0 ? medio.videoWidth / medio.videoHeight : null;
    medioPreparado = true;
    cargando = false;
    errorMedio = false;
    const destino = posicionReanudada(posicionGuardada, medio.duration);
    ultimaPosicionEnviada = destino;
    if (destino > 0 && Math.abs(medio.currentTime - destino) >= 0.01) {
      reanudando = true;
      medio.currentTime = destino;
    }
  }

  function iniciarMuestra() {
    if (!medioPreparado || buscando || reanudando || medio.seeking || medio.paused) return;
    muestra = { segundos: medio.currentTime, instante: performance.now() };
  }

  function medirEstancia(ahora = performance.now()) {
    observacion.medir(ahora, !document.hidden, !medio || medio.paused || medio.ended);
  }

  async function abrirPregunta(cueId) {
    cerrarPregunta(true);
    const id = ++idAparicion;
    pendiente = { id, pregunta: null, oculta: false, procesando: false, resultado: null, error: '' };
    try {
      const pregunta = await onQuestion({ cueId, requestId: crypto.randomUUID() });
      if (pendiente?.id === id) pendiente.pregunta = pregunta;
    } catch {
      if (pendiente?.id === id) cerrarPregunta();
    }
  }

  function observar(actualizacionFinal = false) {
    if (!medioPreparado || buscando || reanudando || medio.seeking) return;
    if (!actualizacionFinal && medio.paused) return;

    const actual = { segundos: medio.currentTime, instante: performance.now() };
    const intervalo = intervaloObservado(muestra, actual, medio.playbackRate);
    muestra = actual;
    if (!intervalo) return;

    intervalos.push(intervalo);
    observacion.registrarVelocidad(medio.playbackRate);
    if (repeticionPendiente) {
      observacion.registrarRepeticion();
      repeticionPendiente = false;
    }
    if (!preferenciaActiva || suspendida) return;
    const pregunta = preguntaAlAvanzar(questions, intervalo);
    if (pregunta) void abrirPregunta(pregunta.id);
  }

  function guardarAvance(forzar = false, ended = false, started = false) {
    if (!medioPreparado || !medio || !Number.isFinite(medio.currentTime)) return;
    const ahora = performance.now();
    const resumeSeconds = medio.currentTime;
    if (!forzar && ahora - ultimoEnvio < 5000) return;

    const observados = unirIntervalos(intervalos);
    medirEstancia(ahora);
    const resumen = observacion.extraer({ resumeSeconds, intervals: observados, ended, started });
    if (!resumen && resumeSeconds === ultimaPosicionEnviada && !errorAvance) return;

    const persistir = onProgress;
    const id = idMedio;
    historialLocal = unirIntervalos([...historialLocal, ...observados]);
    intervalos = [];
    ultimoEnvio = ahora;
    ultimaPosicionEnviada = resumeSeconds;

    void encolar(async () => {
      const mismoVideo = idMedio === id;
      const guardarIntervalos = unirIntervalos(mismoVideo ? [...medicionesFallidas, ...observados] : observados);
      const guardarObservaciones = mismoVideo ? [...observacionesFallidas] : [];
      if (resumen) guardarObservaciones.push(resumen);
      const guardarFin = ended || (mismoVideo && finFallido === resumeSeconds);
      const guardarInicio = started || (mismoVideo && inicioFallido);
      try {
        const estado = await persistir({
          resumeSeconds,
          intervals: guardarIntervalos,
          ended: guardarFin,
          ...(guardarObservaciones.length && { observations: guardarObservaciones }),
          ...(guardarInicio && { started: true }),
        });
        if (idMedio === id) {
          medicionesFallidas = [];
          observacionesFallidas = [];
          finFallido = null;
          inicioFallido = false;
          if (montado) {
            errorAvance = false;
            aplicarVisto(estado);
          }
        }
      } catch {
        if (idMedio === id) {
          medicionesFallidas = guardarIntervalos;
          observacionesFallidas = guardarObservaciones.slice(-7);
          finFallido = guardarFin ? resumeSeconds : null;
          inicioFallido = guardarInicio;
          if (montado) errorAvance = true;
        }
      }
    });
  }

  function alReproducir() {
    cargando = false;
    medirEstancia();
    if (!medioPreparado && medio.readyState >= 1) alCargarMetadatos();
    iniciarMuestra();
    if (!inicioInformado && muestra) {
      inicioInformado = true;
      guardarAvance(true, false, true);
    }
  }

  function alAvanzar() {
    if (buscando || reanudando || medio.seeking) return;
    observar();
    if (!medio.paused && !medio.ended) guardarAvance();
  }

  function alBuscar() {
    buscando = true;
    muestra = null;
  }

  function alAcabarBusqueda() {
    buscando = false;
    muestra = null;
    if (reanudando) reanudando = false;
    else {
      observacion.registrarSalto();
      const vistos = unirIntervalos([...historialLocal, ...intervalos]);
      repeticionPendiente = vistos.some(([inicio, fin]) => medio.currentTime >= inicio && medio.currentTime < fin);
      guardarAvance(true);
    }
    iniciarMuestra();
  }

  function alPausar() {
    observar(true);
    muestra = null;
    medirEstancia();
    if (!medio.ended && !medio.seeking && !buscando && !reanudando) {
      if (inicioInformado) observacion.registrarPausa();
      guardarAvance(true);
    }
  }

  function alTerminar() {
    observar(true);
    muestra = null;
    guardarAvance(true, true);
  }

  function alCambiarVelocidad() {
    muestra = null;
    iniciarMuestra();
  }

  async function cambiarVisto() {
    if (guardandoVisto) return;
    observar();
    if (intervalos.length || errorAvance) guardarAvance(true);
    const marcar = !visto;
    const persistir = onSeen;
    const id = idMedio;
    guardandoVisto = true;
    aviso = '';
    try {
      await encolar(async () => {
        const estado = await persistir(marcar);
        if (idMedio !== id || !montado) return;
        if (!marcar) finFallido = null;
        aplicarVisto(estado ?? { seen: marcar, seenOrigin: marcar ? 'manual' : null });
      });
    } catch {
      if (idMedio === id) aviso = 'No se pudo guardar el estado de visto. Inténtalo de nuevo.';
    } finally {
      guardandoVisto = false;
    }
  }

  async function cambiarPreferencia() {
    if (guardandoPreferencia) return;
    const antes = preferenciaActiva;
    preferenciaActiva = !antes;
    if (!preferenciaActiva) cerrarPregunta();
    guardandoPreferencia = true;
    aviso = '';
    try {
      await onPreference(!antes);
    } catch {
      preferenciaActiva = antes;
      aviso = 'No se pudo guardar la preferencia. Inténtalo de nuevo.';
    } finally {
      guardandoPreferencia = false;
    }
  }

  function cerrarPregunta(restaurarFoco = false) {
    clearTimeout(temporizador);
    if (restaurarFoco && zonaPregunta?.contains(document.activeElement)) botonPreferencia?.focus();
    pendiente = null;
  }

  function ocultarPregunta() {
    if (!pendiente) return;
    if (pendiente.resultado) {
      cerrarPregunta(true);
      return;
    }

    const conservarFoco = zonaPregunta?.contains(document.activeElement);
    pendiente.oculta = true;
    if (conservarFoco) void tick().then(() => botonRecuperar?.focus());
  }

  function recuperarPregunta() {
    if (!pendiente?.oculta || pendiente.resultado) return;
    const conservarFoco = botonRecuperar === document.activeElement;
    pendiente.oculta = false;
    if (conservarFoco) void tick().then(() => botonOcultar?.focus());
  }

  async function responder(optionId) {
    const pregunta = pendiente;
    if (!pregunta || pregunta.procesando || pregunta.resultado) return;

    pregunta.procesando = true;
    pregunta.error = '';
    try {
      const respuesta = await onAnswer({ appearanceId: pregunta.pregunta.id, optionId });
      if (pendiente?.id !== pregunta.id) return;
      if (pregunta.oculta) {
        cerrarPregunta(true);
        return;
      }
      pregunta.resultado = respuesta;
      temporizador = setTimeout(() => cerrarPregunta(true), 2600);
    } catch {
      if (pendiente?.id === pregunta.id) pregunta.error = 'No se pudo enviar la respuesta. Puedes intentarlo otra vez.';
    } finally {
      pregunta.procesando = false;
    }
  }

  function deslizar(boton, configuracion) {
    let inicio;
    function bajar(event) {
      if (event.pointerType !== 'touch') return;
      inicio = event;
      boton.setPointerCapture?.(event.pointerId);
    }
    function subir(event) {
      if (inicio?.pointerId !== event.pointerId) return;
      const movido = gestoDePregunta(
        configuracion.modo,
        configuracion.operacion,
        event.clientX - inicio.clientX,
        event.clientY - inicio.clientY,
      );
      inicio = null;
      if (movido) configuracion.activar();
    }
    function cancelar() {
      inicio = null;
    }
    boton.addEventListener('pointerdown', bajar);
    boton.addEventListener('pointerup', subir);
    boton.addEventListener('pointercancel', cancelar);
    return {
      update(valor) {
        configuracion = valor;
      },
      destroy() {
        boton.removeEventListener('pointerdown', bajar);
        boton.removeEventListener('pointerup', subir);
        boton.removeEventListener('pointercancel', cancelar);
      },
    };
  }

  function medirEspacio() {
    if (!reproductor) return;
    ancho = reproductor.clientWidth || window.innerWidth;
    alto = window.innerHeight;
  }

  function desbloquearOrientacion() {
    if (orientacionBloqueada) window.screen.orientation?.unlock?.();
    orientacionBloqueada = false;
  }

  function verificarCompleta() {
    const elemento = document.fullscreenElement ?? document.webkitFullscreenElement;
    completaPropia = elemento === reproductor;
    completaNativa = elemento === medio || enNativaWebkit;

    if (!completaPropia) desbloquearOrientacion();
    medirEspacio();
  }

  function comunicarGiroManual() {
    const horizontal = proporcion >= 1;
    if (horizontal !== (ancho >= alto)) {
      aviso = horizontal ? 'Puedes girar el dispositivo para verlo en horizontal.' :
        'Puedes girar el dispositivo para verlo en vertical.';
    }
  }

  async function cambiarPantallaCompleta() {
    aviso = '';
    try {
      if (completaPropia) {
        const salir = document.exitFullscreen ?? document.webkitExitFullscreen;
        await salir.call(document);
        return;
      }

      const entrar = reproductor.requestFullscreen ?? reproductor.webkitRequestFullscreen;
      if (entrar) {
        try {
          await entrar.call(reproductor);
          verificarCompleta();
          if (window.screen.orientation?.lock && completaPropia) {
            try {
              await window.screen.orientation.lock(proporcion >= 1 ? 'landscape' : 'portrait');
              orientacionBloqueada = true;
              if (!completaPropia) desbloquearOrientacion();
            } catch {
              comunicarGiroManual();
            }
          } else comunicarGiroManual();
          return;
        } catch {
          // La pantalla completa nativa sigue disponible en navegadores móviles.
        }
      }

      const entrarNativa = medio.webkitEnterFullscreen ?? medio.requestFullscreen;
      if (entrarNativa) {
        await entrarNativa.call(medio);
        return;
      }
      comunicarGiroManual();
    } catch {
      comunicarGiroManual();
    }
  }

  function entrarNativaWebkit() {
    enNativaWebkit = true;
    verificarCompleta();
  }

  function salirNativaWebkit() {
    enNativaWebkit = false;
    verificarCompleta();
  }

  function falloMedio() {
    muestra = null;
    errorMedio = true;
    cargando = false;
  }

  function reintentarMedio() {
    posicionAlReintentar = medioPreparado ? medio.currentTime : progress.resumeSeconds;
    medioPreparado = false;
    medio.load();
    medio.focus();
  }

  onMount(() => {
    montado = true;
    medirEstancia();
    medirEspacio();
    if (medio?.error) falloMedio();
    else if (medio?.readyState >= 1) alCargarMetadatos();
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(medirEspacio) : null;
    resize?.observe(reproductor);

    function alSalir() {
      observar(true);
      guardarAvance(true);
    }
    function alOcultarPagina() {
      medirEstancia();
      if (document.hidden) alSalir();
    }
    function alPulsarEscape(event) {
      if (event.key === 'Escape' && pendiente && !pendiente.oculta && zonaPregunta?.contains(document.activeElement)) {
        event.preventDefault();
        ocultarPregunta();
      }
    }

    window.addEventListener('resize', medirEspacio);
    window.addEventListener('pagehide', alSalir);
    window.addEventListener('keydown', alPulsarEscape);
    document.addEventListener('visibilitychange', alOcultarPagina);
    document.addEventListener('fullscreenchange', verificarCompleta);
    document.addEventListener('webkitfullscreenchange', verificarCompleta);

    return () => {
      alSalir();
      montado = false;
      clearTimeout(temporizador);
      desbloquearOrientacion();
      resize?.disconnect();
      window.removeEventListener('resize', medirEspacio);
      window.removeEventListener('pagehide', alSalir);
      window.removeEventListener('keydown', alPulsarEscape);
      document.removeEventListener('visibilitychange', alOcultarPagina);
      document.removeEventListener('fullscreenchange', verificarCompleta);
      document.removeEventListener('webkitfullscreenchange', verificarCompleta);
    };
  });
</script>

<section
  class="reproductor"
  aria-label="Reproductor de vídeo"
  data-disposicion={modo}
  class:completa={completaPropia}
  class:nativa={completaNativa}
  class:conPreguntas={questions.length > 0}
  style:--proporcion={proporcion}
  bind:this={reproductor}
>
  <div class="escenario">
    {#key video.id}
      <!-- svelte-ignore a11y_media_has_caption (los clips del seed se ofrecen con atribución; se admiten pistas verificadas) -->
      <video
        bind:this={medio}
        controls
        playsinline
        preload="metadata"
        aria-label={video.title}
        onloadstart={() => { cargando = true; errorMedio = false; }}
        onloadedmetadata={alCargarMetadatos}
        oncanplay={() => cargando = false}
        onwaiting={() => { cargando = true; muestra = null; }}
        onplaying={alReproducir}
        ontimeupdate={alAvanzar}
        onpause={alPausar}
        onseeking={alBuscar}
        onseeked={alAcabarBusqueda}
        onratechange={alCambiarVelocidad}
        onended={alTerminar}
        onerror={falloMedio}
        onwebkitbeginfullscreen={entrarNativaWebkit}
        onwebkitendfullscreen={salirNativaWebkit}
      >
        <source src={video.src} type={video.mime} onerror={falloMedio} />
        {#if video.captions}
          <track kind="captions" srclang="es" label="Español" src={video.captions} />
        {/if}
        Tu navegador no puede reproducir este vídeo.
      </video>
    {/key}

    {#if errorMedio}
      <div class="medio-mensaje">
        <div role="alert">El vídeo no se ha podido cargar.</div>
        <button type="button" onclick={reintentarMedio}>Reintentar reproducción</button>
      </div>
    {:else if cargando}
      <div class="medio-mensaje cargando" role="status">Cargando vídeo…</div>
    {/if}
  </div>

  <div class="detalles">
    <h1>{video.title}</h1>
    <p class="atribucion">
      {video.creator} · <a href={video.sourceUrl} target="_blank" rel="noopener noreferrer">Ficha original</a>
      · <a href={video.licenseUrl} target="_blank" rel="noopener noreferrer">{video.license}</a>
    </p>

    <div class="acciones">
      <button type="button" class:visto aria-pressed={visto} disabled={guardandoVisto} onclick={cambiarVisto}>
        {visto ? 'Desmarcar visto' : 'Marcar como visto'}
      </button>
      <button
        type="button"
        aria-pressed={preferenciaActiva}
        bind:this={botonPreferencia}
        disabled={guardandoPreferencia}
        onclick={cambiarPreferencia}
      >Preguntas {preferenciaActiva ? 'activadas' : 'desactivadas'}</button>
      <button type="button" onclick={cambiarPantallaCompleta}>
        {completaPropia ? 'Salir de pantalla completa' : 'Pantalla completa'}
      </button>
    </div>

    {#if visto}
      <p class="guardado estado-visto" role="status">Visto{origenVisto === 'automatic' ? ' al completar la reproducción' : ''}</p>
    {/if}
    {#if errorAvance}
      <div class="problema" role="alert">
        No se pudo guardar el último avance.
        <button type="button" onclick={() => guardarAvance(true)}>Reintentar guardado</button>
      </div>
    {/if}
    {#if aviso}
      <p class="guardado" role="status">{aviso}</p>
    {/if}
  </div>

  <div class="zona-pregunta" bind:this={zonaPregunta}>
    {#if pendiente?.pregunta && preferenciaActiva && !suspendida}
      {#if pendiente.oculta}
        <button
          type="button"
          class="recuperar"
          bind:this={botonRecuperar}
          use:deslizar={{ modo, operacion: 'recuperar', activar: recuperarPregunta }}
          onclick={recuperarPregunta}
        >Recuperar pregunta</button>
      {:else}
        <aside class="pregunta" aria-label="Pregunta de atención">
          <div class="pregunta-cabecera">
            <span>Pregunta voluntaria</span>
            <button
              type="button"
              bind:this={botonOcultar}
              use:deslizar={{ modo, operacion: 'ocultar', activar: ocultarPregunta }}
              onclick={ocultarPregunta}
            >{pendiente.resultado ? 'Cerrar' : 'Ocultar'}</button>
          </div>

          <p class="enunciado">{pendiente.pregunta.prompt}</p>
          {#if pendiente.resultado}
            <p class="respuesta" class:correcta={pendiente.resultado.correct} role="status">
              <strong>{pendiente.resultado.correct ? 'Respuesta correcta' : 'Respuesta incorrecta'}</strong>
              {pendiente.resultado.feedback}
              {#if pendiente.resultado.points}<span>+1 punto de reputación</span>{/if}
            </p>
          {:else}
            <div class="opciones">
              {#each pendiente.pregunta.options as opcion (opcion.id)}
                <button type="button" disabled={pendiente.procesando} onclick={() => responder(opcion.id)}>
                  {opcion.text}
                </button>
              {/each}
            </div>
            {#if pendiente.error}<p class="problema" role="alert">{pendiente.error}</p>{/if}
            <div class="pie-pregunta">
              <span>Sin penalización</span>
              <button type="button" onclick={() => cerrarPregunta(true)}>Ignorar</button>
            </div>
          {/if}
        </aside>
      {/if}
    {/if}
  </div>
</section>

<style>
  .reproductor {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'video' 'detalles' 'pregunta';
    align-content: start;
    gap: 1rem;
    inline-size: 100%;
    color: var(--text, #333);
    --alto-video: min(76vh, 800px);
    --margen-controles: 4.5rem;
  }

  .escenario {
    grid-area: video;
    position: relative;
    align-self: start;
    inline-size: 100%;
    aspect-ratio: var(--proporcion);
    max-block-size: var(--alto-video);
    min-block-size: 8rem;
    overflow: hidden;
    border-radius: 10px;
    background: var(--brand-black, #141414);
    outline: 1px solid var(--border, #e5e7eb);
    outline-offset: -1px;
  }

  video {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: contain;
    color-scheme: dark;
  }

  .detalles {
    grid-area: detalles;
    min-inline-size: 0;
  }

  h1 {
    margin: 0;
    font-size: clamp(1.25rem, 3.5vw, 1.75rem);
    overflow-wrap: anywhere;
  }

  .atribucion,
  .guardado {
    margin: 0.45rem 0;
    font-size: 0.875rem;
    line-height: 1.5;
  }

  .atribucion {
    color: var(--muted, #4d4d4d);
  }

  .atribucion a {
    color: var(--primary, #bc1227);
    text-decoration: underline;
    text-underline-offset: 0.14em;
  }

  .acciones,
  .pregunta-cabecera,
  .pie-pregunta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  button {
    min-block-size: 44px;
    min-inline-size: 44px;
    padding: 0.46rem 0.72rem;
    border: 1px solid var(--control-border, #77777f);
    border-radius: 8px;
    background: var(--surface, #fff);
    color: var(--text, #333);
    font: inherit;
    font-weight: 600;
    text-align: center;
    cursor: pointer;
  }

  button:hover:not(:disabled) {
    background: var(--primary-soft, #fff0f0);
  }

  button:focus-visible,
  a:focus-visible {
    outline: 3px solid var(--focus, #bc1227);
    outline-offset: 2px;
  }

  video:focus-visible {
    outline: 3px solid #fff;
    outline-offset: -3px;
  }

  button:disabled {
    opacity: 0.66;
    cursor: wait;
  }

  .acciones {
    margin-top: 0.85rem;
  }

  .visto,
  .visto:hover:not(:disabled) {
    background: var(--success-soft, #c5ffc8);
    color: var(--success-ink, #002109);
    border-color: var(--success, #006e2d);
  }

  .zona-pregunta {
    grid-area: pregunta;
    min-inline-size: 0;
    align-self: start;
  }

  .conPreguntas[data-disposicion='debajo'] .zona-pregunta {
    block-size: min(20rem, 55vh);
    overflow: auto;
  }

  [data-disposicion='lateral'] {
    grid-template-columns: minmax(0, 1fr) clamp(224px, 32%, 352px);
    grid-template-areas: 'video pregunta' 'detalles pregunta';
  }

  [data-disposicion='lateral'] .zona-pregunta {
    max-block-size: var(--alto-video);
    overflow: auto;
  }

  :is([data-disposicion='derecha'], [data-disposicion='inferior']) {
    grid-template-areas: 'video' 'detalles';
  }

  :is([data-disposicion='derecha'], [data-disposicion='inferior']) .zona-pregunta {
    /* Sobre la imagen, las superficies y los controles tienen su propia paleta. */
    color-scheme: light;
    --surface: #fff;
    --surface-container: #fff;
    --text: #333;
    --muted: #4d4d4d;
    --border: #c8c6c5;
    --control-border: #666;
    --primary-soft: #fff0f0;
    --focus: #bc1227;
    --success-soft: #c5ffc8;
    --success-ink: #002109;
    --error-soft: #ffedea;
    --error-ink: #410002;
    --card-shadow: 0 2px 8px rgb(0 0 0 / 8%);
    position: absolute;
    grid-area: video;
    inset: 0.75rem 0.75rem var(--margen-controles);
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-self: stretch;
    align-items: end;
    pointer-events: none;
  }

  [data-disposicion='inferior'] .zona-pregunta {
    justify-content: end;
    align-items: stretch;
  }

  [data-disposicion='derecha'] .zona-pregunta > * {
    max-inline-size: min(100%, 21rem);
  }

  [data-disposicion='inferior'] .recuperar {
    align-self: end;
  }

  .nativa .zona-pregunta,
  [data-disposicion='sin-espacio'] .zona-pregunta {
    display: none;
  }

  .pregunta,
  .recuperar {
    pointer-events: auto;
  }

  .pregunta {
    box-sizing: border-box;
    inline-size: 100%;
    min-block-size: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: 0.9rem;
    border: 1px solid var(--border, #e5e7eb);
    border-radius: 10px;
    background: var(--surface, #fff);
    color: var(--text, #333);
    box-shadow: var(--card-shadow, 0 2px 8px rgb(0 0 0 / 6%));
    overflow-wrap: anywhere;
  }

  :is([data-disposicion='derecha'], [data-disposicion='inferior']) .pregunta {
    background: rgb(255 255 255 / 80%);
  }

  .pregunta-cabecera,
  .pie-pregunta {
    justify-content: space-between;
    font-size: 0.875rem;
    color: var(--muted, #4d4d4d);
  }

  [data-disposicion='derecha'] :is(.pregunta-cabecera button, .recuperar) {
    touch-action: pan-y;
  }

  [data-disposicion='inferior'] :is(.pregunta-cabecera button, .recuperar) {
    touch-action: pan-x;
  }

  .enunciado {
    margin: 0.45rem 0 0.7rem;
    font-weight: 700;
    line-height: 1.4;
  }

  .opciones {
    display: grid;
    gap: 0.45rem;
  }

  .opciones button {
    background: var(--surface-container, #f3f0ef);
    text-align: start;
    font-size: 0.9375rem;
    font-weight: 500;
    line-height: 1.4;
  }

  .pie-pregunta {
    margin-top: 0.55rem;
  }

  .respuesta,
  .problema {
    padding: 0.65rem;
    border-radius: 8px;
    background: var(--error-soft, #ffedea);
    color: var(--error-ink, #410002);
  }

  .respuesta.correcta {
    background: var(--success-soft, #c5ffc8);
    color: var(--success-ink, #002109);
  }

  .respuesta strong {
    display: block;
    margin-bottom: 0.3rem;
  }

  .medio-mensaje {
    position: absolute;
    inset: 0 0 var(--margen-controles);
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    padding: 1rem;
    text-align: center;
    background: rgb(20 20 20 / 70%);
    color: #fff;
    --focus: #fff;
  }

  .cargando {
    pointer-events: none;
  }

  .completa {
    box-sizing: border-box;
    grid-template-areas: 'detalles' 'video' 'pregunta';
    gap: 0.5rem;
    padding: max(0.35rem, env(safe-area-inset-top)) max(0.6rem, env(safe-area-inset-right))
      max(0.5rem, env(safe-area-inset-bottom)) max(0.6rem, env(safe-area-inset-left));
    overflow: auto;
    color: #fff;
    background: var(--brand-black, #141414);
    --alto-video: calc(100vh - 80px);
  }

  .completa[data-disposicion='lateral'] {
    grid-template-areas: 'detalles detalles' 'video pregunta';
  }

  .completa[data-disposicion='debajo'] {
    --alto-video: min(52vh, 800px);
  }

  .completa :is(.detalles h1, .atribucion, .estado-visto) {
    display: none;
  }

  .completa .acciones {
    margin-top: 0;
  }

  .completa .zona-pregunta {
    min-block-size: 0;
  }

  @supports (height: 100dvh) {
    .completa {
      --alto-video: calc(100dvh - 80px);
    }
  }
</style>
