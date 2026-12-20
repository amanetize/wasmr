// Responsive art: AVIF with a WebP fallback at several widths (the owner's choice).
// Files come from scripts/build-images.sh: /img/<kind>/<name>-<width>.{avif,webp}

export type ArtKind = "keyart" | "boxart";

const WIDTHS: Record<ArtKind, number[]> = {
  keyart: [960, 1600, 2560],
  boxart: [240, 480, 720],
};

/** "keyart/maxpayne.jpg" -> "maxpayne" */
export function artName(src: string): string {
  return src.replace(/^.*\//, "").replace(/\.[a-z0-9]+$/i, "");
}

/** Widths built for a source this wide: never wider than the original, and at least the smallest. */
export function widthsFor(kind: ArtKind, sourceWidth: number): number[] {
  const fit = WIDTHS[kind].filter((w) => w <= sourceWidth);
  return fit.length ? fit : [WIDTHS[kind][0]];
}

function srcset(kind: ArtKind, name: string, ext: string, widths: number[]): string {
  return widths.map((w) => `/img/${kind}/${name}-${w}.${ext} ${w}w`).join(", ");
}

/**
 * Build a <picture> for a piece of art. `sizes` says how wide it is drawn,
 * so the browser fetches the smallest file that still looks sharp.
 */
export function picture(
  kind: ArtKind,
  src: string,
  opts: { sizes: string; width: number; height: number; alt?: string; className?: string; lazy?: boolean; priority?: boolean },
): HTMLPictureElement {
  const name = artName(src);
  const widths = widthsFor(kind, opts.width);
  const pic = document.createElement("picture");
  for (const [type, ext] of [
    ["image/avif", "avif"],
    ["image/webp", "webp"],
  ] as const) {
    const s = document.createElement("source");
    s.type = type;
    s.srcset = srcset(kind, name, ext, widths);
    s.sizes = opts.sizes;
    pic.append(s);
  }
  const img = document.createElement("img");
  img.src = `/img/${kind}/${name}-${widths[Math.min(1, widths.length - 1)]}.webp`;
  img.alt = opts.alt ?? "";
  img.width = opts.width;
  img.height = opts.height;
  if (opts.className) img.className = opts.className;
  if (opts.lazy) img.loading = "lazy";
  if (opts.priority) img.fetchPriority = "high";
  img.decoding = "async";
  pic.append(img);
  return pic;
}
