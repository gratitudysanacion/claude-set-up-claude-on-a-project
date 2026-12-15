'use strict';
// Prueba de extremo a extremo (Chromium real) del aviso de respaldo del Gestor en el módulo Usuarios.
// Datos ficticios, carpetas y usuarios temporales; no toca ningún dato real.
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = path.join(__dirname, process.env.CODIGO || '../asistente-v2');
const { crearServidor } = require(path.join(base, 'src/server'));
const { crearAuth, crearRegistroUsuario } = require(path.join(base, 'src/auth'));
const { crearGuardado, leerUsuarios } = require(path.join(base, 'src/usuarios-archivo'));
const { crearLimites } = require(path.join(base, 'src/limites'));
const { crearCatalogo } = require(path.join(base, 'src/catalogo'));
const { crearEstadoRespaldo } = require(path.join(base, 'src/estado-respaldo'));
const { productos, campana } = require(path.join(base, 'test/fixtures'));
const CLAVE = 'clave-de-prueba-123';
const AHORA = Date.parse('2026-12-15T12:00:00Z');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-respaldo-'));
  const carpeta = path.join(dir, 'respaldos');
  fs.mkdirSync(carpeta);
  const ruta = path.join(dir, 'usuarios.json');
  const reg = await crearRegistroUsuario(CLAVE);
  fs.writeFileSync(ruta, JSON.stringify({ usuarios: { jefa: { ...reg, modulos: ['sales'], rol: 'admin' }, ana: { ...reg, modulos: ['sales'] } } }), { mode: 0o600 });
  const { usuarios, resto } = leerUsuarios(ruta);
  const servidor = crearServidor({
    auth: crearAuth({ usuarios, guardar: crearGuardado(ruta, resto) }), limites: crearLimites({ porMinuto: 60, porDia: 500 }),
    catalogo: crearCatalogo({ productos, campana, hoy: () => '2026-10-27' }),
    responderes: { sales: async () => ({ respuesta: 'x', advertencias: [], uso: {} }) },
    estadoRespaldo: crearEstadoRespaldo({ carpeta, configuradaExplicita: true, ahora: () => AHORA }),
    publicDir: path.join(base, 'public'), log: () => {}
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${servidor.address().port}`;
  const navegador = await chromium.launch();
  const problemas = [];
  const ok = n => console.log('OK  ', n);
  const abrirUsuarios = async usuario => {
    const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => problemas.push('pageerror: ' + e.message));
    await p.goto(url);
    await p.click('.card[data-module="sales"]');
    await p.waitForSelector('#login-form:not(.hidden)');
    await p.fill('#login-user', usuario); await p.fill('#login-pass', CLAVE); await p.click('#login-submit');
    await p.waitForSelector('#chat-area:not(.hidden)');
    return { ctx, p };
  };
  const verUsuarios = async p => { await p.click('#nav-users'); await p.waitForSelector('#us-lista tr[data-usuario="ana"]'); await p.waitForTimeout(150); };
  const sinBasura = async p => { const t = await p.locator('#users-area').innerText(); assert.ok(!/\bnull\b|\bundefined\b|NaN/.test(t), 'texto basura: ' + t); };
  const recargarUsuarios = async p => { await p.reload(); await p.waitForSelector('#login-form, #chat-area'); };

  // 1) Respaldo viejo: alerta visible
  fs.writeFileSync(path.join(carpeta, 'gestor-20261212-080000.db'), 'x');
  let a = await abrirUsuarios('jefa'); await verUsuarios(a.p);
  assert.ok(await a.p.isVisible('#us-respaldo'));
  assert.match(await a.p.textContent('#us-respaldo'), /Atención.*76 horas.*26 h/);
  assert.ok((await a.p.getAttribute('#us-respaldo', 'class')).includes('error'));
  await sinBasura(a.p);
  ok('respaldo de 76 h: aviso de atención visible, con horas y límite');

  // 2) Respaldo reciente: línea informativa sin alerta (al volver a abrir el módulo)
  fs.writeFileSync(path.join(carpeta, 'gestor-20261215-080000.db'), 'x');
  await a.p.click('.card[data-module="sales"], #nav-sales').catch(() => {});
  await a.ctx.close();
  a = await abrirUsuarios('jefa'); await verUsuarios(a.p);
  assert.match(await a.p.textContent('#us-respaldo'), /Último respaldo del Gestor.*hace 4 h/);
  assert.ok((await a.p.getAttribute('#us-respaldo', 'class')).includes('ok'));
  assert.ok(!(await a.p.getAttribute('#us-respaldo', 'class')).includes('error'));
  await sinBasura(a.p);
  ok('respaldo de 4 h: línea informativa sin alerta');
  await a.ctx.close();

  // 3) Carpeta vacía: alerta
  for (const f of fs.readdirSync(carpeta)) fs.unlinkSync(path.join(carpeta, f));
  a = await abrirUsuarios('jefa'); await verUsuarios(a.p);
  assert.match(await a.p.textContent('#us-respaldo'), /no hay ningún respaldo/);
  await sinBasura(a.p);
  ok('carpeta sin copias: aviso de atención');
  await a.ctx.close();

  // 4) Usuaria no administradora: no ve el menú ni el aviso, y la API le responde 403
  const u = await abrirUsuarios('ana');
  assert.ok(!(await u.p.isVisible('#nav-users')));
  const estado = await u.p.evaluate(async () => (await fetch('/api/admin/respaldo')).status);
  assert.equal(estado, 403);
  assert.equal(await u.p.locator('#us-respaldo').count(), 0);
  ok('usuaria sin rol de administradora: sin menú, sin aviso y 403 en la API');
  await u.ctx.close();

  await navegador.close();
  await new Promise(r => servidor.close(r));
  fs.rmSync(dir, { recursive: true, force: true });
  assert.deepEqual(problemas, [], 'errores de consola o de página: ' + problemas.join(' | '));
  ok('sin errores de página');
})().catch(e => { console.error('FALLO', e); process.exit(1); });
