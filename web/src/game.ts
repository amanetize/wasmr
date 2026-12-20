import "./styles.css";
import { findGame, GAMES, type GameProfile, gameFile, packageUrls, RUNTIME } from "./catalog";
import { type DeviceInfo, rowsFor } from "./device";
import { initErrorReporting } from "./errors";
import { gameUrl, renderHero, setBackdrop } from "./feature";
import { el, formatBytes } from "./format";
import {
  type Action,
  actionLabel,
  BUTTON_LABELS,
  firstPad,
  keyFor,
  loadMapping,
  PAD_BUTTONS,
  type PadButton,
  type PadMapping,
  resetMapping,
  saveMapping,
} from "./gamepad";
import { cachedBytes, ensureFiles, installedVersion, registerServiceWorker, removeFiles, updateAvailable, verifyFile } from "./packages";
import { decodeSaveFile, downloadBlob, exportSaves, restoreSaves, SaveFileError } from "./saves";
import { clearStats, formatLastPlayed, formatPlayTime, statsFor } from "./stats";
import { type StorageSummary, storageSummary } from "./storage";
import {
  checkItems,
  confirmDialog,
  initDeviceStatus,
  openManageDialog,
  refreshDeviceStatus,
  showBrowserHint,
  showUpdatePrompt,
} from "./ui";

initErrorReporting("game");

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const found = findGame(new URLSearchParams(location.search).get("game"));
if (found) start(found);
else showNotFound();

// Unknown or missing game: say so plainly and list the games there are.
function showNotFound(): void {
  $("device-status").hidden = true;
  $("main").replaceChildren(
    el(
      "section",
      { class: "page prose" },
      el("h1", { class: "page-title" }, "Game not found"),
      el("p", { class: "page-lede" }, "That game isn't in the library. These are:"),
      el(
        "ul",
        { class: "credits-list" },
        ...[...GAMES].sort((a, b) => a.order - b.order).map((g) => el("li", {}, el("a", { href: gameUrl(g) }, g.title))),
      ),
    ),
  );
}

function start(game: GameProfile): void {
  document.title = `${game.title} · wasmr`;
  // Per-game address and description, for search engines that run scripts.
  for (const [selector, value] of [
    ['link[rel="canonical"]', `https://wasmr.pages.dev/game?game=${encodeURIComponent(game.id)}`],
    ['meta[property="og:url"]', `https://wasmr.pages.dev/game?game=${encodeURIComponent(game.id)}`],
    ['meta[property="og:title"]', `${game.title} · wasmr`],
    ['meta[property="og:description"]', game.tagline],
  ] as const) {
    document.querySelector(selector)?.setAttribute(selector.startsWith("link") ? "href" : "content", value);
  }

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
    ($("btn-export-saves") as HTMLButtonElement).disabled = !s.hasSaves;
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

  // ------------------------------------------------------------ saves
  $("btn-export-saves").addEventListener("click", async () => {
    const out = $("saves-result");
    const saved = await exportSaves([game]);
    if (!saved) {
      out.textContent = "This game has no saves yet.";
      return;
    }
    downloadBlob(saved.blob, saved.name);
    out.textContent = `Saved "${saved.name}". Import it on any computer to carry on where you left off.`;
  });

  $("btn-import-saves").addEventListener("click", () => ($("import-file") as HTMLInputElement).click());
  $("import-file").addEventListener("change", async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const out = $("saves-result");
    try {
      const saves = await decodeSaveFile(file);
      const mine = saves.games.find((g) => g.id === game.id);
      if (!mine) {
        const names = saves.games.map((g) => g.title).join(", ");
        out.textContent = `That file has saves for ${names}, not ${game.title}. Import it from that game's page or the Storage page.`;
        return;
      }
      const ok = await confirmDialog(
        `Replace ${game.title} saves?`,
        `The saves and settings on this computer will be replaced with the ones in "${file.name}". Close any tab where ${game.title} is running first.`,
        "Replace saves",
      );
      if (!ok) return;
      await restoreSaves({ ...saves, games: [mine] });
      out.textContent = "Saves imported. They load the next time you play.";
      await refresh();
    } catch (err) {
      out.textContent = err instanceof SaveFileError ? err.message : "The saves couldn't be imported. Try again.";
    }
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
      "Processor speed": `a score of ${Math.round(req.cpuScore * 100)} or more (an Apple M4 Pro scores 100)`,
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
          : "Controller: works with standard gamepads in Chrome, Edge and Brave. It presses this game's keys for you; change the buttons below.";
    if (game.notes) $("controller-note").append(" ", game.notes);
  }

  // ------------------------------------------------------------ controller mapping
  let pad: PadMapping = loadMapping(game);
  let capturing: PadButton | null = null;

  function setPad(next: PadMapping): void {
    pad = next;
    saveMapping(game, pad);
    renderPad();
  }

  /** Start or stop listening for a key for button `b`, keeping focus on that row's button. */
  function setCapturing(b: PadButton | null, focus: PadButton | null = b): void {
    capturing = b;
    renderPad();
    if (b) $("pad-status").textContent = `Press a key for ${BUTTON_LABELS[b]}, or Escape to cancel.`;
    if (focus) document.getElementById(`pad-change-${focus}`)?.focus();
  }

  function bind(b: PadButton, a: Action): void {
    capturing = null;
    setPad({ ...pad, buttons: { ...pad.buttons, [b]: a } });
    $("pad-status").textContent = `${BUTTON_LABELS[b]} now presses ${actionLabel(a)}.`;
    document.getElementById(`pad-change-${b}`)?.focus();
  }

  function renderPad(): void {
    if (game.controller === "none") return;
    $("pad").hidden = false;
    ($("pad-left") as HTMLSelectElement).value = pad.leftStick;
    ($("pad-right") as HTMLSelectElement).value = pad.rightStick;
    ($("pad-speed") as HTMLInputElement).value = String(pad.sensitivity);
    ($("pad-invert") as HTMLInputElement).checked = pad.invertY;
    $("pad-rows").replaceChildren(
      ...PAD_BUTTONS.map((b) => {
        const current = el("td", {}, capturing === b ? "Press a key…" : actionLabel(pad.buttons[b]));
        const change = el("button", { type: "button", class: "btn-text", id: `pad-change-${b}` }, capturing === b ? "Cancel" : "Change");
        change.setAttribute("aria-label", capturing === b ? `Cancel changing ${BUTTON_LABELS[b]}` : `Change ${BUTTON_LABELS[b]}`);
        change.addEventListener("click", () => setCapturing(capturing === b ? null : b, b));
        const cells = [el("th", { scope: "row" }, BUTTON_LABELS[b]), current, el("td", {}, change)];
        if (capturing === b) {
          const extra = el("span", { class: "pad-choices" });
          // Esc and Tab can't be captured from the keyboard (they cancel and move focus), so they get buttons.
          for (const [label, action] of [
            ["Left click", { type: "mouse", button: 0 }],
            ["Right click", { type: "mouse", button: 2 }],
            ["Esc key", keyFor("Escape")],
            ["Tab key", keyFor("Tab")],
            ["Nothing", { type: "none" }],
          ] as [string, Action][]) {
            const btn = el("button", { type: "button", class: "btn-text" }, label);
            btn.addEventListener("click", () => bind(b, action));
            extra.append(btn);
          }
          current.append(" or ", extra);
        }
        return el("tr", {}, ...cells);
      }),
    );
  }

  // While a button waits for a key, the next key press is bound to it. Tab still moves focus,
  // Escape cancels, and Enter or Space on another control still presses that control.
  window.addEventListener(
    "keydown",
    (e) => {
      if (!capturing || e.key === "Tab") return;
      const b = capturing;
      if (e.key === "Escape") {
        e.preventDefault();
        setCapturing(null, b);
        $("pad-status").textContent = `${BUTTON_LABELS[b]} is unchanged.`;
        return;
      }
      const target = e.target as HTMLElement;
      if (target.id !== `pad-change-${b}` && target.closest("button, a, input, select, textarea")) return;
      e.preventDefault();
      e.stopPropagation();
      const action = keyFor(e.code);
      if (!action) {
        $("pad-status").textContent = `${e.key} can't be sent by a controller. Pick another key, or press Escape to cancel.`;
        return;
      }
      bind(b, action);
    },
    true,
  );

  $("pad-left").addEventListener("change", (e) =>
    setPad({ ...pad, leftStick: (e.target as HTMLSelectElement).value as PadMapping["leftStick"] }),
  );
  $("pad-right").addEventListener("change", (e) =>
    setPad({ ...pad, rightStick: (e.target as HTMLSelectElement).value as PadMapping["rightStick"] }),
  );
  $("pad-speed").addEventListener("change", (e) => setPad({ ...pad, sensitivity: Number((e.target as HTMLInputElement).value) }));
  $("pad-invert").addEventListener("change", (e) => setPad({ ...pad, invertY: (e.target as HTMLInputElement).checked }));
  $("pad-reset").addEventListener("click", () => {
    resetMapping(game);
    pad = loadMapping(game);
    capturing = null;
    renderPad();
  });

  function showPadStatus(): void {
    const p = firstPad();
    $("pad-status").textContent = p
      ? `Connected: ${p.id.replace(/\s*\(.*$/, "")}. Your changes are saved in this browser.`
      : "No controller connected. Plug one in, or press a button on it, and it shows here.";
  }
  window.addEventListener("gamepadconnected", showPadStatus);
  window.addEventListener("gamepaddisconnected", showPadStatus);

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
  renderPad();
  showPadStatus();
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
}
