// Pieces shared by the library, game and storage pages.
import type { GameProfile } from "./catalog";
import { type CheckRow, checkDevice, type DeviceInfo, limitedBrowserHint, rowsFor, verdict } from "./device";
import { el, formatBytes } from "./format";
import { applyUpdate, onUpdateReady, registerServiceWorker } from "./packages";
import { gamesPlaying } from "./saves";
import { othersInstalled, planBytes, type RemovePlan, removeStored, type StorageSummary } from "./storage";

const MARK_TEXT: Record<CheckRow["mark"], string> = { pass: "Pass", warn: "Warning", fail: "Fail", info: "Note" };

export function checkItems(rows: CheckRow[], needs?: Record<string, string>): HTMLElement[] {
  return rows.map((row) =>
    el(
      "li",
      { class: `check ${row.mark}` },
      el(
        "span",
        { class: "mark", "aria-hidden": "true" },
        row.mark === "pass" ? "✓" : row.mark === "warn" ? "!" : row.mark === "fail" ? "✕" : "·",
      ),
      el("span", { class: "check-label" }, el("span", { class: "visually-hidden" }, `${MARK_TEXT[row.mark]}: `), row.label),
      el(
        "span",
        { class: "check-value" },
        row.value,
        needs?.[row.label] ? el("span", { class: "check-needs" }, `Needs ${needs[row.label]}`) : "",
      ),
      row.hint ? el("span", { class: "check-hint" }, row.hint) : "",
    ),
  );
}

/** Wire the masthead's "This computer" status and its dialog. `gameFor` picks the game to check against. */
export async function initDeviceStatus(gameFor: () => GameProfile, remaining: (g: GameProfile) => number): Promise<DeviceInfo> {
  const status = document.getElementById("device-status") as HTMLButtonElement;
  const panel = document.getElementById("device-panel") as HTMLDialogElement;
  status.addEventListener("click", () => panel.showModal());
  const device = await checkDevice();
  refreshDeviceStatus(device, gameFor(), remaining(gameFor()));
  return device;
}

export function refreshDeviceStatus(device: DeviceInfo, game: GameProfile, remaining: number): CheckRow[] {
  const rows = rowsFor(device, game, remaining);
  const v = verdict(rows);
  const status = document.getElementById("device-status") as HTMLButtonElement;
  status.dataset.state = v;
  document
    .getElementById("device-status-text")!
    .replaceChildren(
      el("span", { class: "label-long" }, "This computer: "),
      v === "ready" ? "ready" : v === "slow" ? "may be slow" : "not supported",
    );
  document.getElementById("device-game")!.textContent = game.title;
  document.getElementById("device-checks")!.replaceChildren(...checkItems(rows));
  return rows;
}

/** Library, game and storage pages: offer the new version. The play page never calls this. */
export function showUpdatePrompt(): void {
  onUpdateReady(() => {
    if (document.getElementById("update-prompt")) return;
    const reload = el("button", { type: "button", class: "btn-play small" }, "Reload");
    reload.addEventListener("click", applyUpdate);
    document.body.append(
      el(
        "div",
        { class: "update-prompt", id: "update-prompt", role: "status" },
        el("span", {}, "A new version of wasmr is available."),
        reload,
      ),
    );
  });
}

export async function showBrowserHint(): Promise<boolean> {
  const canStore = await registerServiceWorker();
  const hint = await limitedBrowserHint(canStore);
  const box = document.getElementById("browser-hint");
  if (hint && box && sessionStorage.getItem("wasmr.hintClosed") !== "1") {
    const close = el("button", { type: "button", class: "notice-close", "aria-label": "Dismiss" }, "✕");
    close.addEventListener("click", () => {
      box.hidden = true;
      sessionStorage.setItem("wasmr.hintClosed", "1");
    });
    box.replaceChildren(el("span", {}, hint), close);
    box.hidden = false;
  }
  return canStore;
}

/**
 * The "Manage" dialog: pick what to remove for one or more games.
 * Resolves true when something was removed.
 */
export function openManageDialog(games: GameProfile[], summary: StorageSummary): Promise<boolean> {
  return new Promise((resolve) => {
    const ids = games.map((g) => g.id);
    const filesBytes = games.reduce((n, g) => n + (summary.games.get(g.id)?.gameFiles ?? 0), 0);
    const savesBytes = games.reduce((n, g) => n + (summary.games.get(g.id)?.saves ?? 0), 0);
    const others = othersInstalled(summary, ids);
    const name = games.length === 1 ? games[0].title : `${games.length} games`;

    const option = (key: "gameFiles" | "saves" | "runtime", label: string, bytes: number, hint: string, checked: boolean) => {
      const input = el("input", { type: "checkbox", name: key, id: `opt-${key}` });
      input.checked = checked && bytes > 0;
      input.disabled = bytes === 0;
      return el(
        "li",
        { class: "option" },
        input,
        el(
          "label",
          { for: `opt-${key}` },
          el("span", { class: "option-label" }, label),
          el("span", { class: "option-size" }, bytes ? formatBytes(bytes) : "Nothing stored"),
          el("span", { class: "option-hint" }, hint),
        ),
      );
    };

    const freed = el("p", { class: "freed" });
    const confirm = el("button", { type: "button", class: "btn-danger" }, "Remove selected");
    const cancel = el("button", { type: "button", class: "btn-secondary" }, "Cancel");
    const list = el(
      "ul",
      { class: "options" },
      option("gameFiles", "Game files", filesBytes, "Downloads again the next time you play.", true),
      option("saves", "Saves and settings", savesBytes, "Your progress and in-game settings. This can't be undone.", false),
      option(
        "runtime",
        "Shared Windows runtime",
        summary.runtime,
        others > 0
          ? `Every game needs it. ${others} other installed ${others === 1 ? "game" : "games"} will download it again (${formatBytes(summary.runtime)}).`
          : "Every game needs it. It downloads again the next time you play any game.",
        false,
      ),
    );
    const dialog = el(
      "dialog",
      { class: "device-panel manage", "aria-labelledby": "manage-title" },
      el("header", {}, el("h2", { id: "manage-title" }, `Manage ${name}`)),
      el("p", { class: "muted" }, "Choose what to remove from this computer."),
      list,
      freed,
      el("div", { class: "message-actions" }, confirm, cancel),
    );

    const plan = (): RemovePlan => ({
      games,
      gameFiles: (list.querySelector('[name="gameFiles"]') as HTMLInputElement).checked,
      saves: (list.querySelector('[name="saves"]') as HTMLInputElement).checked,
      runtime: (list.querySelector('[name="runtime"]') as HTMLInputElement).checked,
    });
    const update = () => {
      const bytes = planBytes(plan(), summary);
      freed.textContent = bytes ? `Frees ${formatBytes(bytes)}` : "Nothing selected";
      confirm.disabled = bytes === 0;
    };
    list.addEventListener("change", update);
    update();

    const close = (removed: boolean) => {
      dialog.close();
      dialog.remove();
      resolve(removed);
    };
    cancel.addEventListener("click", () => close(false));
    dialog.addEventListener("cancel", () => close(false));
    confirm.addEventListener("click", async () => {
      const p = plan();
      if (p.saves) {
        const running = await gamesPlaying(games.map((g) => g.id));
        if (running.length) {
          const names = games
            .filter((g) => running.includes(g.id))
            .map((g) => g.title)
            .join(", ");
          freed.textContent = `Close the tab where ${names} is running, then try again.`;
          return;
        }
      }
      confirm.disabled = true;
      cancel.disabled = true;
      confirm.textContent = "Removing…";
      await removeStored(p);
      close(true);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** A yes/no question in the site's dialog style. Resolves true when confirmed. */
export function confirmDialog(title: string, text: string, confirmLabel: string): Promise<boolean> {
  return new Promise((resolve) => {
    const ok = el("button", { type: "button", class: "btn-play small" }, confirmLabel);
    const cancel = el("button", { type: "button", class: "btn-secondary" }, "Cancel");
    const dialog = el(
      "dialog",
      { class: "device-panel manage", "aria-labelledby": "confirm-title" },
      el("header", {}, el("h2", { id: "confirm-title" }, title)),
      el("p", { class: "muted" }, text),
      el("div", { class: "message-actions" }, ok, cancel),
    );
    const close = (yes: boolean) => {
      dialog.close();
      dialog.remove();
      resolve(yes);
    };
    ok.addEventListener("click", () => close(true));
    cancel.addEventListener("click", () => close(false));
    dialog.addEventListener("cancel", () => close(false));
    document.body.append(dialog);
    dialog.showModal();
    cancel.focus();
  });
}
