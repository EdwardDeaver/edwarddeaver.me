import "@videojs/react/video/skin.css";
import { Video, VideoPlayer as Player, VideoSkin } from "@videojs/react/video";

export interface Caption {
  src: string;
  label?: string;
  srcLang?: string;
  default?: boolean;
}

export interface Props {
  /** Video URL, e.g. "/media/clip.mp4" (files in public/media). */
  src: string;
  /** Optional AV1 version of `src`, tried first; browsers without AV1 play `src`. */
  av1Src?: string;
  /** Optional HEVC (H.265) version, tried after AV1; e.g. a 4K copy with a 1080p H.264 `src`. */
  hevcSrc?: string;
  /**
   * Media query limiting which screens get `hevcSrc` (default: large screens only,
   * so phones don't download a 4K file). Pass "all" to offer it everywhere.
   */
  hevcMedia?: string;
  /** Poster image URL shown before playback. */
  poster?: string;
  /** CSS aspect-ratio, e.g. "16 / 9" or "9 / 16". Reserves space before load. */
  aspect?: string;
  /** Storyboard WebVTT for timeline scrub previews (cues point at sprite images). */
  thumbnails?: string;
  /** WebVTT caption tracks. */
  captions?: Caption[];
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
}

// AV1 Main profile, 10-bit (what scripts/encode-av1.sh produces). Browsers that
// can't decode it (e.g. Safari without AV1 hardware) skip this <source>.
const AV1_TYPE = 'video/mp4; codecs="av01.0.08M.10, mp4a.40.2"';
// HEVC Main profile, level 5.1 (4K60), "hvc1"-tagged as Safari requires (what
// `ffmpeg -c:v libx265 -tag:v hvc1` produces). Browsers without HEVC skip it.
const HEVC_TYPE = 'video/mp4; codecs="hvc1.1.6.L153.B0, mp4a.40.2"';
const HEVC_MEDIA_DEFAULT = "(min-width: 1440px)";

/** Video.js 10 player, rendered as a React island by Video.astro. */
export default function VideoPlayer({
  src,
  av1Src,
  hevcSrc,
  hevcMedia = HEVC_MEDIA_DEFAULT,
  poster,
  aspect = "16 / 9",
  captions = [],
  thumbnails,
  autoPlay,
  muted,
  loop,
}: Props) {
  // Without a poster, a #t fragment makes the browser paint the first frame
  // instead of a black box.
  const withFirstFrame = (url: string) => (poster || url.includes("#") ? url : `${url}#t=0.001`);
  // With alternate encodings, the browser picks the first playable <source>.
  const multiSource = Boolean(av1Src || hevcSrc);

  return (
    <Player poster={poster}>
      <VideoSkin style={{ width: "100%", aspectRatio: aspect }}>
        <Video
          src={multiSource ? undefined : withFirstFrame(src)}
          playsInline
          preload={poster ? "none" : "metadata"}
          autoPlay={autoPlay}
          muted={muted ?? autoPlay}
          loop={loop}
        >
          {av1Src && <source src={withFirstFrame(av1Src)} type={AV1_TYPE} />}
          {hevcSrc && (
            <source
              src={withFirstFrame(hevcSrc)}
              type={HEVC_TYPE}
              media={hevcMedia === "all" ? undefined : hevcMedia}
            />
          )}
          {multiSource && <source src={withFirstFrame(src)} type="video/mp4" />}
          {thumbnails && <track kind="metadata" label="thumbnails" src={thumbnails} default />}
          {captions.map((c) => (
            <track
              key={c.src}
              kind="captions"
              src={c.src}
              srcLang={c.srcLang ?? "en"}
              label={c.label ?? "English"}
              default={c.default}
            />
          ))}
        </Video>
      </VideoSkin>
    </Player>
  );
}
