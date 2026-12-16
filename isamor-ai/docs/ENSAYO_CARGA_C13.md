# ISAMOR AI – Ensayo de carga del catálogo C13 2026 (versión 2)
## 16 de diciembre de 2026 · Estado: **ENSAYO APROBABLE; no se escribió nada en producción ni en el repositorio de datos**

> No contiene claves ni valores de variables de entorno. Procedimiento: `GUIA_CARGA_CAMPANA.md`. Sustituye a la versión 1 (15 dic).

## 1. Resumen ejecutivo

Con las decisiones de Cris, el ensayo completo **sale limpio**: 496 productos, 0 anomalías y `promocion_no_coincide` = 0. La conversión usa el Excel original (huella `a7a68d0a…`, sin editar), 10 aprobaciones por código comprobadas por Cris contra el PDF y el archivo `deploy/c13-correcciones.json`. **Falta tu frase de autorización explícita para la carga real.**

| Dato | Valor |
|---|---|
| Campaña | `C13 2026`, del 2026-12-05 al 2026-12-30 (ambos extremos inclusivos), `--modo reemplazar` (el inicio ya pasó; `programar` lo rechaza) |
| **Total esperado (`--esperados`)** | **496** (468 con precio y 31 sin precio, más los productos del set) |
| Filas «Revisar» admitidas | 10, todas por código y comprobadas por Cris: 785, 786, 787, 788, 789, 6326 (pág. 51, solo P. Normal $110.000), 203 (pág. 126, oferta $165.000, normal $254.000; «254,000» es errata del PDF) y 782, 783, 784 (pág. 68) |
| Correcciones | 3 aplicadas (782, 783, 784: oferta $34.000, normal $62.000, «Oferta de lanzamiento 45% dscto.; $34.000 c/u», igual que 6044 a 6047) y 4 filas omitidas (la fila 2 sin código de la pág. 3, y las 3 entradas duplicadas `p782_2`, `p783_2`, `p784_2` de la hoja «Sin precio») |
| Neceser 60127 (pág. 147) | $45.000, compra especial: sin corrección; lo resuelve la regla nueva |

## 2. Resultado del ensayo (`cargar-campana.js` sin `--aplicar`)

| Medida | Resultado |
|---|---|
| Productos en el origen | 496 · todos `pendiente_revision` |
| Anomalías (sin id, repetido, sin nombre, precio no numérico o negativo) | **0** |
| **`promocion_no_coincide`** | **0** (antes 1: el neceser 60127) |
| 2 x 1 deducidos / sin deducir | 53 / 0 |
| Obsequios | 12 |
| Compras especiales | 3 (60124, 60100, 60127) |
| Solo oferta | 5 (60121, 60124, 60099, 60100, 60127) |
| Solo dentro de un set | 3 (componentes de la pág. 147) |
| Sin ningún precio | 16 («Por confirmar»; ver punto 3) |
| Pruebas negativas | `--esperados 500` aborta sin escribir; `programar` se rechaza por fecha; directorio de datos del ensayo: 0 archivos escritos |

## 3. Para revisar con calma (no bloquean)

1. **Pág. 65, set y componentes:** 4681, 5488, 5489, 5490, 5491 y 6249 tienen dos entradas cada uno: el **set** a $58.000 (normal $116.000; 27.000 + 31.000 = 58.000, coherente) y el **componente** «Por confirmar; se vende dentro del set». Son productos distintos y no se tocaron; el asistente dirá que el componente no tiene precio individual propio. Cris decide si quiere omitir los componentes.
2. **«Por confirmar» (16):** Mango Tonic (pág. 26), Esmalte 5 tonos festivos (pág. 51), Base antiedad con resveratrol (pág. 54), Total Block SPF 100 Barra (pág. 102), Esmalte genérico (pág. 73), Bolsa de regalo mencionada en pág. 3 (pág. 77), Mix & Chic Azúcar Exfoliante (pág. 114), 3 componentes de la pág. 147 y los del punto 1. Por defecto el asistente dice «no tengo ese dato».

## 4. Cambios de código que acompañan al C13 (en la rama, **no en producción**)

| Cambio | Detalle | Pruebas |
|---|---|---|
| Regla «por la compra de» (`src/reglas.js`) | El importe precedido de «por la compra de» o «por compra de» se clasifica como `condicion`, no como oferta. Sigue permitido en el verificador de importes | `test/condicion-compra.test.js` (6) |
| Conversor (`scripts/xlsx-a-consolidado.js`) | Las correcciones pueden dar precio a una fila «sin ningún precio» y omitir filas sin código con `filaN` | 4 nuevas en `test/xlsx.test.js` |
| Suite completa | **337 pruebas aprobadas, 0 fallos** (310 al inicio de esta tarea) | 14 de 14 roturas intencionales detectadas entre este cambio y la alerta de respaldo |

**Dependencia con producción:** el servidor de producción usa `reglas.js` al responder. Sin el código nuevo, el neceser 60127 mostraría el aviso conservador «el texto y el precio no coinciden; confirma antes de ofrecerlo». Los datos del C13 se cargan igual.

## 5. Plan de carga propuesto (cada paso con tu frase de autorización)

| # | Paso | Cómo |
|---|---|---|
| 1 | **Actualizar el código** (alerta de respaldo, regla de compra y conversor) | `deploy/actualizar.sh`: huella de `server.js` esperada, pruebas, respaldo completo, sin tocar `.env`, usuarios, catálogo ni campaña |
| 2 | **Subir y verificar el Excel y las correcciones** | `scp` y comparación de huella `a7a68d0a…` |
| 3 | **Convertir y repetir este ensayo en el servidor** | Mismos parámetros; el resultado debe ser idéntico (496, 0 anomalías, `promocion_no_coincide` = 0) |
| 4 | **Carga real** | `cargar-campana.js ... --modo reemplazar --aplicar` y reinicio del asistente |
| 5 | **Verificación** | Banner «C13 2026» con fechas, tres consultas reales (un producto normal, un 2 x 1 y un obsequio), los tonos 782 a 784 a $34.000 y el neceser 60127 |

**Alternativa (más rápida, con una advertencia):** saltar el paso 1 y cargar el C13 con el código actual. El catálogo queda cargado hoy; solo el neceser 60127 muestra el aviso conservador hasta actualizar el código.

## 6. Plan de reversión

| Qué cambia | Cómo se revierte |
|---|---|
| Código (paso 1) | `deploy/revertir-actualizacion.sh`, desde el respaldo completo que crea `actualizar.sh` |
| Campaña (paso 4) | `--aplicar` guarda antes copia de `campana.json` y `catalogo_lectura.json` en `data/campanas-anteriores/AAAAMMDDHHMMSS-FECHA`; se restauran de ahí y se reinicia el asistente |
| Nada más | No toca `.env`, usuarios, Gestor, panel, Nginx ni cron |

Los comandos de reversión se entregan **en un mensaje aparte**, solo al autorizar. Si la carga saliera mal, el estado de partida es el de hoy: campaña C12 vencida, sin precios confirmados.

## 7. Riesgos

| Riesgo | Mitigación |
|---|---|
| Un precio mal leído llega a las clientas | Las 10 filas «Revisar» las comprobó Cris contra el PDF; el resto lo cubre el artefacto de precios y la auditoría |
| Los tonos 782 a 784 con precio equivocado | Confirmado por Cris en las páginas 68 y 69 (mismo producto que 6044 a 6047) |
| Cargar el C13 con código viejo | El efecto es solo el aviso en el neceser 60127 |
| 10 días de campaña ya transcurridos sin catálogo | Cargar cuanto antes |
