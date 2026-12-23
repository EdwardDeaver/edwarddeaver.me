#!/usr/bin/env bash
#
# Generate WebVTT captions for every video in public/media with whisper.cpp,
# saved as public/media/captions/<name>.vtt. <Video> picks the file up
# automatically (see src/components/shortcodes/Video.astro), and the markdown
# copies of posts include the transcript (src/utils/postMarkdown.ts).
#
# Voice-activity detection (Silero VAD) skips silence and music so Whisper
# doesn't invent captions for clips without speech; common Whisper filler
# hallucinations are stripped, and videos with no speech left get no file.
#
# Safe to re-run: videos with an up-to-date .vtt (or a .none marker meaning
# "no speech found") are skipped. Delete the file to redo one.
#
# Setup (once):
#   brew install whisper-cpp
#   mkdir -p ~/.cache/whisper-cpp && cd ~/.cache/whisper-cpp
#   curl -LO https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin
#   curl -LO https://huggingface.co/ggml-org/whisper-vad/resolve/main/ggml-silero-v5.1.2.bin
#
# Usage: bash scripts/generate-captions.sh [file.mp4 ...]   (defaults to all of public/media)

set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

MODEL="${MODEL:-$HOME/.cache/whisper-cpp/ggml-large-v3-turbo.bin}"
VAD_MODEL="${VAD_MODEL:-$HOME/.cache/whisper-cpp/ggml-silero-v5.1.2.bin}"
LANG_CODE="${LANG_CODE:-en}"
OUT_DIR=public/media/captions
mkdir -p "$OUT_DIR"

if (($#)); then
  files=("$@")
else
  files=()
  while IFS= read -r f; do files+=("$f"); done < <(find public/media -maxdepth 1 -name '*.mp4' ! -name '*.av1.mp4' ! -name '*.hevc.mp4' ! -name '*.part.mp4' | sort)
fi

tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT

total=${#files[@]}
n=0
made=0
for src in "${files[@]}"; do
  n=$((n + 1))
  name=$(basename "${src%.mp4}")
  vtt="$OUT_DIR/$name.vtt"
  none="$OUT_DIR/$name.none"
  if [[ (-f "$vtt" && "$vtt" -nt "$src") || (-f "$none" && "$none" -nt "$src") ]]; then
    echo "[$n/$total] skip (done): $name"
    continue
  fi
  rm -f "$vtt" "$none"

  if [[ -z "$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$src")" ]]; then
    echo "[$n/$total] $name: no audio track"
    touch "$none"
    continue
  fi

  echo "[$n/$total] $name"
  wav="$tmpdir/$name.wav"
  ffmpeg -nostdin -v error -y -i "$src" -vn -ac 1 -ar 16000 -c:a pcm_s16le "$wav" || { echo "    audio extract failed"; continue; }

  whisper-cli -np -m "$MODEL" -l "$LANG_CODE" \
    --vad -vm "$VAD_MODEL" \
    -ml 84 -sow -sns \
    -ovtt -of "$tmpdir/$name" -f "$wav" >/dev/null 2>"$tmpdir/$name.err" ||
    { echo "    whisper failed: $(tail -1 "$tmpdir/$name.err")"; continue; }
  rm -f "$wav"

  # Drop empty cues and well-known hallucinations; keep the file only if real speech remains.
  if python3 -I - "$tmpdir/$name.vtt" "$vtt" <<'PY'; then
import re, sys
src, dst = sys.argv[1], sys.argv[2]
junk = re.compile(
    r"^[\s\[\(♪*-]*(music|applause|laughter|silence|blank_audio|no speech|inaudible|"
    r"upbeat music|soft music|thank you\.?|thanks for watching!?|(we.ll )?see you (next time|in the next (one|video))\.?|you)[\s\]\)♪*.!-]*$",
    re.I,
)
blocks = open(src, encoding="utf-8").read().strip().split("\n\n")
cues = []
last = None
for b in blocks[1:]:
    lines = b.strip().splitlines()
    timing = next((l for l in lines if "-->" in l), None)
    text = " ".join(l.strip() for l in lines if "-->" not in l and l.strip()).strip()
    key = re.sub(r"\W+", " ", text).strip().lower()
    # Skip junk, and collapse Whisper's repetition loops (same line over and over).
    if timing and text and not junk.match(text) and key != last:
        cues.append(f"{timing}\n{text}")
        last = key
if not cues:
    sys.exit(1)

def secs(t):
    h, m, s = t.split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)

# Merge fragment cues (a word or two left over from the length split) into the previous cue.
merged = []
for c in cues:
    timing, text = c.split("\n", 1)
    start, end = [t.strip() for t in timing.split("-->")]
    if merged and (len(text.split()) <= 2 or secs(end) - secs(start) < 1.0) \
            and len(merged[-1][2]) + len(text) < 100 and secs(start) - secs(merged[-1][1]) < 0.5:
        merged[-1][1] = end
        merged[-1][2] += " " + text
    else:
        merged.append([start, end, text])

def wrap(text, width=42):
    """Break into at most two balanced lines (standard caption layout)."""
    if len(text) <= width:
        return text
    words, best = text.split(), None
    for i in range(1, len(words)):
        a, b = " ".join(words[:i]), " ".join(words[i:])
        score = max(len(a), len(b))
        if best is None or score < best[0]:
            best = (score, a + "\n" + b)
    return best[1]

out = [f"{s} --> {e}\n{wrap(t)}" for s, e, t in merged]
open(dst, "w", encoding="utf-8").write("WEBVTT\n\n" + "\n\n".join(out) + "\n")
PY
    echo "    $(grep -c -- '-->' "$vtt") cues"
    made=$((made + 1))
  else
    echo "    no speech"
    touch "$none"
  fi
done

echo
echo "Done. Caption files: $(find "$OUT_DIR" -name '*.vtt' | wc -l | tr -d ' ') ($made new)"
