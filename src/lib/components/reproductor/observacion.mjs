const MAX_MEDICION_MS = 300_000;

export function crearObservacion() {
  let anterior;
  let visible = 0;
  let oculta = 0;
  let inactiva = 0;
  let pausas = 0;
  let saltos = 0;
  let repeticiones = 0;
  const velocidades = new Set();

  return {
    medir(ahora, paginaVisible, medioInactivo) {
      if (anterior) {
        const duracion = Math.max(0, ahora - anterior.ahora);
        if (anterior.paginaVisible) {
          visible = Math.min(MAX_MEDICION_MS, visible + duracion);
          if (anterior.medioInactivo) inactiva = Math.min(visible, inactiva + duracion);
        } else {
          oculta = Math.min(MAX_MEDICION_MS, oculta + duracion);
        }
      }
      anterior = { ahora, paginaVisible, medioInactivo };
    },
    registrarPausa() { pausas += 1; },
    registrarSalto() { saltos += 1; },
    registrarRepeticion() { repeticiones += 1; },
    registrarVelocidad(velocidad) {
      if (velocidad > 0 && velocidad <= 16 && velocidades.size < 12) velocidades.add(velocidad);
    },
    extraer(datos, nuevoId = () => crypto.randomUUID()) {
      if (!datos.started && !datos.ended && !datos.intervals.length &&
          !pausas && !saltos && !repeticiones && visible + oculta < 250) return null;

      const resumen = { ...datos, id: nuevoId(), pauses: pausas, seeks: saltos, replays: repeticiones,
        rates: [...velocidades], visibleSeconds: visible / 1000, hiddenSeconds: oculta / 1000,
        idleSeconds: inactiva / 1000 };
      visible = oculta = inactiva = 0;
      pausas = saltos = repeticiones = 0;
      velocidades.clear();
      return resumen;
    },
  };
}
