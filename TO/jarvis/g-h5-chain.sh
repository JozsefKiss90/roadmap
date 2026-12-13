#!/bin/bash
# Standalone (no Claude supervision). Usage: TO/jarvis/g-h5-chain.sh H08 H01 N02
# Records and qualifies G-H5 for the four screening tasks, one browser check at a time.
cd /home/jozsef/Code/roadmap-fixtures || exit 1
W=/home/jozsef/Code/roadmap
R=$W/TO/runs/jqs-validity-2026-12-13-gates/raw
say() { echo "$(date +%H:%M:%S) $*" >> "$R/chain.out"; }
rec() { node fixtures/gates/record.mjs --repo "$W" --task "$1" --part prototype > "$R/record-$1-prototype.out" 2>&1; say "record $1: exit $? $(tail -2 "$R/record-$1-prototype.out" | head -1 | cut -c1-200)"; }
q() { node fixtures/gates/qualify.mjs --repo "$W" --tasks "$1" --gates G-H5 --states "$2" --out "$R/qualify-h5/$1-$3" > "$R/qualify-h5-$1-$3.out" 2>&1; say "qualify $1 $2: exit $? $(grep "^| $1 " "$R/qualify-h5-$1-$3.out" | cut -c1-300)"; }
mkdir -p "$R/qualify-h5"
for t in "$@"; do
  free -g | awk 'NR==2 { if ($7 < 25) exit 1 }' || { say "less than 25 GiB free: stopped before $t"; exit 1; }
  rec "$t"
  q "$t" seeded,replaced seeded
  q "$t" reference reference
  q "$t" base base
done
say "chain done"
