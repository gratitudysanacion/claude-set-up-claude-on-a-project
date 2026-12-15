# ISAMOR AI – Ensayo de carga del catálogo C13 2026
## 15 de diciembre de 2026 · Estado: **ENSAYO (no se escribió nada, ni en producción ni en el repositorio)**

> No contiene claves ni valores de variables de entorno. Procedimiento: `GUIA_CARGA_CAMPANA.md`.

## 1. Resumen ejecutivo

**No se puede cargar el C13 todavía.** El conversor se detuvo (comportamiento correcto) por 11 filas «Revisar» y 4 problemas estructurales del Excel, que solo Cris puede resolver contra el PDF. Con una simulación en carpeta temporal, que excluye las filas problemáticas y no aprueba nada, la auditoría quedó casi limpia: `promocion_no_coincide` = 1 (debe ser 0).

| Dato | Valor |
|---|---|
| Archivo | `Catalogo_Yanbal_C13_2026_Precios.xlsx`, 38.746 bytes, huella `a7a68d0a…` (coincide con la informada por Cris) |
| Hojas | «Productos» 469 filas · «Sin precio» 89 filas (31 sin precio encontrado y 58 «precio normal no informado», ya incluidos en Productos) |
| Vigencia (según el PDF) | 2026-12-05 al 2026-12-30, ambos extremos inclusivos |
| Modo de carga | **`--modo reemplazar`**: la fecha de inicio ya pasó y `programar` la rechaza |
| Hoy | Hay 10 días de campaña sin catálogo cargado: el asistente no confirma precios |

## 2. Qué debe resolver Cris contra el PDF

| # | Filas | Qué muestra el Excel | Qué comprobar | Si es correcto |
|---|---|---|---|---|
| 1 | **Perlas Bronceadoras Golden Night** (cód. 785, 786, 787, 788, 789 y 6326), pág. 51 | Solo precio normal $110.000, «P. Normal», sin oferta | ¿La página solo informa $110.000 sin oferta? | Se aprueban por código: `--aprobar 785,786,787,788,789,6326` |
| 2 | **Jaque Parfum** (cód. 203), pág. 126 | Oferta $165.000, normal $254.000, «35 % dscto.»; el artefacto no encontró el normal en la página (aparece como «$254,000») | ¿Normal $254.000 y oferta $165.000? (35 % de descuento sobre 254.000 da 165.100, coherente) | `--aprobar 203` |
| 3 | **Labial Dúo Infinity Shine**, pág. 3, **sin código**, «Oferta; $34.000 c/u», «NUEVO; no se informa código» | El conversor lo rechaza: código vacío | ¿Qué códigos le corresponden? | Corrección manual |
| 4 | **Labial Dúo Infinity Shine** tonos Rojo Pasión (782), Iconic 67 (783) y Eternal Peach (784), pág. 68 | Sin ningún precio; deberían estar en «Sin precio» | [Probable] son los tonos del Dúo de la pág. 3 a $34.000 c/u; **confirmarlo en el PDF** | Si es así: asignar a 782, 783 y 784 oferta 34.000 y promoción «Oferta; $34.000 c/u», y omitir la fila sin código, con un archivo `--correcciones` |

Reglas del proyecto: ninguna fila «Revisar» se aprueba sin comprobarla a mano contra el catálogo. Yo no he aprobado ninguna.

## 3. Resultado de la simulación (carpeta temporal; excluye las 4 filas del punto 3 y 4; las 7 «Revisar» restantes sin aprobar)

| Medida | Resultado |
|---|---|
| Productos | 496 (465 con precio, 31 sin precio) |
| Anomalías | 0 (sin id, repetidos, sin nombre, precios no numéricos o negativos) |
| 2 x 1 deducidos | 53 · sin deducir: 0 |
| Obsequios | 12 |
| Compras especiales | 3 |
| Solo oferta | 5 |
| Sin ningún precio | 19 |
| Solo dentro de un set | 3 |
| **`promocion_no_coincide`** | **1: cód. 60127 «Neceser Yanbal Baby»**, pág. 147 |

**Total esperado (`--esperados`):** depende de cómo se resuelvan las filas 3 y 4. Con las 4 filas incluidas serían [Suponiendo] 500 y con la fila sin código omitida, 499. Se fija al convertir con el archivo de correcciones, no antes.

### El único `promocion_no_coincide`
- Cód. 60127: oferta $45.000 y promoción «Compra especial; por la compra de **$60.000** o más en productos de la línea Yanbal Baby». La regla toma el $60.000 (monto mínimo de compra) como si fuera el precio de oferta y marca «inconsistente».
- [Probable] Es un **falso positivo**: $60.000 es una condición, no un precio. El efecto actual es conservador: el asistente avisa «el texto y el precio no coinciden; confirma antes de ofrecerlo».
- **Recomendación:** corregir la regla para ignorar importes precedidos de «por la compra de», con prueba automática, y desplegar ese ajuste antes o junto con la carga. Alternativa: cargar tal cual y aceptar el aviso en ese producto. Mi preferencia es corregir la regla; requiere tu decisión porque implica cambiar código de producción.
- Cris debe comprobar además en la pág. 147 que $45.000 es el precio del neceser.

## 4. Plan de carga (cuando Cris resuelva y tú autorices)

1. Cris resuelve los puntos de la sección 2 y me envía las decisiones (o las filas corregidas).
2. Preparo `deploy/c13-correcciones.json` y repito el ensayo completo con las filas reales, sin aprobar nada que no hayas comprobado.
3. Entrego el ensayo final con la auditoría en 0 y el total esperado definitivo.
4. **Tras tu frase de autorización explícita:** respaldo previo, `cargar-campana.js ... --modo reemplazar --aplicar`, reinicio del asistente y 3 consultas reales (un producto normal, un 2 x 1 y un obsequio).

## 5. Reversión

| Qué cambia | Cómo se revierte |
|---|---|
| `data/campana.json` y `data/catalogo_lectura.json` de producción | `--aplicar` guarda antes copia de ambos en `data/campanas-anteriores/AAAAMMDDHHMMSS-FECHA`; se restauran desde esa carpeta y se reinicia el asistente |
| Nada más | No toca `.env`, usuarios, Gestor, panel, Nginx ni el código |

Los comandos de reversión se entregan **en un mensaje aparte**, solo al autorizar la carga. Si el C13 quedara mal cargado, la campaña vuelve a la anterior (C12, vencida): el asistente deja de confirmar precios, que es el estado actual.

## 6. Riesgos

| Riesgo | Mitigación |
|---|---|
| Un precio mal leído llega a las clientas | Comprobación humana de las 11 filas y auditoría; ninguna aprobación automática |
| Asignar $34.000 a tonos que no corresponden | Confirmar en pág. 3 y 68 antes de la corrección |
| Cargar con `promocion_no_coincide` ≠ 0 | Corregir la regla o aceptar el aviso conservador, por tu decisión |
| Sin catálogo hasta resolver | Hoy no se confirman precios; priorizar la revisión de Cris |
