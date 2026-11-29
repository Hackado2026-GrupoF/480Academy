import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { AVISO_CURSO_BLOQUEADO, ordenarLista, proyectarCatalogo } from '../src/lib/domain/catalogo.mjs';

const base = new URL('../', import.meta.url);
const fecha = '2026-11-28T09:00:00.000Z';

test('TASK-03 presenta los contratos de catálogo y curso', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(base),
    configFile: false,
    mode: 'production',
    plugins: [svelte({ configFile: false })],
    resolve: { alias: { $lib: fileURLToPath(new URL('src/lib', base)) } },
    ssr: { noExternal: ['svelte'] },
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  });
  t.after(() => vite.close());

  const { render } = await vite.ssrLoadModule('svelte/server');
  const { default: Catalogo } = await vite.ssrLoadModule('/src/lib/components/Catalogo.svelte');
  const { default: ListaUnidades } = await vite.ssrLoadModule('/src/lib/components/ListaUnidades.svelte');
  const { default: DetalleCurso } = await vite.ssrLoadModule('/src/lib/components/DetalleCurso.svelte');

  await t.test('V-03 conserva el orden de las cinco bandas y el bloqueo es un botón de aviso', () => {
    const cursos = [
      { id: 'bloqueado' },
      { id: 'visitado', hasReadGrant: true, visitedAt: fecha },
      { id: 'bienvenida', isWelcome: true },
      { id: 'edicion', mayEdit: true, publishedAt: null },
      { id: 'concedido', hasReadGrant: true },
    ];
    const titulos = {
      bloqueado: 'Curso restringido',
      visitado: 'Curso visitado',
      bienvenida: 'Bienvenida inicial',
      edicion: 'Curso en edición',
      concedido: 'Curso concedido',
    };
    const catalog = proyectarCatalogo(cursos.map((curso) => ({
      publishedAt: fecha, createdAt: fecha, visitedAt: null, ...curso,
    }))).map((curso) => ({ ...curso, title: titulos[curso.id] }));

    const { body } = render(Catalogo, { props: { catalog } });
    let anterior = -1;
    for (const id of ['edicion', 'bienvenida', 'visitado', 'concedido', 'bloqueado']) {
      const posicion = body.indexOf(titulos[id]);
      assert.ok(posicion > anterior, titulos[id] + ' mantiene su posición');
      anterior = posicion;
    }
    assert.match(body, /<button[^>]*aria-haspopup="dialog"/);
    assert.doesNotMatch(body, /href="\/cursos\/bloqueado"/);
    assert.ok(body.includes(AVISO_CURSO_BLOQUEADO));
    assert.doesNotMatch(body, /<h[2-6][^>]*>\s*(Edición|Disponible|Sin acceso)\s*<\/h[2-6]>/);
  });

  await t.test('V-03 usa los ordinales del servidor y conserva el visto en la misma lista', () => {
    const videos = [
      { id: 'uno', position: 1, title: 'Primer vídeo', seen: true },
      { id: 'dos', position: 2, title: 'Segundo vídeo', seen: false, lastStartedAt: fecha },
    ];
    const vista = (mode) => render(ListaUnidades, { props: {
      courseId: 'demo',
      items: ordenarLista(mode, videos).map((item) => ({
        ...item, kind: 'video', resumeSeconds: item.id === 'dos' ? 65 : 0,
      })),
    } }).body;

    const fijo = vista('fixed');
    assert.equal((fijo.match(/class="ordinal\b/g) ?? []).length, 2);
    assert.ok(fijo.indexOf('Primer vídeo') < fijo.indexOf('Segundo vídeo'));
    const adaptativo = vista('adaptive');
    assert.doesNotMatch(adaptativo, /class="ordinal\b/);
    assert.ok(adaptativo.indexOf('Segundo vídeo') < adaptativo.indexOf('Primer vídeo'));
    assert.match(adaptativo, /Retomar en 1:05/);
    assert.match(adaptativo, /Visto/);
    assert.match(adaptativo, /href="\/cursos\/demo\/videos\/dos"/);
  });

  await t.test('V-01 abre desde bienvenida el foro y expone el editor según el permiso entregado', () => {
    const course = {
      id: 'bienvenida', kind: 'welcome', title: 'Bienvenida', body: 'Presentación del curso',
      mode: 'fixed', mayEdit: false, items: [],
    };
    const lectura = render(DetalleCurso, { props: { course } }).body;
    assert.match(lectura, /Presentación del curso/);
    assert.match(lectura, /href="\/cursos\/bienvenida\/foro"/);
    assert.doesNotMatch(lectura, /href="\/cursos\/bienvenida\/editar"/);
    const edicion = render(DetalleCurso, { props: { course: { ...course, mayEdit: true } } }).body;
    assert.match(edicion, /href="\/cursos\/bienvenida\/editar"/);
  });
});
