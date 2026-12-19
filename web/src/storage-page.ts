import "./styles.css";
import { GAMES, type GameProfile, packageUrls } from "./catalog";
import { gameUrl } from "./feature";
import { el, formatBytes } from "./format";
import { cachedBytes } from "./packages";
import { formatLastPlayed, statsFor } from "./stats";
import { type StorageSummary, storageSummary } from "./storage";
import { initDeviceStatus, openManageDialog, showBrowserHint, showUpdatePrompt } from "./ui";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const rowsEl = $("storage-rows");
const removeSelected = $<HTMLButtonElement>("btn-remove-selected");
const selected = new Set<string>();
let summary: StorageSummary | null = null;

function render(): void {
  if (!summary) return;
  const s = summary;
  let ours = s.runtime;
  for (const g of s.games.values()) ours += g.gameFiles + g.saves;

  $("usage-line").textContent =
    s.quota != null
      ? `wasmr is using ${formatBytes(ours)} of the ${formatBytes(s.quota)} this browser allows.`
      : `wasmr is using ${formatBytes(ours)}.`;
  $("usage-fill").style.width = s.quota ? `${Math.min(100, (ours / s.quota) * 100).toFixed(1)}%` : "0";
  $("persist-line").textContent =
    s.persisted === true
      ? "This browser has agreed to keep these files until you remove them."
      : s.persisted === false
        ? "This browser may clear these files if the computer runs low on space."
        : "";

  const stored = GAMES.filter((g) => {
    const x = s.games.get(g.id)!;
    return x.gameFiles + x.saves > 0;
  });
  if (!stored.length) {
    rowsEl.replaceChildren(
      el(
        "tr",
        {},
        el("td", { colspan: "6", class: "empty" }, "Nothing stored yet. Games download the first time you play them, then stay here."),
      ),
    );
  } else {
    rowsEl.replaceChildren(...stored.map((g) => row(g)));
  }
  $("runtime-size").textContent = s.runtime ? formatBytes(s.runtime) : "Not downloaded";
  for (const id of [...selected]) if (!stored.some((g) => g.id === id)) selected.delete(id);
  updateSelection();
}

function row(g: GameProfile): HTMLElement {
  const x = summary!.games.get(g.id)!;
  const box = el("input", { type: "checkbox", id: `sel-${g.id}`, "aria-label": `Select ${g.title}` });
  box.checked = selected.has(g.id);
  box.addEventListener("change", () => {
    if (box.checked) selected.add(g.id);
    else selected.delete(g.id);
    updateSelection();
  });
  const manage = el("button", { type: "button", class: "btn-text" }, "Manage");
  manage.addEventListener("click", async () => {
    if (await openManageDialog([g], summary!)) await refresh();
  });
  return el(
    "tr",
    {},
    el("td", {}, box),
    el("th", { scope: "row" }, el("a", { href: gameUrl(g) }, g.title)),
    el("td", { class: "num" }, x.gameFiles ? formatBytes(x.gameFiles) : "Not downloaded"),
    el("td", { class: "num" }, x.hasSaves ? formatBytes(x.saves) : "None"),
    el("td", {}, formatLastPlayed(statsFor(g.id).lastPlayed)),
    el("td", {}, manage),
  );
}

function updateSelection(): void {
  removeSelected.disabled = selected.size === 0;
  $("selected-count").textContent = selected.size ? `${selected.size} selected` : "";
}

removeSelected.addEventListener("click", async () => {
  if (!summary || !selected.size) return;
  const games = GAMES.filter((g) => selected.has(g.id));
  if (await openManageDialog(games, summary)) {
    selected.clear();
    await refresh();
  }
});

async function refresh(): Promise<void> {
  summary = await storageSummary();
  render();
}

(async () => {
  await showBrowserHint();
  showUpdatePrompt();
  // The masthead status checks against the game last chosen in the library.
  const firstStored = GAMES.find((g) => g.id === localStorage.getItem("wasmr.selected")) ?? GAMES[0];
  const remaining = async (g: GameProfile) => packageUrls(g).reduce((n, f) => n + f.bytes, 0) - (await cachedBytes(packageUrls(g)));
  const rem = await remaining(firstStored);
  await initDeviceStatus(
    () => firstStored,
    () => rem,
  );
  await refresh();
})();
