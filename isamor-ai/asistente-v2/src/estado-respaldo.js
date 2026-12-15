'use strict';
// Aviso de respaldo del Gestor para la administradora.
// Lee SOLO los NOMBRES de los archivos de la carpeta de respaldos (gestor-AAAAMMDD-HHMMSS.db, hora UTC): nunca abre las bases,
// no toca datos personales ni la llave, no escribe nada y no necesita credenciales. Tampoco expone rutas ni nombres hacia el navegador.
const fs = require('node:fs');

const UMBRAL_HORAS = 26; // respaldo diario (24 h) + 2 h de margen
const CARPETA_RESPALDO_POR_DEFECTO = '/opt/respaldos-yanbal/gestor';
const PATRON = /^gestor-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})(?:-\d+)?\.db$/; // mismo patrón que scripts/respaldar-gestor.js
const TOLERANCIA_RELOJ_MS = 5 * 60 * 1000;

// Devuelve el instante UTC (ms) del nombre o null si no es un respaldo válido (incluye fechas imposibles como el mes 13).
function instanteDeNombre(nombre) {
  const m = PATRON.exec(nombre);
  if (!m) return null;
  const [anio, mes, dia, h, mi, s] = m.slice(1).map(Number);
  const t = Date.UTC(anio, mes - 1, dia, h, mi, s);
  const d = new Date(t);
  const coincide = d.getUTCFullYear() === anio && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia && d.getUTCHours() === h && d.getUTCMinutes() === mi && d.getUTCSeconds() === s;
  return coincide ? t : null;
}

function crearNoConfigurado(umbral = UMBRAL_HORAS) {
  return { nivel: 'no_configurado', alerta: false, ultima: null, horas: null, copias: 0, umbral_horas: umbral };
}

// carpeta: ruta de los respaldos (null = sin configurar). configuradaExplicita: si la administradora/servidor la fijó a propósito,
// una carpeta inexistente es una alarma; si es solo la ruta por defecto, un ambiente sin respaldos (pruebas) no da falsa alarma.
function crearEstadoRespaldo({ carpeta = null, umbralHoras = UMBRAL_HORAS, configuradaExplicita = false, ahora = () => Date.now() } = {}) {
  if (typeof umbralHoras !== 'number' || !Number.isFinite(umbralHoras) || umbralHoras <= 0) throw new Error('El umbral de horas debe ser un número mayor que cero.');

  function estado() {
    if (!carpeta) return crearNoConfigurado(umbralHoras);
    let nombres;
    try { nombres = fs.readdirSync(carpeta); } catch (e) {
      if (e && e.code === 'ENOENT' && !configuradaExplicita) return crearNoConfigurado(umbralHoras);
      return { nivel: 'ilegible', alerta: true, ultima: null, horas: null, copias: 0, umbral_horas: umbralHoras };
    }
    const instantes = nombres.map(instanteDeNombre).filter(t => t !== null);
    if (!instantes.length) return { nivel: 'sin_copias', alerta: true, ultima: null, horas: null, copias: 0, umbral_horas: umbralHoras };
    const ultimo = Math.max(...instantes);
    const base = { ultima: new Date(ultimo).toISOString(), copias: instantes.length, umbral_horas: umbralHoras };
    const edadMs = ahora() - ultimo;
    // Una copia "del futuro" indica reloj desfasado: no se puede afirmar que el respaldo sea reciente.
    if (edadMs < -TOLERANCIA_RELOJ_MS) return { ...base, nivel: 'ilegible', alerta: true, horas: null };
    const horas = Math.max(0, Math.floor(edadMs / 3600000));
    const atrasado = edadMs > umbralHoras * 3600000;
    return { ...base, nivel: atrasado ? 'atrasado' : 'ok', alerta: atrasado, horas };
  }
  return { estado };
}

module.exports = { crearEstadoRespaldo, crearNoConfigurado, UMBRAL_HORAS, CARPETA_RESPALDO_POR_DEFECTO };
