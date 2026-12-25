#!/bin/sh
# Maakt de duiker opnieuw. Nodig: python met bpy, numpy, scipy, scikit-image en pillow.
# Gebruik: PY=/pad/naar/python ./maak.sh <werkmap> [textuurgrootte]
set -e; D=$(cd "$(dirname "$0")" && pwd); W=$1; S=${2:-2048}; mkdir -p "$W" "$D/uit"
${PY:-python3} "$D/lichaam.py" "$W"; ${PY:-python3} "$D/bouw.py" "$W" "$S"; ${PY:-python3} "$D/schilder.py" "$W" "$D/uit"; cp "$W/duiker.bin" "$D/uit/"
