#!/usr/bin/env bash
#
# Download every Vimeo/YouTube video embedded in src/content (via <Vimeo id> /
# <YouTube id>) plus its thumbnail, so they can be self-hosted with <Video>.
#
#   Videos:     public/media/<platform>-<id>.mp4
#   Thumbnails: public/media/thumbnails/<platform>-<id>.jpg
#
# Then swap the embed, e.g.:
#   <Vimeo id="791488171" />  ->
#   <Video src="/media/vimeo-791488171.mp4" poster="/media/thumbnails/vimeo-791488171.jpg" />
#
# Requires yt-dlp and ffmpeg (brew install yt-dlp ffmpeg). Uses cookies from the Firefox profile in FIREFOX_PROFILE (below).
# Safe to re-run: finished downloads are recorded in scripts/.yt-dlp-archive.txt
# and skipped.
#
# Usage: bash scripts/download-videos.sh   (from the project root)

set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

for bin in yt-dlp ffmpeg; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "Missing $bin. Install with: brew install yt-dlp ffmpeg" >&2
    exit 1
  fi
done

MEDIA_DIR="public/media"
THUMB_DIR="$MEDIA_DIR/thumbnails"
ARCHIVE="scripts/.yt-dlp-archive.txt"
mkdir -p "$MEDIA_DIR" "$THUMB_DIR"

# Firefox profile to read cookies from. Override with FIREFOX_PROFILE=/path/to/profile.
# A direct path avoids yt-dlp scanning the Profiles folder, which macOS may block.
FIREFOX_PROFILE="${FIREFOX_PROFILE:-$HOME/Library/Application Support/Firefox/Profiles/5c7bcit7.default-release-1794855740327}"
# Alternative when macOS blocks reading the profile: export a Netscape-format
# cookies.txt from Firefox (e.g. the "cookies.txt" add-on) and run with
# COOKIES_FILE=/path/to/cookies.txt.
if [[ -n "${COOKIES_FILE:-}" ]]; then
  COOKIE_ARGS=(--cookies "$COOKIES_FILE")
elif [[ -d "$FIREFOX_PROFILE" ]]; then
  COOKIE_ARGS=(--cookies-from-browser "firefox:$FIREFOX_PROFILE")
else
  echo "Firefox profile not found: $FIREFOX_PROFILE (or set COOKIES_FILE)" >&2
  exit 1
fi

# platform id   # post(s) that embed it
VIDEOS=(
  # --- Vimeo ---
  "vimeo 1027074047"  # portfolio/ny-times-election-on-flip-digit
  "vimeo 1119283886"  # portfolio/interactive-smart-city-display-explanation
  "vimeo 762515445"   # blog/mit-reality-hack-2023-blog-day-1
  "vimeo 783520370"   # portfolio/control-my-lights
  "vimeo 790120983"   # portfolio/mit-reality-hack-2023
  "vimeo 791238719"   # blog/initial-research-electromechanical-sound, blog/making-of-midi-kickdrum-maker-faire
  "vimeo 791334982"   # blog/mit-reality-hack-2023-blog-day-1 (returned 404 during builds)
  "vimeo 791488171"   # blog/mit-reality-hack-2023-blog-day-1
  "vimeo 791490476"   # blog/mit-reality-hack-2023-blog-day-1
  "vimeo 791508317"   # blog/mit-reality-hack-2023-blog-day-1
  "vimeo 791510535"   # blog/mit-reality-hack-2023-blog-day-1
  "vimeo 791511068"   # blog/mit-reality-hack-2023-blog-day-1
  "vimeo 791514792"   # blog/mit-reality-hack-2023-blog-day-1
  "vimeo 791522196"   # blog/mit-reality-hack-2023-blog-day-1
  "vimeo 793547344"   # blog/mit-reality-hack-2023-blog-creating-amadeus
  "vimeo 793692233"   # blog/mit-reality-hack-2023-blog-creating-amadeus
  "vimeo 793694481"   # blog/mit-reality-hack-2023-blog-creating-amadeus
  "vimeo 793695641"   # blog/mit-reality-hack-2023-blog-creating-amadeus
  "vimeo 793696987"   # blog/mit-reality-hack-2023-blog-creating-amadeus
  "vimeo 793720083"   # blog/mit-reality-hack-2023-blog-creating-amadeus
  "vimeo 793723809"   # blog/mit-reality-hack-2023-blog-creating-amadeus
  "vimeo 804952344"   # blog/more-power-more-directed-power
  "vimeo 804973444"   # blog/more-power-more-directed-power
  "vimeo 804975210"   # blog/more-power-more-directed-power (returned 404 during builds)
  "vimeo 815262283"   # blog/making-of-midi-kickdrum-maker-faire, portfolio/midi-kick-drum
  "vimeo 852507259"   # portfolio/glsl-shader-experiments
  "vimeo 852508021"   # portfolio/glsl-shader-experiments
  "vimeo 852509020"   # portfolio/glsl-shader-experiments
  "vimeo 852510018"   # portfolio/glsl-shader-experiments
  "vimeo 852510487"   # portfolio/glsl-shader-experiments
  "vimeo 852516514"   # blog/making-of-bachelors-capstone-project
  "vimeo 852517849"   # blog/making-of-bachelors-capstone-project
  "vimeo 852518345"   # blog/making-of-bachelors-capstone-project
  "vimeo 852519092"   # blog/making-of-bachelors-capstone-project
  "vimeo 867673470"   # portfolio/is-the-mail-here-yet
  "vimeo 876512923"   # blog/visiting-hush-studios-brooklyn-navy-yard
  "vimeo 876514892"   # blog/visiting-hush-studios-brooklyn-navy-yard (returned 404 during builds)

  # --- YouTube ---
  "youtube 1o5Wasmd8yU"  # blog/making-of-midi-kickdrum-maker-faire
  "youtube 2jR2yi5XPqY"  # blog/mit-reality-hack-2023-blog-creating-amadeus
  "youtube 5YFajoHbdtM"  # blog/initial-research-electromechanical-sound
  "youtube 8PwwRR8deHk"  # blog/making-of-midi-kickdrum-maker-faire
  "youtube 9oGlCfwCoCw"  # blog/initial-research-electromechanical-sound
  "youtube D1XhlPGs8vw"  # portfolio/city-of-syracuse-video-production
  "youtube EnQNOCDVHaA"  # blog/mit-reality-hack-2023-blog-creating-amadeus, portfolio/mit-reality-hack-2023
  "youtube IvUU8joBb1Q"  # blog/initial-research-electromechanical-sound
  "youtube Llvh4GBpnVA"  # blog/mit-reality-hack-2023-blog-day-1
  "youtube VAcWxiyNl7o"  # portfolio/city-of-syracuse-video-production
  "youtube _N1odygmoHo"  # portfolio/city-of-syracuse-video-production
  "youtube es4Zc46btho"  # blog/mit-reality-hack-2023-blog-creating-amadeus
  "youtube fNgJcX2ckZQ"  # blog/initial-research-electromechanical-sound
  "youtube hJHwhb99Bzo"  # blog/initial-research-electromechanical-sound
  "youtube nuv0noWdfhY"  # blog/initial-research-electromechanical-sound
  "youtube ozSdVL2EzR4"  # blog/initial-research-electromechanical-sound
  "youtube p-8UPHHF714"  # blog/initial-research-electromechanical-sound
  "youtube s9yef0qiT4M"  # portfolio/city-of-syracuse-video-production
  "youtube y2qdASz4lHk"  # portfolio/city-of-syracuse-video-production
)

# Prefer H.264 + AAC in MP4 so every browser can play the file natively.
FORMAT='bv*[ext=mp4][vcodec^=avc1]+ba[ext=m4a]/b[ext=mp4][vcodec^=avc1]/bv*[ext=mp4]+ba[ext=m4a]/bv*+ba/b'

failed=()
total=${#VIDEOS[@]}
n=0

for entry in "${VIDEOS[@]}"; do
  read -r platform id <<<"$entry"
  n=$((n + 1))
  name="$platform-$id"

  case "$platform" in
    vimeo)
      url="https://vimeo.com/$id"
      # Embed-only (domain-restricted) Vimeo videos need the site as referer.
      extra=(--referer "https://edwarddeaver.me/")
      ;;
    youtube)
      url="https://www.youtube.com/watch?v=$id"
      extra=()
      ;;
  esac

  echo
  echo "[$n/$total] $name  ($url)"

  if ! yt-dlp \
    "${COOKIE_ARGS[@]}" \
    ${extra[@]+"${extra[@]}"} \
    --download-archive "$ARCHIVE" \
    --no-playlist \
    -f "$FORMAT" \
    --merge-output-format mp4 \
    --write-thumbnail \
    --convert-thumbnails jpg \
    -o "$MEDIA_DIR/$name.%(ext)s" \
    -o "thumbnail:$THUMB_DIR/$name.%(ext)s" \
    "$url"; then
    failed+=("$name  $url")
  fi
done

echo
echo "Done. Videos in $MEDIA_DIR, thumbnails in $THUMB_DIR."
if ((${#failed[@]})); then
  echo "Failed (${#failed[@]}):"
  printf '  %s\n' "${failed[@]}"
  exit 1
fi
