'use strict';
// Aviso de respaldo del Gestor: lee SOLO los nombres de archivo de la carpeta de respaldos (nunca abre las bases).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { crearEstadoRespaldo, UMBRAL_HORAS } = require('../src/estado-respaldo');

const AHORA = Date.parse('2026-12-15T12:00:00Z');
const conCarpeta = (archivos, prueba) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'respaldo-estado-'));
  for (const a of archivos) fs.writeFileSync(path.join(dir, a), 'contenido que nunca se debe leer');
  try { return prueba(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};
const estado = (carpeta, extra = {}) => crearEstadoRespaldo({ carpeta, ahora: () => AHORA, ...extra }).estado();

test('el umbral por defecto es de 26 horas', () => assert.equal(UMBRAL_HORAS, 26));

test('respaldo reciente (4 h): sin alerta', () => conCarpeta(['gestor-20261215-080000.db'], dir => {
  const e = estado(dir);
  assert.equal(e.nivel, 'ok');
  assert.equal(e.alerta, false);
  assert.equal(e.horas, 4);
  assert.equal(e.ultima, '2026-12-15T08:00:00.000Z');
  assert.equal(e.umbral_horas, 26);
}));

test('límite exacto: 26 h no alerta, 26 h y 1 minuto sí', () => {
  conCarpeta(['gestor-20261214-100000.db'], dir => { const e = estado(dir); assert.equal(e.horas, 26); assert.equal(e.alerta, false); });
  conCarpeta(['gestor-20261214-095900.db'], dir => { const e = estado(dir); assert.equal(e.alerta, true); assert.equal(e.nivel, 'atrasado'); });
});

test('usa la copia MÁS reciente aunque haya antiguas', () => conCarpeta(['gestor-20261201-080000.db', 'gestor-20261215-080000.db', 'gestor-20261210-080000.db'], dir => {
  const e = estado(dir);
  assert.equal(e.ultima, '2026-12-15T08:00:00.000Z');
  assert.equal(e.copias, 3);
  assert.equal(e.alerta, false);
}));

test('respaldo viejo (3 días): alerta con las horas', () => conCarpeta(['gestor-20261212-080000.db'], dir => {
  const e = estado(dir);
  assert.equal(e.alerta, true);
  assert.equal(e.nivel, 'atrasado');
  assert.equal(e.horas, 76);
}));

test('copias con sufijo numérico (mismo segundo) se reconocen', () => conCarpeta(['gestor-20261215-080000-1.db'], dir => assert.equal(estado(dir).nivel, 'ok')));

test('carpeta vacía o con archivos ajenos: alerta "sin_copias"', () => {
  conCarpeta([], dir => { const e = estado(dir); assert.equal(e.nivel, 'sin_copias'); assert.equal(e.alerta, true); assert.equal(e.ultima, null); });
  conCarpeta(['notas.txt', 'gestor-malo.db', '.respaldando-1.db', 'gestor-20261215-080000.db.tmp'], dir => assert.equal(estado(dir).nivel, 'sin_copias'));
});

test('un temporal a medias no cuenta como respaldo', () => conCarpeta(['.respaldando-99.db', 'gestor-20261212-080000.db'], dir => assert.equal(estado(dir).horas, 76)));

test('carpeta configurada que no existe: alerta "ilegible" (no se silencia)', () => {
  const e = estado(path.join(os.tmpdir(), 'no-existe-' + Date.now()), { configuradaExplicita: true });
  assert.equal(e.nivel, 'ilegible');
  assert.equal(e.alerta, true);
});

test('sin carpeta configurada: "no_configurado", sin alerta falsa', () => {
  const e = estado(null);
  assert.equal(e.nivel, 'no_configurado');
  assert.equal(e.alerta, false);
});

test('carpeta por defecto inexistente: "no_configurado" (ambientes sin respaldo no dan falsa alarma)', () => {
  const e = estado(path.join(os.tmpdir(), 'no-existe-' + Date.now()));
  assert.equal(e.nivel, 'no_configurado');
  assert.equal(e.alerta, false);
});

test('fecha del futuro (reloj desfasado): no se oculta una alerta; se marca como "ilegible"', () => conCarpeta(['gestor-20261216-080000.db'], dir => {
  const e = estado(dir);
  assert.equal(e.nivel, 'ilegible');
  assert.equal(e.alerta, true);
}));

test('fecha imposible en el nombre (mes 13) no cuenta', () => conCarpeta(['gestor-20261315-080000.db'], dir => assert.equal(estado(dir).nivel, 'sin_copias')));

test('la respuesta no expone rutas ni nombres de archivo', () => conCarpeta(['gestor-20261215-080000.db'], dir => {
  const texto = JSON.stringify(estado(dir));
  assert.ok(!texto.includes(dir));
  assert.ok(!texto.includes('gestor-2026'));
}));

test('umbral configurable y validado', () => {
  conCarpeta(['gestor-20261215-080000.db'], dir => assert.equal(estado(dir, { umbralHoras: 2 }).alerta, true));
  assert.throws(() => crearEstadoRespaldo({ carpeta: 'x', umbralHoras: 0 }));
  assert.throws(() => crearEstadoRespaldo({ carpeta: 'x', umbralHoras: 'abc' }));
});
