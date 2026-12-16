#!/usr/bin/env bash
# PASO 1 (no cambia producción): verifica huellas, convierte el Excel del C13 en una carpeta aparte y hace el ENSAYO de carga.
# Se detiene en el primer problema. Solo escribe dentro de /root/c13-entrada.
set -euo pipefail
umask 077

RAIZ="${RAIZ:-/opt/yanbal-assistant}"
ENTRADA="${ENTRADA:-/root/c13-entrada}"
NODE="${NODE:-/opt/node22/bin/node}"
EXCEL="$ENTRADA/Catalogo_Yanbal_C13_2026_Precios.xlsx"
CONSOLIDADO="$ENTRADA/c13-consolidado.json"

parar() { echo; echo "ALTO: $1"; echo "No se cambió nada en producción. Envía esta salida a Claude antes de continuar."; exit 1; }

echo "== 0. Ventana y herramientas"
[ "$(id -u)" -eq 0 ] || parar "ejecuta este script como root, en la terminal del SERVIDOR"
[ -x "$NODE" ] || parar "no encuentro Node 22 en $NODE"
[ -d "$RAIZ" ] || parar "no existe $RAIZ (¿estás en el servidor?)"
echo "Servidor: $(hostname) · Node $("$NODE" -v)"

echo "== 1. Huellas del código de producción (Entrega 18; server.js sin las Entregas 17 a 17c)"
cd "$RAIZ"
sha256sum -c --quiet - <<'HUELLAS' || parar "el código de producción no coincide con el esperado"
21f6d9734dd8635c8f777ced73f6c17e90452e502cb2d6cd7647e893744a085f  src/server.js
45c92c97c40e8ba0ee93ab555a38d0e8be0c7dc39e8fa9607829ff14cc0ccd03  src/reglas.js
dfac7eec5dc779760d264a8529a1c92d36a7701746a8891784d79acbcd6293f9  src/catalogo.js
9f8d4bfca5ce95e23e109c5a5b1b85a0866b303b1c755c576bc7ad79fea3e3ef  scripts/cargar-campana.js
3891cfe4bfcb80d77117aa09ea511dcdae1b5d329fa26d2abe258234a79d90f8  scripts/exportar-lectura.js
251a402a12389b9050b62f5ed9a94db26a0733534678eb56c47a26ac44071d3b  scripts/auditar-catalogo.js
HUELLAS
echo "OK: las 6 huellas coinciden (server.js = 21f6d973…)"

echo "== 2. Huellas de lo subido desde el PC"
cd "$ENTRADA"
sha256sum -c --quiet - <<'HUELLAS' || parar "algún archivo subido no coincide con su huella (Excel esperado: a7a68d0a…)"
a7a68d0ab1e2b243d74b3080a0a9ff487125daba7fda1215ce2c0621c181477f  Catalogo_Yanbal_C13_2026_Precios.xlsx
b5064088e8e10785ee3a48a33e9d973f20ad76527a6badce763f2ab368b624ca  xlsx-a-consolidado.js
9b1b18fa43d4216c55df293c75f3d242c65ea0612a389696de1122a3233a4df7  c13-correcciones.json
HUELLAS
echo "OK: Excel a7a68d0a…, conversor y correcciones coinciden"

echo "== 3. Estado actual de la campaña (solo lectura)"
cat "$RAIZ/data/campana.json"; echo
ls "$RAIZ"/data/*_siguiente.json >/dev/null 2>&1 && parar "existe una campaña siguiente programada; hay que revisarla antes de reemplazar" || echo "OK: no hay campaña siguiente programada"

echo "== 4. Conversión del Excel (conversor nuevo ejecutado desde $ENTRADA; no se instala en producción)"
if [ -e "$CONSOLIDADO" ]; then
  echo "Ya existe $CONSOLIDADO; se verifica su huella en lugar de reconvertir"
else
  "$NODE" "$ENTRADA/xlsx-a-consolidado.js" --origen "$EXCEL" --destino "$CONSOLIDADO" \
    --correcciones "$ENTRADA/c13-correcciones.json" --aprobar 785,786,787,788,789,6326,203,782,783,784
fi
echo "8a0dac81c4dafc8ac5e9020e896d47e11a14616f7cf4c938176d4be089ca9f45  c13-consolidado.json" | sha256sum -c --quiet - || parar "el consolidado no es idéntico al del ensayo (huella 8a0dac81…)"
echo "OK: consolidado idéntico (8a0dac81…)"

echo "== 5. ENSAYO de carga con el código de producción (sin --aplicar: no escribe nada)"
SALIDA="$(cd "$RAIZ" && "$NODE" scripts/cargar-campana.js --origen "$CONSOLIDADO" --campana "C13 2026" --desde 2026-12-05 --hasta 2026-12-30 --esperados 496 --modo reemplazar)"
echo "$SALIDA"
echo "$SALIDA" | grep -qF 'Productos en el origen: 496.' || parar "el total no es 496"
echo "$SALIDA" | grep -qF 'Anomalías: {"sin_id":0,"id_repetido":0,"sin_nombre":0,"precio_no_numerico":0,"precio_negativo":0}.' || parar "hay anomalías"
echo "$SALIDA" | grep -qF 'Auditoría (con las reglas del asistente): {"dos_por_uno_deducido":53,"dos_por_uno_sin_deducir":0,"solo_oferta":5,"obsequios":12,"compras_especiales":3,"sin_ningun_precio":16,"promocion_no_coincide":1,"solo_dentro_de_set":3}.' || parar "la auditoría no es la esperada"
echo "$SALIDA" | grep -qF 'ENSAYO: no se escribió nada.' || parar "el ensayo no terminó como ensayo"

echo
echo "PASO 1 OK. Resultado idéntico al ensayo salvo UN dato esperado: promocion_no_coincide = 1 (neceser 60127)"
echo "porque producción aún no tiene la regla nueva «por la compra de». No se cambió nada en producción."
