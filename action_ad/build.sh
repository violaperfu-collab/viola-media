#!/bin/bash
# Rebuilds viola_action_ad.mp4. usage: build.sh <workdir> [python-with-scipy]
# SKIP_TITLES=1 reuses title frames already in <workdir>.
set -e; cd "$(dirname "$0")"; W=$(realpath -m "$1"); PY=${2:-python3}; mkdir -p "$W"
RAW=footage/action_raw.mp4; X="-an -r 24 -c:v libx264 -crf 12 -preset veryfast -pix_fmt yuv420p"
G="setpts=PTS-STARTPTS,scale=1098:1920:flags=lanczos,crop=1080:1920,unsharp=5:5:0.4,setsar=1"
[ -n "$SKIP_TITLES" ] || node titles.js "$W" &
T=$!
(ffmpeg -v error -y -i $RAW -ar 48000 -ac 2 "$W/raw.wav" && "$PY" score.py "$W/raw.wav" "$W/score.wav") & A=$!
wait $T; wait $A
shot(){ ffmpeg -v error -y -i $RAW -vf "trim=start_frame=$2:end_frame=$3,$G" $X "$W/$1.mp4"; }
card(){ ffmpeg -v error -y -framerate 24 -i "$W/$2/%03d.png" -vf "setsar=1" $X "$W/$1.mp4"; }
ffmpeg -v error -y -i $RAW -framerate 24 -i "$W/o1/%03d.png" -filter_complex "[0]trim=end_frame=66,$G[a];[1]setpts=PTS+8/24/TB[o];[a][o]overlay=eof_action=pass" $X "$W/1.mp4" &
card 2 c1 & shot 3 76 144 & shot 4 144 205 & wait
shot 5 205 261 & card 6 c2 & shot 7 261 359 & card 8 e & wait
for i in 1 2 3 4 5 6 7 8; do echo "file '$W/$i.mp4'"; done > "$W/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$W/list.txt" -i "$W/score.wav" -vf "noise=alls=3:allf=t,format=yuv420p" \
 -af "loudnorm=I=-14:TP=-2.5:LRA=9,aresample=48000,volume=-0.7dB,alimiter=limit=0.76:level=false" -c:v libx264 -r 24 -crf 21 -maxrate 14M -bufsize 20M -preset fast -c:a aac -b:a 192k -movflags +faststart viola_action_ad.mp4
