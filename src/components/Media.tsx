import manifest from "@/data/media.json";

type Src = { w: number; src: string };
type ImageEntry = { type: "image"; width: number; height: number; avif: Src[]; webp: Src[]; blur: string };
type VideoEntry = { type: "video"; width: number; height: number; src: string; poster: string; blur: string };
export type MediaEntry = ImageEntry | VideoEntry;

export function getMedia(name: string): MediaEntry | undefined {
  return (manifest as Record<string, MediaEntry>)[name];
}

/** Largest reasonable still for a media entry (used as a WebGL texture). */
export function textureSrc(name: string, maxW = 1200) {
  const m = getMedia(name);
  if (!m) return "";
  if (m.type === "video") return m.poster;
  const list = m.webp;
  return (list.find((s) => s.w >= maxW) ?? list[list.length - 1]).src;
}

const srcset = (list: Src[]) => list.map((s) => `${s.src} ${s.w}w`).join(", ");

/**
 * Responsive picture (AVIF -> WebP) or muted looping video, with the blurred placeholder
 * painted underneath so nothing pops and nothing shifts (the box keeps its aspect ratio).
 */
export function Media({
  name,
  alt,
  sizes = "100vw",
  className = "",
  priority = false,
  fit = "cover",
  playOnHover = false,
}: {
  name: string;
  alt: string;
  sizes?: string;
  className?: string;
  priority?: boolean;
  fit?: "cover" | "contain";
  playOnHover?: boolean;
}) {
  const m = getMedia(name);
  const style = { objectFit: fit, width: "100%", height: "100%" } as const;
  if (!m) {
    return <div className={`media media--missing ${className}`} aria-label={alt} role="img" data-missing={name} />;
  }
  const bg = { backgroundImage: `url(${m.blur})`, backgroundSize: "cover", backgroundPosition: "center" };
  if (m.type === "video") {
    return (
      <div className={`media ${className}`} style={bg}>
        <video
          className="media__inner"
          src={m.src}
          poster={m.poster}
          muted
          loop
          playsInline
          preload={priority ? "auto" : "metadata"}
          autoPlay={!playOnHover}
          aria-label={alt}
          width={m.width}
          height={m.height}
          style={style}
          data-hover-play={playOnHover ? "" : undefined}
        />
      </div>
    );
  }
  const fallback = m.webp[Math.min(2, m.webp.length - 1)];
  return (
    <div className={`media ${className}`} style={bg}>
      <picture>
        <source type="image/avif" srcSet={srcset(m.avif)} sizes={sizes} />
        <source type="image/webp" srcSet={srcset(m.webp)} sizes={sizes} />
        <img
          className="media__inner"
          src={fallback.src}
          alt={alt}
          width={m.width}
          height={m.height}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          style={style}
          draggable={false}
        />
      </picture>
    </div>
  );
}
