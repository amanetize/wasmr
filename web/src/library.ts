import "./styles.css";
import "./showcase.css";
import { GAMES, type GameProfile, gameFile, packageUrls } from "./catalog";
import { type DeviceInfo, rowsFor, verdict } from "./device";
import { initErrorReporting } from "./errors";
import { gameUrl, playUrl, renderHero, setBackdrop } from "./feature";
import { el, formatBytes } from "./format";
import { picture } from "./images";
import { cachedBytes, isCached } from "./packages";
import { formatLastPlayed, statsFor } from "./stats";
import { initDeviceStatus, refreshDeviceStatus, showBrowserHint, showUpdatePrompt } from "./ui";

initErrorReporting("library");

const hero = document.getElementById("main")!;
const backdrop = document.getElementById("backdrop")!;
const tiles = document.getElementById("tiles") as HTMLUListElement;
const filterTabs = [...document.querySelectorAll<HTMLButtonElement>("[data-filter]")];

let device: DeviceInfo | null = null;
const cached = new Map<string, number>();
/** Installed means the game's own package is stored (the shared runtime is counted separately). */
const installed = new Set<string>();
let filter: "all" | "installed" = localStorage.getItem("wasmr.filter") === "installed" ? "installed" : "all";

const totalBytes = (g: GameProfile) => packageUrls(g).reduce((n, f) => n + f.bytes, 0);
const remainingBytes = (g: GameProfile) => totalBytes(g) - (cached.get(g.id) ?? 0);
const rowsOf = (g: GameProfile) => (device ? rowsFor(device, g, remainingBytes(g)) : null);

/** Featured games first, then the owner's order (profile "order", best first); "coming soon" games last. */
function ordered(): GameProfile[] {
  return [...GAMES].sort(
    (a, b) =>
      Number(!!a.comingSoon) - Number(!!b.comingSoon) ||
      Number(!!b.featured) - Number(!!a.featured) ||
      a.order - b.order ||
      a.title.localeCompare(b.title),
  );
}

/** A label between the featured games and the rest of the library (only when both groups are shown). */
function groupLabel(text: string): HTMLElement {
  return el("li", { class: "rail-group", role: "presentation" }, text);
}
const visible = () => ordered().filter((g) => filter === "all" || installed.has(g.id));

let selected: GameProfile = GAMES.find((g) => g.id === localStorage.getItem("wasmr.selected")) ?? ordered()[0];

function tileState(g: GameProfile): HTMLElement {
  if (g.comingSoon) return el("span", { class: "sub coming-soon" }, "Coming soon");
  const r = rowsOf(g);
  if (r && verdict(r) === "unsupported") return el("span", { class: "sub unsupported" }, "Not supported here");
  if (remainingBytes(g) === 0) return el("span", { class: "sub installed" }, "Installed");
  const last = statsFor(g.id).lastPlayed;
  return el(
    "span",
    { class: "sub" },
    last ? `Played ${formatLastPlayed(last).toLowerCase()}` : `${formatBytes(remainingBytes(g))} download`,
  );
}

function renderTiles(): void {
  const games = visible();
  for (const t of filterTabs) t.setAttribute("aria-pressed", String(t.dataset.filter === filter));
  document.getElementById("rail-count")!.textContent = filter === "all" ? `${GAMES.length} games` : `${games.length} installed`;
  if (!games.length) {
    tiles.replaceChildren(
      el(
        "li",
        { class: "rail-empty", role: "presentation" },
        "No games installed yet. Choose Library, pick a game and press Play; it stays on this computer afterwards.",
      ),
    );
    tiles.removeAttribute("aria-activedescendant");
    return;
  }
  if (!games.some((g) => g.id === selected.id)) selected = games[0];
  const grouped = games.some((g) => g.featured) && games.some((g) => !g.featured);
  const items: HTMLElement[] = [];
  games.forEach((g, i) => {
    if (grouped && i === 0) items.push(groupLabel("Featured"));
    if (grouped && !g.featured && games[i - 1]?.featured) items.push(groupLabel("Library"));
    items.push(tile(g));
  });
  tiles.replaceChildren(...items);
  tiles.setAttribute("aria-activedescendant", `tile-${selected.id}`);
}

function tile(g: GameProfile): HTMLElement {
  const li = el(
    "li",
    {
      class: ["tile", g.featured && "featured", g.comingSoon && "coming-soon"].filter(Boolean).join(" "),
      role: "option",
      id: `tile-${g.id}`,
      "aria-selected": String(g.id === selected.id),
    },
    picture("boxart", g.boxart.src, {
      sizes: "(max-width: 480px) 140px, 184px",
      width: g.boxart.width,
      height: g.boxart.height,
      lazy: true,
    }),
    el("span", { class: "name" }, g.title),
    tileState(g),
  );
  li.addEventListener("click", () => select(g));
  li.addEventListener("dblclick", () => {
    if (!g.comingSoon) location.href = playUrl(g);
  });
  return li;
}

function renderSelected(): void {
  setBackdrop(backdrop, selected);
  renderHero(hero, selected, { rows: rowsOf(selected), remaining: remainingBytes(selected), detailsLink: true });
  if (device) refreshDeviceStatus(device, selected, remainingBytes(selected));
}

function select(g: GameProfile): void {
  if (g.id === selected.id) return;
  selected = g;
  localStorage.setItem("wasmr.selected", g.id);
  renderSelected();
  for (const t of tiles.querySelectorAll<HTMLElement>(".tile")) t.setAttribute("aria-selected", String(t.id === `tile-${g.id}`));
  tiles.setAttribute("aria-activedescendant", `tile-${g.id}`);
  document.getElementById(`tile-${g.id}`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

// Keyboard, like a console home screen: arrows choose, Enter plays, I opens details.
tiles.addEventListener("keydown", (e) => {
  const games = visible();
  const i = games.findIndex((g) => g.id === selected.id);
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    const next = games[Math.min(games.length - 1, Math.max(0, i + (e.key === "ArrowRight" ? 1 : -1)))];
    if (next) select(next);
  } else if (e.key === "Home" || e.key === "End") {
    e.preventDefault();
    select(e.key === "Home" ? games[0] : games[games.length - 1]);
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (selected.comingSoon || (rowsOf(selected) && verdict(rowsOf(selected)!) === "unsupported")) return;
    location.href = playUrl(selected);
  } else if (e.key.toLowerCase() === "i") {
    e.preventDefault();
    location.href = gameUrl(selected);
  }
});

for (const t of filterTabs) {
  t.addEventListener("click", () => {
    filter = t.dataset.filter as "all" | "installed";
    localStorage.setItem("wasmr.filter", filter);
    renderTiles();
    renderSelected();
  });
}

function renderAll(): void {
  renderTiles();
  renderSelected();
}

renderAll();
tiles.focus({ preventScroll: true });

(async () => {
  await showBrowserHint();
  showUpdatePrompt();
  for (const g of GAMES) {
    cached.set(g.id, await cachedBytes(packageUrls(g)));
    if (await isCached(gameFile(g).url)) installed.add(g.id);
  }
  device = await initDeviceStatus(() => selected, remainingBytes);
  renderAll();
})();
