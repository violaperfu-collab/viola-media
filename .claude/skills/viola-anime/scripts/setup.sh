#!/bin/bash
# Creates a self-contained project folder. usage: setup.sh <project dir>
set -e; SK=$(cd "$(dirname "$0")/.." && pwd); mkdir -p "$1"; cd "$1"
cp "$SK"/scripts/*.py "$SK"/scripts/*.js "$SK"/scripts/build.sh .; cp -r "$SK/assets/ref" "$SK/assets/fonts" .; mkdir -p layers; cp "$SK"/assets/layers/*.png layers/
printf '.venv/\nlayers/\n' > .gitignore
if command -v uv >/dev/null; then uv venv -q .venv && uv pip install -q --python .venv/bin/python numpy scipy pillow opencv-python-headless
else python3 -m venv .venv && .venv/bin/pip -q install numpy scipy pillow opencv-python-headless; fi
PY=.venv/bin/python; $PY pieces.py layers
$PY -c "from PIL import Image;Image.new('RGBA',(1080,1920)).save('layers/bottle.png')"; $PY bottle.py ref/bottle_new.png layers/bottle.png
echo "ready: $PWD"
