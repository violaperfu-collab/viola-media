#!/bin/bash
# Full rebuild. usage: build.sh <workdir> <python with numpy scipy pillow opencv>
# LAYERS=1 also repaints the layers (about 2 minutes).
set -e; cd "$(dirname "$0")"; W=$(realpath -m "$1"); PY=$2; mkdir -p "$W"
if [ -n "$LAYERS" ]; then for g in base far mid near; do "$PY" sky.py "$W" $g & done; "$PY" wall.py "$W" & "$PY" pieces.py "$W" & wait
  "$PY" -c "from PIL import Image;Image.new('RGBA',(1080,1920)).save('$W/bottle.png')"; "$PY" bottle.py ref/bottle_new.png "$W/bottle.png"; fi
node titles.js "$W"; "$PY" score.py "$W/score.wav" & 
for i in 0 1 2 3; do "$PY" film.py "$W" seg $((i*126)) $((i*126+126)) "$W/s$i.mp4" & done; wait
for i in 0 1 2 3; do echo "file '$W/s$i.mp4'"; done > "$W/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$W/list.txt" -i "$W/score.wav" -af "loudnorm=I=-15:TP=-2.5:LRA=11,aresample=48000,alimiter=limit=0.76:level=false" \
 -c:v libx264 -crf 19 -preset fast -maxrate 14M -bufsize 20M -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart viola_anime_ad.mp4
