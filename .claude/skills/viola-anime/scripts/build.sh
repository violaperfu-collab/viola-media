#!/bin/bash
# Renders the film in the project folder. usage: build.sh [music]   -> film.mp4 (with sound), film_silent.mp4, cover.jpg
set -e; cd "$(dirname "$0")"; PY=.venv/bin/python; L=layers; LUFS=-22; [ "$1" = music ] && LUFS=-15
N=$($PY -c "import re;s=open('film.py').read();print(int(24*float(re.search(r'DUR=1080,1920,24,([\d.]+)',s)[1])))"); J=$(nproc); [ $J -gt 8 ] && J=8
node titles.js $L; $PY score.py $L/score.wav $1; : > $L/list.txt; P=()
for ((i=0;i<J;i++)); do $PY film.py $L seg $((N*i/J)) $((N*(i+1)/J)) $L/s$i.mp4 & P+=($!); echo "file 's$i.mp4'" >> $L/list.txt; done
for p in "${P[@]}"; do wait $p; done
ffmpeg -v error -y -f concat -safe 0 -i $L/list.txt -c:v libx264 -crf 19 -preset fast -maxrate 14M -bufsize 20M -pix_fmt yuv420p -movflags +faststart film_silent.mp4
ffmpeg -v error -y -i film_silent.mp4 -i $L/score.wav -map 0:v -map 1:a -c:v copy -af "loudnorm=I=$LUFS:TP=-3:LRA=15,aresample=48000,alimiter=limit=0.76:level=false" -c:a aac -b:a 192k -movflags +faststart film.mp4
ffmpeg -v error -y -sseof -2.5 -i film.mp4 -frames:v 1 -q:v 2 cover.jpg
ffprobe -v error -show_entries stream=codec_name,duration,nb_frames -of csv film.mp4
