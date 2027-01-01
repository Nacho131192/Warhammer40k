#!/bin/bash
# Uso: arte/blender/ver.sh <carpeta de salida> <grupo,de,unidades> [otro,grupo…]   ·   EXPORTAR=1 para escribir los modelos del juego   ·   ILIMITADA=1 DENSIDAD=1.6 para la malla de máxima densidad
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; out="$1"; shift; here="$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)"
for g in "$@"; do (timeout 400 "$B" --background --factory-startup --python "$here/esculpir.py" -- "$g" --ver "$out/${g%%,*}.png" ${EXPORTAR:+--exportar} ${ILIMITADA:+--ilimitada} </dev/null 2>&1 | grep -E "esculpido|triángulos, KB|: bruto|Error|File .*blender." | tail -14) & done; wait
