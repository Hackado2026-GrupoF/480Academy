const ANCHO_LATERAL_MINIMO = 224;
const SEPARACION_LATERAL = 16;

export function disposicion(ancho, alto, proporcion, completa = false) {
  const apaisada = ancho >= alto;
  if (proporcion >= 1) return apaisada ? 'derecha' : 'debajo';
  if (!apaisada) return 'inferior';

  const alturaVideo = completa ? alto - 80 : Math.min(alto * 0.76, 800);
  const anchoVideo = Math.max(140, alturaVideo * proporcion);
  const anchoLateral = Math.max(ANCHO_LATERAL_MINIMO, Math.min(ancho * 0.32, 352));
  return ancho >= anchoVideo + anchoLateral + SEPARACION_LATERAL ? 'lateral' : 'sin-espacio';
}

export function posicionReanudada(posicion, duracion) {
  return Number.isFinite(posicion) && posicion > 0 && posicion < duracion ? posicion : 0;
}

export function intervaloObservado(anterior, actual, velocidad = 1) {
  if (!anterior) return null;
  const recorrido = actual.segundos - anterior.segundos;
  const transcurrido = (actual.instante - anterior.instante) / 1000;

  // La tolerancia absorbe la granularidad del reloj multimedia.
  if (transcurrido <= 0 || recorrido <= 0 || recorrido > transcurrido * velocidad + 0.25) {
    return null;
  }
  return [anterior.segundos, actual.segundos];
}

export function unirIntervalos(intervalos) {
  const resultado = [];
  for (const [inicio, fin] of [...intervalos].sort(([primero], [segundo]) => primero - segundo)) {
    const ultimo = resultado.at(-1);
    if (ultimo && inicio <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], fin);
    else resultado.push([inicio, fin]);
  }
  return resultado;
}

export function preguntaAlAvanzar(preguntas, [inicio, fin], azar = Math.random) {
  let punto = -Infinity;
  let banco = [];
  for (const pregunta of preguntas) {
    const { atSeconds, everySeconds, untilSeconds = Infinity } = pregunta;
    if (atSeconds > fin || (everySeconds && atSeconds >= untilSeconds)) continue;
    const ultima = everySeconds
      ? Math.min(Math.floor((fin - atSeconds) / everySeconds), Math.ceil((untilSeconds - atSeconds) / everySeconds) - 1)
      : 0;
    const instante = ultima ? atSeconds + ultima * everySeconds : atSeconds;
    const alEmpezar = instante === 0 && inicio === 0;
    if ((!alEmpezar && instante <= inicio) || instante >= untilSeconds || instante < punto) continue;
    if (instante > punto) {
      punto = instante;
      banco = [];
    }
    banco.push(pregunta);
  }

  return banco[Math.floor(azar() * banco.length)] ?? null;
}

export function gestoDePregunta(modo, operacion, dx, dy) {
  if (modo !== 'derecha' && modo !== 'inferior') return false;
  const principal = modo === 'derecha' ? dx : dy;
  const cruzado = modo === 'derecha' ? dy : dx;
  const sentido = operacion === 'ocultar' ? 1 : -1;
  return principal * sentido >= 48 && Math.abs(principal) > 1.25 * Math.abs(cruzado);
}
