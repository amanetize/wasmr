// The selected game's hero and the full-screen key art behind it,
// shared by the library (home) and the game page.
import type { GameProfile } from "./catalog";
import { type CheckRow, VERDICT_TEXT, verdict } from "./device";
import { el, formatBytes } from "./format";
import { picture } from "./images";
import { formatLastPlayed, formatPlayTime, statsFor } from "./stats";

export const playUrl = (g: GameProfile) => `/play?game=${encodeURIComponent(g.id)}`;
export const gameUrl = (g: GameProfile) => `/game?game=${encodeURIComponent(g.id)}`;
export const ratio = (g: GameProfile) => `${g.boxart.width} / ${g.boxart.height}`;

/**
 * Crossfade the full-screen key art to this game's. Each game gets its own <picture> layer
 * (AVIF/WebP, sized to the screen); the new one fades in over the old, which is then removed.
 */
export function setBackdrop(backdrop: HTMLElement, g: GameProfile): void {
  document.documentElement.style.setProperty("--accent", g.accent);
  const credit = document.getElementById("art-credit");
  if (credit) credit.textContent = g.keyart.credit;
  const layers = [...backdrop.querySelectorAll<HTMLPictureElement>("picture")];
  const existing = layers.find((p) => p.dataset.game === g.id);
  const showOnly = (layer: HTMLPictureElement) => {
    layer.classList.add("on");
    for (const other of layers) {
      if (other === layer) continue;
      other.classList.remove("on");
      window.setTimeout(() => other.isConnected && !other.classList.contains("on") && other.remove(), 600);
    }
  };
  if (existing) {
    const img = existing.querySelector("img")!;
    if (img.complete) showOnly(existing);
    else img.addEventListener("load", () => showOnly(existing), { once: true });
    return;
  }
  const layer = picture("keyart", g.keyart.src, { sizes: "100vw", width: g.keyart.width, height: g.keyart.height });
  layer.dataset.game = g.id;
  const img = layer.querySelector("img")!;
  img.style.objectPosition = g.keyart.position;
  img.addEventListener("load", () => showOnly(layer), { once: true });
  backdrop.append(layer);
}

export function renderHero(
  body: HTMLElement,
  g: GameProfile,
  opts: { rows: CheckRow[] | null; remaining: number; detailsLink: boolean },
): void {
  const v = opts.rows ? verdict(opts.rows) : null;
  const play = el("a", { class: "btn-play", href: playUrl(g) }, g.comingSoon ? "Coming soon" : "Play");
  play.setAttribute("aria-label", g.comingSoon ? `${g.title} is coming soon` : `Play ${g.title}`);
  if (v === "unsupported" || g.comingSoon) {
    play.setAttribute("aria-disabled", "true");
    play.removeAttribute("href");
  }
  const stats = statsFor(g.id);
  const hint = opts.rows?.find((x) => x.mark === "fail")?.hint ?? opts.rows?.find((x) => x.mark === "warn")?.hint;
  const note: string[] = [
    g.comingSoon
      ? "Not playable yet: it still has problems in the browser."
      : opts.remaining === 0
        ? "Installed. Starts in seconds."
        : `First play downloads ${formatBytes(opts.remaining)}.`,
  ];
  if (stats.playMs > 0)
    note.push(`Played ${formatPlayTime(stats.playMs).toLowerCase()}, last ${formatLastPlayed(stats.lastPlayed).toLowerCase()}.`);

  body.replaceChildren(
    el("p", { class: "meta" }, `${g.genre} · ${g.year} · ${g.developer}${g.edition ? ` · ${g.edition}` : ""}`),
    el("h1", { class: "title" }, g.title),
    el("p", { class: "tagline" }, g.tagline),
    opts.detailsLink ? "" : el("p", { class: "about" }, g.description),
    el("div", { class: "actions" }, play, opts.detailsLink ? el("a", { class: "btn-ghost", href: gameUrl(g) }, "Details") : ""),
    el("p", { class: "install-note" }, note.join(" ")),
    v && v !== "ready" ? el("p", { class: `warning ${v}` }, hint ?? VERDICT_TEXT[v]) : "",
  );
}
