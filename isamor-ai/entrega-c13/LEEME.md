# Entrega C13 — carga rápida a producción (16 dic 2026)

> **Estado: PREPARADA, NO APLICADA.** Plan elegido por Cris: carga rápida con el código actual de producción (sin actualizar código). Esto no es la frase de autorización. No contiene claves ni variables de entorno.

## Frase exacta de autorización

Cris debe escribir en el chat, tal cual y sin añadir nada:

**`autorizo cargar c13 rapida`**

Esa misma frase se pega luego, entre comillas, como argumento del script del paso 2 (que la compara y se detiene si no es idéntica). Por la regla 14, la frase vale solo después de ver el resultado del paso 1.

## Orden y ventanas

| # | Archivo | Ventana | Cambia producción |
|---|---|---|---|
| 0 | `0_subir_desde_PC_pegar.txt` | **PowerShell del PC** (`PS C:\Users\…>`) | No (crea `/root/c13-entrada`) |
| 1 | `1_ensayar_en_servidor_pegar.txt` | **Terminal del servidor** (`root@srv…`) | **No**: solo verifica y ensaya |
| — | Cris revisa la salida de «PASO 1 OK» y escribe la frase | chat | — |
| 2 | `2_CARGAR_en_servidor_pegar.txt` | **Terminal del servidor** (`root@srv…`) | **Sí** |
| — | Reversión: archivo aparte, **no incluido aquí** | servidor | — |

Antes del paso 0: guardar esta carpeta en Descargas como `entrega-c13`, dejar el Excel del C13 en Descargas y **editar `$SERVIDOR`** con la IP real.

## Huellas (SHA-256)

| Archivo | Huella |
|---|---|
| Excel del C13 | `a7a68d0ab1e2b243d74b3080a0a9ff487125daba7fda1215ce2c0621c181477f` |
| `xlsx-a-consolidado.js` | `b5064088e8e10785ee3a48a33e9d973f20ad76527a6badce763f2ab368b624ca` |
| `c13-correcciones.json` | `9b1b18fa43d4216c55df293c75f3d242c65ea0612a389696de1122a3233a4df7` |
| Consolidado que debe salir en el servidor | `8a0dac81c4dafc8ac5e9020e896d47e11a14616f7cf4c938176d4be089ca9f45` |
| `server.js` de producción (Entrega 18, sin 17 a 17c) | `21f6d9734dd8635c8f777ced73f6c17e90452e502cb2d6cd7647e893744a085f` |

Las huellas de `reglas.js`, `catalogo.js`, `cargar-campana.js`, `exportar-lectura.js` y `auditar-catalogo.js` están dentro de `c13-paso1-ensayo.sh`.

## Qué hace cada paso

**Paso 1 (no cambia producción):** comprueba root, Node 22 y las 6 huellas del código de producción; las 3 huellas de lo subido (Excel `a7a68d0a…`); que no haya campaña siguiente; convierte el Excel con el conversor nuevo **ejecutado desde `/root/c13-entrada`** (no se instala en producción) y exige la huella del consolidado `8a0dac81…`; y hace el ensayo con `cargar-campana.js` de producción exigiendo el resultado exacto. Se detiene con «ALTO» ante cualquier diferencia.

**Paso 2 (cambia producción, con la frase):** repite el paso 1; respaldo previo de `campana.json` y `catalogo_lectura.json` con huellas en `/root/respaldos-manuales/c13-antes-AAAAMMDD-HHMMSS`; `cargar-campana.js … --modo reemplazar --aplicar` (que además guarda su propia copia en `data/campanas-anteriores/`); comprueba lo escrito (C13 2026, 2026-12-05 a 2026-12-30, 496 productos) y deja ambos archivos en 600; `pm2 restart yanbal-assistant` **sin `--update-env`**; verifica salud y `/api/estado`.

## Resultado esperado del ensayo en el servidor

496 productos · 0 anomalías · 53 dos por uno · 12 obsequios · 3 compras especiales · 5 solo oferta · 16 sin precio · 3 solo dentro de un set · **`promocion_no_coincide` = 1**.

Es el único punto distinto del ensayo en el repositorio (donde dio 0): producción no tiene la regla nueva «por la compra de», así que el neceser 60127 aparece como inconsistente. El efecto para las usuarias es solo el aviso «el texto y el precio no coinciden; confirma antes de ofrecerlo» en ese producto.

## Lo que se probó antes de entregar

Los dos scripts se probaron en un servidor **simulado** (copia temporal del código de producción, `pm2` y `curl` falsos): paso 1 limpio; paso 2 sin frase y con frase equivocada (no hace nada); Excel manipulado y código de producción distinto (ALTO); campaña siguiente existente (ALTO sin tocar nada); carga completa con respaldo, archivos en 600 y verificación; reversión desde el respaldo. **No se han ejecutado en el servidor real.**

## Riesgos

| Riesgo | Mitigación |
|---|---|
| El reinicio cierra las sesiones abiertas de las usuarias (están en memoria) | Reiniciar fuera de horas de consulta o avisar; vuelven a entrar |
| Un precio mal leído llega a las clientas | 10 filas «Revisar» comprobadas por Cris contra el PDF; auditoría; ninguna aprobación automática |
| Diferencias no previstas en el código de producción | Las 6 huellas se comprueban antes y el script se detiene |
| El neceser 60127 con aviso conservador | Efecto menor; se corrige con la actualización de código posterior |
| Después de la carga: 3 consultas reales por hacer | Navegador, sesión nueva: banner «C13 2026», un producto normal, un 2 x 1 y un obsequio, el 782 a $34.000 y el neceser |
