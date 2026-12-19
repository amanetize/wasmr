import "./styles.css";
import { findGame, type GameProfile, gameFile, packageUrls, RUNTIME } from "./catalog";
import { type DeviceInfo, rowsFor } from "./device";
import { renderHero, setBackdrop } from "./feature";
import { el, formatBytes } from "./format";
import { cachedBytes, ensureFiles, installedVersion, registerServiceWorker, removeFiles, updateAvailable, verifyFile } from "./packages";
import { clearStats, formatLastPlayed, formatPlayTime, statsFor } from "./stats";
import { type StorageSummary, storageSummary } from "./storage";
import { checkItems, initDeviceStatus, openManageDialog, refreshDeviceStatus, showBrowserHint, showUpdatePrompt } from "./ui";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const found = findGame(new URLSearchParams(location.search).get("game"));
if (!found) {
  // Unknown or missing game: say so plainly and offer the way back.
  $("main").replaceChildren(
    el(
      "section",
      { class: "page" },
      el("h1", { class: "page-title" }, "Game not found"),
      el("p", { class: "muted" }, "That game is not in the library."),
      el("p", {}, el("a", { href: "/" }, "Back to the library")),
    ),
  );
  throw new Error("unknown game");
}
const game: GameProfile = found;
document.title = `${game.title} · wasmr`;

let device: DeviceInfo | null = null;
let summary: StorageSummary | null = null;
let remaining = packageUrls(game).reduce((n, f) => n + f.bytes, 0);

function facts(target: HTMLElement, pairs: [string, string | Node][]): void {
  target.replaceChildren(...pairs.flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)]));
}

function renderTop(): void {
  setBackdrop($("backdrop"), game);
  renderHero($("hero"), game, { rows: device ? rowsFor(device, game, remaining) : null, remaining, detailsLink: false });
  $("credits").replaceChildren(
    el("li", {}, game.keyart.credit),
    el("li", {}, game.boxart.credit),
    el("li", {}, `${game.title} © ${game.developer}. Runs on Boxedwine and Wine.`),
  );
}

function renderStorage(): void {
  if (!summary) return;
  const s = summary.games.get(game.id)!;
  const total = s.gameFiles + s.saves;
  facts($("storage-facts"), [
    ["Game files", s.gameFiles ? formatBytes(s.gameFiles) : `Not downloaded (${formatBytes(game.package.bytes)})`],
    ["Saves and settings", s.hasSaves ? formatBytes(s.saves) : "None yet"],
    [
      "Windows runtime",
      summary.runtime ? `${formatBytes(summary.runtime)}, shared by all games` : `Not downloaded (${formatBytes(RUNTIME.bytes)}, shared)`,
    ],
    ["This game uses", total ? formatBytes(total) : "Nothing yet"],
    [
      "Browser space",
      summary.usage != null && summary.quota != null
        ? `${formatBytes(summary.usage)} used of ${formatBytes(summary.quota)} allowed`
        : "Not reported by this browser",
    ],
  ]);
  ($("btn-manage") as HTMLButtonElement).disabled = total === 0 && summary.runtime === 0;
}

function renderHistory(): void {
  const st = statsFor(game.id);
  facts($("history-facts"), [
    ["Time played", formatPlayTime(st.playMs)],
    ["Last played", formatLastPlayed(st.lastPlayed)],
    ["Sessions", String(st.sessions)],
  ]);
  ($("btn-clear-history") as HTMLButtonElement).hidden = st.sessions === 0;
}

async function renderFiles(): Promise<void> {
  const f = gameFile(game);
  const have = installedVersion(f.url);
  const update = await updateAvailable(f);
  facts($("file-facts"), [
    ["Package", game.package.file],
    ["Version", have ? (update ? `${have} installed, ${f.version} available` : `${have}, up to date`) : `${f.version} (not downloaded)`],
    ["Windows runtime", `Revision ${RUNTIME.version.replace("fs", "")}`],
  ]);
  if (update) {
    $("check-result").replaceChildren(el("span", { class: "warning slow" }, "Update available. "), updateLink());
  }
}

function updateLink(): HTMLElement {
  const b = el("button", { type: "button", class: "btn-text" }, "Download the update");
  b.addEventListener("click", () => repair("Downloading the update"));
  return b;
}

/** Re-download the game package (a damaged file or an update). */
async function repair(what: string): Promise<void> {
  const out = $("check-result");
  const f = gameFile(game);
  await removeFiles([f]);
  try {
    await ensureFiles([f], (p) => (out.textContent = `${what}: ${formatBytes(p.loaded)} of ${formatBytes(p.total)}`));
    out.textContent = "Done. The game files are fresh.";
  } catch {
    out.textContent = "The download stopped. Check your connection and try again.";
  }
  await refresh();
}

$("btn-check").addEventListener("click", async () => {
  const b = $<HTMLButtonElement>("btn-check");
  const out = $("check-result");
  b.disabled = true;
  out.textContent = `Checking ${formatBytes(game.package.bytes)} of game files…`;
  const result = await verifyFile(gameFile(game));
  b.disabled = false;
  if (result === "ok") out.textContent = "All game files are intact.";
  else if (result === "missing") out.textContent = "The game is not downloaded yet. It downloads the first time you play.";
  else {
    const fix = el("button", { type: "button", class: "btn-text" }, "Download them again");
    fix.addEventListener("click", () => repair("Re-downloading"));
    out.replaceChildren("Some game files are damaged. ", fix);
  }
});

$("btn-manage").addEventListener("click", async () => {
  if (!summary) return;
  if (await openManageDialog([game], summary)) await refresh();
});

$("btn-clear-history").addEventListener("click", () => {
  clearStats(game.id);
  renderHistory();
  renderTop();
});

function renderRequirements(): void {
  if (!device) return;
  const req = game.requirements;
  const needs: Record<string, string> = {
    Browser: "Chrome, Edge or Brave 137+",
    "Processor speed": `a score of ${Math.round(req.cpuScore * 100)} or more`,
    Memory: `${req.memoryGB} GB`,
    Graphics: "WebGL 2",
    Storage: formatBytes(remaining),
  };
  $("req-checks").replaceChildren(...checkItems(rowsFor(device, game, remaining), needs));
}

function renderControls(): void {
  $("control-keys").replaceChildren(...game.controls.map(([k, a]) => el("li", {}, el("kbd", {}, k), a)));
  $("controller-note").textContent =
    game.controller === "none"
      ? "Controller: not supported yet. Play with keyboard and mouse."
      : game.controller === "partial"
        ? "Controller: partly supported. Some actions still need the keyboard."
        : "Controller: supported.";
  if (game.notes) $("controller-note").append(" ", game.notes);
}

async function refresh(): Promise<void> {
  summary = await storageSummary();
  remaining = packageUrls(game).reduce((n, f) => n + f.bytes, 0) - (await cachedBytes(packageUrls(game)));
  renderTop();
  renderStorage();
  renderHistory();
  await renderFiles();
  renderRequirements();
  if (device) refreshDeviceStatus(device, game, remaining);
}

renderTop();
renderHistory();
renderControls();
(async () => {
  await registerServiceWorker();
  await showBrowserHint();
  showUpdatePrompt();
  device = await initDeviceStatus(
    () => game,
    () => remaining,
  );
  await refresh();
})();
