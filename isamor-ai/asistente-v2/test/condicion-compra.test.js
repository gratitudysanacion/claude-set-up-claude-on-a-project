'use strict';
// Un importe precedido de "por la compra de" es una CONDICIÓN de compra (monto mínimo), no el precio de oferta.
// Caso real del C13: cód. 60127, oferta $45.000, "Compra especial; por la compra de $60.000 o más ..." marcaba "inconsistente".
const test = require('node:test');
const assert = require('node:assert/strict');
const { analizarPromocion, extraerImportes } = require('../src/reglas');
const { verificarRespuesta } = require('../src/verificador');

const NEC = 'Compra especial; por la compra de $60.000 o más en productos de la línea Yanbal Baby';

test('el monto mínimo de compra no se confunde con el precio de oferta (caso 60127)', () => {
  assert.equal(analizarPromocion(NEC, 45000).estado, 'no_aplica');
  assert.equal(analizarPromocion(NEC, 45000).motivo, 'sin_importe_de_oferta');
});

test('el importe de la condición se clasifica como "condicion" y sigue en la lista', () => {
  const im = extraerImportes(NEC);
  assert.deepEqual(im.map(i => [i.valor, i.tipo]), [[60000, 'condicion']]);
});

test('variantes: mayúsculas, "por compra de" y espacios', () => {
  assert.equal(extraerImportes('Obsequio POR LA COMPRA DE $120.000')[0].tipo, 'condicion');
  assert.equal(extraerImportes('Gratis por compra de $80.000')[0].tipo, 'condicion');
  assert.equal(extraerImportes('Gratis por  la   compra  de   $80.000')[0].tipo, 'condicion');
});

test('un precio de oferta real junto a la condición sigue verificándose', () => {
  const t = 'Oferta $45.000 c/u; por la compra de $60.000 o más';
  assert.equal(analizarPromocion(t, 45000).estado, 'ok');
  assert.equal(analizarPromocion(t, 50000).estado, 'inconsistente'); // un precio equivocado se sigue detectando
});

test('no cambia el comportamiento de los demás textos', () => {
  assert.equal(analizarPromocion('Oferta $48.500 c/u; 45% dscto.; ml a $64,67', 48500).estado, 'ok');
  assert.equal(analizarPromocion('Oferta $50.000 c/u', 48500).estado, 'inconsistente');
  assert.equal(extraerImportes('Compra especial; por la compra de 3 o más jabones').length, 0);
  assert.equal(extraerImportes('Oferta $30.000; compra de $60.000')[1].tipo, 'oferta'); // sin "por la": no es condición
});

test('el verificador de importes sigue aceptando el monto de la condición si el asistente lo cita', () => {
  const p = { id: 'p60127', precio_normal: null, precio_oferta: 45000, promocion: NEC };
  const r = verificarRespuesta('El neceser cuesta $45.000 y aplica con una compra de $60.000 o más en la línea Baby.', [{ productos: [p] }]);
  assert.equal(r.ok, true, JSON.stringify(r));
});
