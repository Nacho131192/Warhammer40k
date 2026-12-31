#!/bin/sh
# Reparte la simulación entre 8 procesos y suma los resultados. Uso: sh scripts/simular-paralelo.sh [partidas] [puntos]
d=$(mktemp -d)
for i in 1 2 3 4 5 6 7 8; do npx vite-node scripts/simular.ts "${1:-12}" "${2:-1000}" $i/8 > "$d/$i" 2>&1 & done
wait
grep -h "FALLO\|sin fin\|Error" "$d"/* && exit 1
grep -h INICIO "$d"/* | awk '{f+=$2; n+=$3} END {printf "gana quien empieza: %.0f%% de %d\n", 100*f/n, n}'
grep -h "%.*(.*/" "$d"/* | sed 's/[()\/%]/ /g' | awk '{w[$1]+=$3; t[$1]+=$4} END {for (f in w) printf "%s %.0f%% (%d)\n", f, 100*w[f]/t[f], t[f]}'
