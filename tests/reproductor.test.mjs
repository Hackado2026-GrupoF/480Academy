import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  disposicion,
  gestoDePregunta,
  intervaloObservado,
  posicionReanudada,
  preguntaAlAvanzar,
  unirIntervalos,
} from '../src/lib/components/reproductor/reproduccion.mjs';

test('aplica las cuatro composiciones y suspende el lateral si no queda espacio', () => {
  assert.equal(disposicion(390, 844, 960 / 540), 'debajo');
  assert.equal(disposicion(960, 540, 960 / 540), 'derecha');
  assert.equal(disposicion(390, 844, 721 / 1184), 'inferior');
  assert.equal(disposicion(960, 540, 721 / 1184, true), 'lateral');
  assert.equal(disposicion(360, 350, 721 / 1184), 'sin-espacio');
});

test('reanuda una posición parcial y vuelve al inicio para repetir un vídeo completo', () => {
  assert.equal(posicionReanudada(8.25, 21.84), 8.25);
  for (const posicion of [undefined, NaN, -3, 21.84, 29]) {
    assert.equal(posicionReanudada(posicion, 21.84), 0);
  }
});

test('registra reproducción continua a velocidad variable y descarta saltos', () => {
  const previo = { segundos: 10, instante: 1000 };
  assert.deepEqual(intervaloObservado(previo, { segundos: 10.5, instante: 1250 }, 2), [10, 10.5]);
  assert.equal(intervaloObservado(previo, { segundos: 20, instante: 1250 }), null);
  assert.equal(intervaloObservado(previo, { segundos: 2, instante: 1250 }), null);
  assert.equal(intervaloObservado(previo, { segundos: 10, instante: 1250 }), null);
  assert.equal(intervaloObservado(null, { segundos: 10.5, instante: 1250 }), null);
});

test('une repeticiones sin cubrir huecos de búsqueda ni modificar los intervalos de origen', () => {
  const intervalos = Object.freeze([
    Object.freeze([8, 10]),
    Object.freeze([0, 2]),
    Object.freeze([1, 3]),
    Object.freeze([3, 4]),
  ]);
  assert.deepEqual(unirIntervalos(intervalos), [[0, 4], [8, 10]]);
});

test('elige del banco del punto más reciente y evita recuperar preguntas anteriores a la posición', () => {
  const preguntas = [{ id: 'a', atSeconds: 4 }, { id: 'b', atSeconds: 5 }, { id: 'c', atSeconds: 5 }];
  assert.equal(preguntaAlAvanzar(preguntas, [3, 5], () => 0)?.id, 'b');
  assert.equal(preguntaAlAvanzar(preguntas, [3, 5], () => 0.75)?.id, 'c');
  assert.equal(preguntaAlAvanzar(preguntas, [5, 8]), null);
});

test('reconoce solo gestos deliberados en la dirección de cada tarjeta superpuesta', () => {
  assert.equal(gestoDePregunta('derecha', 'ocultar', 68, 9), true);
  assert.equal(gestoDePregunta('derecha', 'recuperar', -68, 9), true);
  assert.equal(gestoDePregunta('inferior', 'ocultar', 9, 68), true);
  assert.equal(gestoDePregunta('inferior', 'recuperar', 9, -68), true);
  assert.equal(gestoDePregunta('derecha', 'ocultar', 75, 72), false);
  assert.equal(gestoDePregunta('inferior', 'ocultar', 9, 29), false);
  assert.equal(gestoDePregunta('debajo', 'ocultar', 9, 68), false);
});
