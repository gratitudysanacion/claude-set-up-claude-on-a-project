#!/usr/bin/env bash
# PASO 2 (CAMBIA PRODUCCIÓN): respaldo previo, carga del C13 con --modo reemplazar --aplicar, reinicio y verificación.
# Solo se ejecuta tras la frase de autorización de la usuaria, que se pasa como argumento.
set -euo pipefail
umask 077

FRASE="autorizo cargar c13 rapida"
[ "${1:-}" = "$FRASE" ] || { echo "ALTO: falta la frase de autorización exacta como argumento. No se hizo nada."; exit 1; }

RAIZ="${RAIZ:-/opt/yanbal-assistant}"
ENTRADA="${ENTRADA:-/root/c13-entrada}"
NODE="${NODE:-/opt/node22/bin/node}"
RESPALDOS="${RESPALDOS:-/root/respaldos-manuales}"
PUERTO="${PUERTO:-3080}"
CONSOLIDADO="$ENTRADA/c13-consolidado.json"

parar() { echo; echo "ALTO: $1"; echo "Revisa el estado; los pasos de reversión se entregaron en un mensaje aparte. Envía esta salida a Claude."; exit 1; }

echo "== A. Repite todas las comprobaciones del paso 1"
RAIZ="$RAIZ" ENTRADA="$ENTRADA" NODE="$NODE" bash "$(dirname "$0")/c13-paso1-ensayo.sh" >/dev/null || parar "el paso 1 ya no sale limpio (ejecútalo solo para ver el detalle)"
echo "OK: paso 1 limpio de nuevo"

echo "== B. Respaldo previo con huellas"
DESTINO="$RESPALDOS/c13-antes-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DESTINO"
cp -p "$RAIZ/data/campana.json" "$RAIZ/data/catalogo_lectura.json" "$DESTINO/"
( cd "$RAIZ/data" && sha256sum campana.json catalogo_lectura.json ) > "$DESTINO/SHA256SUMS"
( cd "$DESTINO" && sha256sum -c --quiet SHA256SUMS ) || parar "el respaldo no coincide con el original"
echo "OK: respaldo verificado en $DESTINO"
echo "Antes de cargar: $(cat "$RAIZ/data/campana.json" | tr -d '\n ')"

echo "== C. Carga real (--modo reemplazar --aplicar)"
( cd "$RAIZ" && "$NODE" scripts/cargar-campana.js --origen "$CONSOLIDADO" --campana "C13 2026" --desde 2026-12-05 --hasta 2026-12-30 --esperados 496 --modo reemplazar --aplicar )

echo "== D. Archivos escritos"
ls -la --time-style=long-iso "$RAIZ/data/campana.json" "$RAIZ/data/catalogo_lectura.json"
"$NODE" -e '
const fs=require("fs"), r=process.argv[1];
const c=JSON.parse(fs.readFileSync(r+"/data/campana.json","utf8"));
const l=JSON.parse(fs.readFileSync(r+"/data/catalogo_lectura.json","utf8"));
const n=(l.productos||l).length;
console.log("campana:",c.campana,c.vigencia_desde,c.vigencia_hasta,"| productos:",n);
if (c.campana!=="C13 2026"||c.vigencia_desde!=="2026-12-05"||c.vigencia_hasta!=="2026-12-30"||n!==496) process.exit(1);
' "$RAIZ" || parar "los archivos escritos no son los esperados"
chmod 600 "$RAIZ/data/campana.json" "$RAIZ/data/catalogo_lectura.json"

echo "== E. Reinicio del asistente (sin --update-env)"
pm2 restart yanbal-assistant
sleep 4

echo "== F. Verificación"
SALUD="$(curl -s "http://127.0.0.1:$PUERTO/health")"; echo "health: $SALUD"
ESTADO="$(curl -s "http://127.0.0.1:$PUERTO/api/estado")"; echo "estado: $ESTADO"
echo "$ESTADO" | grep -q 'C13 2026' || parar "el asistente no informa la campaña C13 2026"
echo "$ESTADO" | grep -q '496' || parar "el asistente no informa 496 productos"
pm2 status

echo
echo "CARGA OK. Falta la prueba en el navegador (sesión nueva): banner «C13 2026», 3 consultas reales y el 782 a \$34.000."
