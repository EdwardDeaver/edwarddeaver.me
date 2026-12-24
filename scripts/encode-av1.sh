#!/usr/bin/env bash
#
# Make an AV1 copy of every MP4 in public/media, saved next to it as
# <name>.av1.mp4. <Video> serves the AV1 file first and falls back to the
# original H.264 MP4 for browsers without AV1 (e.g. Safari on pre-M3 Macs and
# pre-iPhone 15 Pro devices).
#
# Safe to re-run: videos that already have an up-to-date .av1.mp4 are skipped.
# Requires ffmpeg built with libsvtav1 (Homebrew's ffmpeg is).
#
# Usage: bash scripts/encode-av1.sh [file.mp4 ...]   (defaults to all of public/media)

set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

# Quality/speed: lower CRF = higher quality and bigger files; lower preset = slower, smaller.
CRF="${CRF:-20}"
PRESET="${PRESET:-4}"
# Optional bitrate cap as a fraction of the source (e.g. MAX_RATIO=0.6). Off by
# default: capping starves low-bitrate sources and visibly hurts quality.
MAX_RATIO="${MAX_RATIO:-}"

if (($#)); then
  files=("$@")
else
  files=()
  while IFS= read -r f; do files+=("$f"); done < <(find public/media -name '*.mp4' ! -name '*.av1.mp4' ! -name '*.hevc.mp4' ! -name '*.part.mp4' | sort)
fi

failed=()
total=${#files[@]}
n=0
for src in "${files[@]}"; do
  n=$((n + 1))
  out="${src%.mp4}.av1.mp4"
  if [[ -f "$out" && "$out" -nt "$src" ]]; then
    echo "[$n/$total] skip (done): $src"
    continue
  fi

  # Keep AAC audio as-is; re-encode anything else to AAC so Safari can play it.
  acodec=$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of csv=p=0 "$src")
  if [[ "$acodec" == "aac" ]]; then audio=(-c:a copy); else audio=(-c:a aac -b:a 160k); fi

  svt="tune=0"
  if [[ -n "$MAX_RATIO" ]]; then
    vbr=$(ffprobe -v error -select_streams v:0 -show_entries stream=bit_rate -of csv=p=0 "$src")
    [[ "$vbr" =~ ^[0-9]+$ ]] || vbr=$(ffprobe -v error -show_entries format=bit_rate -of csv=p=0 "$src")
    svt="$svt:mbr=$(awk -v b="$vbr" -v r="$MAX_RATIO" 'BEGIN{printf "%d", b*r/1000}')"
  fi

  echo "[$n/$total] $src"
  tmp="${out%.mp4}.part.mp4"
  if ffmpeg -nostdin -hide_banner -loglevel error -stats -y -i "$src" \
    -map 0:v:0 -map '0:a:0?' \
    -vf 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p10le' \
    -c:v libsvtav1 -preset "$PRESET" -crf "$CRF" -g 240 -svtav1-params "$svt" \
    "${audio[@]}" -movflags +faststart \
    "$tmp"; then
    # Only keep the AV1 copy if it is meaningfully smaller than the original.
    src_bytes=$(stat -f%z "$src"); tmp_bytes=$(stat -f%z "$tmp")
    if ((tmp_bytes * 100 > src_bytes * 85)); then
      rm -f "$tmp" "$out"
      echo "    not smaller ($(du -h "$src" | cut -f1)); keeping H.264 only"
    else
      mv "$tmp" "$out"
      printf '    %s -> %s\n' "$(du -h "$src" | cut -f1)" "$(du -h "$out" | cut -f1)"
    fi
  else
    rm -f "$tmp"
    failed+=("$src")
  fi
done

echo
echo "Done. Total size of AV1 files: $(find public/media -name '*.av1.mp4' -exec du -ch {} + | tail -1 | cut -f1)"
if ((${#failed[@]})); then
  echo "Failed (${#failed[@]}):"
  printf '  %s\n' "${failed[@]}"
  exit 1
fi
