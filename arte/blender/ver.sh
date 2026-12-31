#!/bin/bash
# Uso: arte/blender/ver.sh <carpeta de salida> <grupo,de,unidades> [otro,grupo…]   ·   EXPORTAR=1 para escribir los modelos del juego
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; out="$1"; shift; here="$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)"
for g in "$@"; do (timeout 200 "$B" --background --factory-startup --python "$here/esculpir.py" -- "$g" --ver "$out/${g%%,*}.png" ${EXPORTAR:+--exportar} </dev/null 2>&1 | grep -E "esculpido|triángulos, KB|: bruto|Error|File .*blender." | tail -14) & done; wait
