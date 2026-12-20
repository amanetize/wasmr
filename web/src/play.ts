import "./styles.css";
import { engineUrl, findGame, type GameProfile, packageUrls } from "./catalog";
import { type CheckRow, checkDevice, limitedBrowserHint, rowsFor, verdict } from "./device";
import { initErrorReporting, reportProblem } from "./errors";
import { setBackdrop } from "./feature";
import { el, formatBytes, formatDuration } from "./format";
import { firstPad, loadMapping, PadInput } from "./gamepad";
import { IdlePointer } from "./idle-pointer";
import { picture } from "./images";
import { cachedBytes, ensureFiles, isCached, registerServiceWorker, useLatestWorker } from "./packages";
import { holdPlayLock } from "./saves";
import { sessionTracker } from "./stats";

initErrorReporting("play");

// ---- Engine page access (same origin, so the parent can reach into it) ----
interface EngineWindow extends Window {
  KeyboardEvent: typeof KeyboardEvent;
  MouseEvent: typeof MouseEvent;
  Module?: {
    _boxedwineEmscriptenMouseMove?: (dx: number, dy: number, relative: number) => void;
    pauseMainLoop?: () => void;
    resumeMainLoop?: () => void;
    boxedwineAudio?: { context?: AudioContext };
  };
}

const ICON_SOUND = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none"/></svg>`;
const ICON_MUTED = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6" fill="none"/></svg>`;

const IDLE_PAUSE_MS = 5 * 60_000;
const READY_FALLBACK_MS = 180_000;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $("stage");
const playbar = $("playbar");
const frameWrap = $("frame-wrap");
const loader = $("loader");
const stepsEl = $("steps");
const barFill = $("bar-fill");
const detail = $("loader-detail");
const loaderStatus = $("loader-status");
const message = $("message");
const toast = $("toast");
const muteBtn = $<HTMLButtonElement>("btn-mute");
const restartBtn = $<HTMLButtonElement>("btn-restart");

type StepState = "todo" | "active" | "done" | "error";
const STEPS = ["Check this computer", "Download Windows runtime", "Download the game", "Start Windows", "Start the game"] as const;
const STATE_TEXT: Record<StepState, string> = { todo: "", active: "In progress", done: "Done", error: "Failed" };
const stepState: StepState[] = STEPS.map(() => "todo");
/** Extra text in a step's state column, e.g. a download's own size or progress. Shown instead of the state word. */
const stepNote: (string | null)[] = STEPS.map(() => null);

let game: GameProfile;
// Play time counts only while the game runs: not loading, paused, or in a hidden tab.
let tracker: ReturnType<typeof sessionTracker> | null = null;
let frame: HTMLIFrameElement | null = null;
let running = false;
/** The device check, attached to error reports (when they're on). */
let lastDevice: Record<string, unknown> | null = null;
let paused = false;
let muted = false;
let lastInput = Date.now();
let pollTimer = 0;
let crashTimer = 0;
let toastTimer = 0;

// ---------------------------------------------------------------- UI helpers
function renderSteps(): void {
  stepsEl.replaceChildren(
    ...STEPS.map((label, i) =>
      el(
        "li",
        { class: `step ${stepState[i]}`, ...(stepState[i] === "active" ? { "aria-current": "step" } : {}) },
        el("span", {}, label),
        el("span", { class: "state" }, stepState[i] !== "error" && stepNote[i] ? stepNote[i] : STATE_TEXT[stepState[i]]),
      ),
    ),
  );
}

/** Announce a step to screen readers only when it starts or fails, not on every progress tick. */
function announceStep(i: number, s: StepState): void {
  const text = s === "active" ? `${STEPS[i]}…` : s === "error" ? `${STEPS[i]}: failed` : "";
  if (text && loaderStatus.textContent !== text) loaderStatus.textContent = text;
}

function setStep(i: number, s: StepState): void {
  stepState[i] = s;
  for (let j = 0; j < i; j++) if (stepState[j] !== "error") stepState[j] = "done";
  renderSteps();
  announceStep(i, s);
}

function setBar(fraction: number | null): void {
  const bar = barFill.parentElement as HTMLElement;
  bar.classList.toggle("indeterminate", fraction == null);
  barFill.style.width = fraction == null ? "" : `${Math.round(fraction * 1000) / 10}%`;
  if (fraction == null) bar.removeAttribute("aria-valuenow");
  else {
    const percent = String(Math.floor(fraction * 100));
    if (bar.getAttribute("aria-valuenow") !== percent) bar.setAttribute("aria-valuenow", percent);
  }
}

function showMessage(title: string, text: string, actions: { label: string; primary?: boolean; onClick: () => void }[]): void {
  $("message-title").textContent = title;
  $("message-text").textContent = text;
  $("message-actions").replaceChildren(
    ...actions.map((a) => {
      const b = el("button", { type: "button", class: a.primary ? "btn-play" : "btn-secondary" }, a.label);
      b.addEventListener("click", a.onClick);
      return b;
    }),
  );
  message.hidden = false;
  (message.querySelector(".btn-play") as HTMLElement | null)?.focus();
}

function hideMessage(): void {
  message.hidden = true;
}

function showToast(text: string, ms = 4000): void {
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toast.hidden = true), ms);
}

function fail(stepIndex: number, title: string, text: string): void {
  setStep(stepIndex, "error");
  reportProblem(`Play: ${title}`, { game: game?.id ?? "unknown", step: String(stepIndex) }, { device: lastDevice });
  showMessage(title, text, [
    { label: "Try again", primary: true, onClick: () => location.reload() },
    { label: "Back to library", onClick: () => (location.href = "/") },
  ]);
}

function renderChecks(rows: CheckRow[]): void {
  $("loader-checks").replaceChildren(
    ...rows.map((r) =>
      el(
        "li",
        { class: `check ${r.mark}` },
        el(
          "span",
          { class: "mark", "aria-label": r.mark },
          r.mark === "pass" ? "✓" : r.mark === "warn" ? "!" : r.mark === "fail" ? "✕" : "·",
        ),
        el("span", { class: "check-label" }, r.label),
        el("span", { class: "check-value" }, r.value),
        r.hint ? el("span", { class: "check-hint" }, r.hint) : "",
      ),
    ),
  );
}

// --------------------------------------------------------------- engine glue
function engine(): EngineWindow | null {
  return (frame?.contentWindow as EngineWindow | null) ?? null;
}

function engineDoc(): Document | null {
  try {
    return frame?.contentDocument ?? null;
  } catch {
    return null;
  }
}

/** Hide every piece of the developer shell; leave only the game canvas, scaled to fit. */
const ENGINE_CSS = `
  #loading, #controls, #console, #app > hr, .modalDialog { display: none !important; }
  html, body { background: #000 !important; }
  #dropzone { padding: 0 !important; }
  div.emscripten_border { border: 0 !important; }
  canvas.emscripten:focus { outline: none !important; }
  html.wasmr-idle-pointer, html.wasmr-idle-pointer * { cursor: none !important; }
`;

/** Games that never capture the mouse hide the pointer while it rests over the game. */
const idlePointer = new IdlePointer((idle) => {
  engineDoc()?.documentElement.classList.toggle("wasmr-idle-pointer", idle);
  frameWrap.style.cursor = idle ? "none" : "";
});

function prepareEngineDocument(doc: Document): void {
  if (doc.getElementById("wasmr-style")) return;
  const style = doc.createElement("style");
  style.id = "wasmr-style";
  style.textContent = ENGINE_CSS;
  (doc.head ?? doc.documentElement).appendChild(style);
  // The engine handles keys and mouse on its window in the capture phase and stops each event
  // there, so listeners on its document never hear them. Listen on its window instead, added
  // now, before the engine starts and adds its own: listeners on one target run in the order
  // they were added, so these run first.
  const win = doc.defaultView;
  for (const type of ["keydown", "pointerdown", "pointermove", "wheel", "touchstart"]) {
    win?.addEventListener(type, noteInput, { passive: true, capture: true });
  }
  win?.addEventListener("pointerdown", captureOnClick, true);
  win?.addEventListener("pointermove", () => idlePointer.moved(), { passive: true, capture: true });
  doc.addEventListener("pointerlockchange", () => {
    const locked = !!doc.pointerLockElement;
    if (locked) lockFailures = 0;
    playbar.classList.toggle("autohide", locked);
    hintShown = false;
    if (!locked && running && !paused && wantsMouse() && Date.now() > expectUnlockUntil) mouseHint();
  });
  watchGameCursor(doc);
  doc.addEventListener("pointerlockerror", () => {
    // A refusal can be temporary (e.g. clicking again right after Esc). Stop asking only if it keeps happening.
    if (++lockFailures >= 3) lockWorks = false;
  });
}

/** Engine log lines that mean the engine has stopped. */
const ENGINE_FAILED = /Unable to prepare|RuntimeError|Aborted\(|failed to compile/i;

/** While the game runs, look for an engine failure in new log text every 2 s. */
function watchForCrash(from: number): void {
  clearInterval(crashTimer);
  let seen = from;
  crashTimer = window.setInterval(() => {
    const log = (engineDoc()?.getElementById("output") as HTMLTextAreaElement | null)?.value;
    if (!running || log === undefined) return;
    // Recheck a little before the last position, in case a line was cut in two.
    const fresh = log.length < seen ? log : log.slice(Math.max(0, seen - 40));
    seen = log.length;
    if (!ENGINE_FAILED.test(fresh)) return;
    clearInterval(crashTimer);
    running = false;
    padInput?.releaseAll();
    tracker?.stop();
    idlePointer.stop();
    engineDoc()?.exitPointerLock?.();
    fail(4, "The game stopped", "The game ran into a problem and stopped. Trying again usually helps.");
  }, 2000);
}

function startEngine(): void {
  running = false;
  delete stage.dataset.state;
  paused = false;
  tracker?.stop();
  lockWorks = true;
  lockFailures = 0;
  hintShown = false;
  restartBtn.disabled = false;
  clearInterval(crashTimer);
  idlePointer.stop();
  // The controller bridge holds the old frame's canvas; the next padTick binds to the new one.
  padInput?.releaseAll();
  padInput = null;
  frame?.remove();
  frame = el("iframe", {
    class: "engine",
    title: `${game.title} game screen`,
    allow: "fullscreen; gamepad; autoplay; cross-origin-isolated",
    src: engineUrl(game),
  });
  frameWrap.replaceChildren(frame);
  setStep(3, "active");
  setBar(null);
  detail.textContent = "Starting Windows inside the browser.";
  loader.hidden = false;

  const t0 = performance.now();
  const autoDone = new Set<number>();
  let clickedStart = false;
  let launched = false;
  let readyAt = 0;
  clearInterval(pollTimer);
  pollTimer = window.setInterval(() => {
    const doc = engineDoc();
    if (!doc || doc.readyState === "loading" || !doc.getElementById("output")) return;
    prepareEngineDocument(doc);

    // 1. When the shell has its files ready, press its Start. Its "lock/hide mouse pointer" box
    // must be ticked at that moment: the shell reads it at launch, and unticked it tells the
    // engine never to hide the cursor, so the Mac cursor would show over every game that hides
    // its own (records/phase1.md). Once the engine is running, untick it, which turns off only
    // the shell's "capture on every click"; the player captures when the game asks (wantsMouse).
    const sb = doc.getElementById("startbtn") as HTMLButtonElement | null;
    const lock = doc.getElementById("pointerLock") as HTMLInputElement | null;
    if (!clickedStart && sb && sb.style.display !== "none" && !sb.disabled) {
      if (lock) lock.checked = true;
      sb.click();
      clickedStart = true;
    }
    if (clickedStart && lock?.checked && sb?.textContent === "Running...") lock.checked = false;

    const log = (doc.getElementById("output") as HTMLTextAreaElement).value;
    if (ENGINE_FAILED.test(log)) {
      clearInterval(pollTimer);
      fail(4, "The game could not start", "Something went wrong while starting the game. Trying again usually helps.");
      return;
    }
    if (!launched && log.includes("Launching")) {
      launched = true;
      setStep(4, "active");
      detail.textContent = `Starting ${game.title}. The game may show its own loading screen first.`;
    }
    if (launched) {
      (game.autoKeys ?? []).forEach((k, i) => {
        if (autoDone.has(i)) return;
        const hits = log.match(new RegExp(k.after, "g"))?.length ?? 0;
        if (hits < (k.occurrences ?? 1)) return;
        autoDone.add(i);
        window.setTimeout(() => sendKey(k.key, k.code, k.keyCode), k.delayMs ?? 0);
      });
    }
    if (launched && !readyAt && (log.match(new RegExp(game.ready.after, "g"))?.length ?? 0) >= (game.ready.occurrences ?? 1)) {
      readyAt = performance.now() + (game.ready.delayMs ?? 1500);
    }
    traceLog(log, t0);
    if ((readyAt && performance.now() >= readyAt) || performance.now() - t0 > READY_FALLBACK_MS) {
      clearInterval(pollTimer);
      reveal();
      watchForCrash(log.length);
    }
  }, 250);
}

/**
 * Lift the loader and hand the game straight to the player. Nothing sits over the
 * game: the first click lands inside the game frame, which is what lets the engine
 * start sound and the browser allow mouse capture.
 */
function reveal(): void {
  setStep(4, "done");
  running = true;
  startPad();
  tracker?.start();
  loader.classList.add("fade-out");
  window.setTimeout(() => {
    loader.hidden = true;
    loader.classList.remove("fade-out");
  }, 400);
  stage.dataset.state = "running";
  applyMute();
  if (game.mouse === "free") idlePointer.start();
  showToast(captureAllowed() ? "Click the game to start. Press Esc to get the mouse back." : "Click the game to start the sound.");
  focusGame();
  noteInput();
}

/**
 * A press inside the game frame: capture the mouse if the game wants it. Capture keeps the game
 * cursor and the real cursor together: these games read relative mouse movement, so without it
 * the two drift apart. The press itself still reaches the game either way.
 */
function captureOnClick(): void {
  if (!running || paused) return;
  const doc = engineDoc();
  const canvas = doc?.getElementById("canvas") as HTMLCanvasElement | null;
  if (!canvas || doc?.pointerLockElement || !wantsMouse()) return;
  try {
    const r = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
    r?.catch?.(() => {
      if (++lockFailures >= 3) lockWorks = false;
    });
  } catch {
    lockWorks = false;
  }
}

let lockWorks = true;
/** Mouse capture refusals in a row; reset when capture succeeds. */
let lockFailures = 0;
/** Until this time, a lost mouse capture was caused by the player itself (fullscreen), not by the player pressing Esc. */
let expectUnlockUntil = 0;
/** The mouse hint was shown since the game last had or lost the mouse; cursor changes don't repeat it. */
let hintShown = false;

/** This game may capture the mouse at all (profile "mouse": "free" turns it off, e.g. keyboard-driven racing). */
function captureAllowed(): boolean {
  return lockWorks && game.mouse !== "free";
}

/**
 * The game is asking for the mouse: it has hidden its own cursor, which Windows games do for
 * mouse-look. The engine mirrors the game's cursor on its canvas, "none" when hidden.
 */
function wantsMouse(): boolean {
  const canvas = engineDoc()?.getElementById("canvas") as HTMLCanvasElement | null;
  return captureAllowed() && !!canvas && canvas.style.cursor === "none";
}

/** The game wants the mouse but doesn't have it (e.g. after Esc). A hint, never a layer over the game. */
function mouseHint(): void {
  hintShown = true;
  showToast("Click the game to use the mouse. Press Esc to get it back.");
}

/** Follow the game's cursor: capture when it hides it, give the mouse back when it shows it. */
function watchGameCursor(doc: Document): void {
  const canvas = doc.getElementById("canvas");
  if (!canvas) return;
  new MutationObserver(() => {
    if (!running || paused) return;
    if (wantsMouse()) {
      if (!doc.pointerLockElement && !hintShown) mouseHint();
    } else {
      if (doc.pointerLockElement) {
        expectUnlockUntil = Date.now() + 1000;
        doc.exitPointerLock();
      }
    }
  }).observe(canvas, { attributes: true, attributeFilter: ["style"] });
}

let traced = 0;
/** Add ?debug to the play URL to log the engine's startup timeline (used to tune ready rules). */
const DEBUG = new URLSearchParams(location.search).has("debug");
/** Startup timeline in the console, used to tune each game's ready rule. */
function traceLog(log: string, t0: number): void {
  const lines = log.split("\n");
  for (; traced < lines.length - 1; traced++) {
    const line = lines[traced];
    if (DEBUG && line && !line.startsWith("[MIPS]")) console.debug(`[wasmr +${((performance.now() - t0) / 1000).toFixed(1)}s]`, line);
  }
}

function focusGame(): void {
  frame?.focus();
  engine()?.focus();
  (engineDoc()?.getElementById("canvas") as HTMLCanvasElement | null)?.focus();
}

/** Press and release a key inside the game, holding it for two frames so polled input sees it. */
function sendKey(key: string, code: string, keyCode: number): void {
  const w = engine();
  const canvas = engineDoc()?.getElementById("canvas");
  if (!w || !canvas) return;
  const init = { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true } as KeyboardEventInit;
  canvas.dispatchEvent(new w.KeyboardEvent("keydown", init));
  window.setTimeout(() => canvas.dispatchEvent(new w.KeyboardEvent("keyup", init)), 50);
}

function audioContext(): AudioContext | undefined {
  return engine()?.Module?.boxedwineAudio?.context;
}

const quietContexts = new WeakSet<AudioContext>();
/**
 * Make the engine's sound match the mute button and pause state. The engine creates its audio
 * when the game opens it, a new one after every restart, and resumes it on every key press and
 * click, so its resume is wrapped to stay quiet while muted or paused.
 */
function applyMute(): void {
  const ctx = audioContext();
  if (!ctx) return;
  if (!quietContexts.has(ctx)) {
    quietContexts.add(ctx);
    const resume = ctx.resume.bind(ctx);
    ctx.resume = () => (muted || paused ? Promise.resolve() : resume());
  }
  void (muted || paused ? ctx.suspend() : ctx.resume());
}

// ----------------------------------------------------- pause, idle, resources
function pause(reason: "hidden" | "idle"): void {
  if (!running || paused) return;
  paused = true;
  padInput?.releaseAll();
  idlePointer.stop();
  tracker?.stop();
  engine()?.Module?.pauseMainLoop?.();
  applyMute();
  engineDoc()?.exitPointerLock?.();
  const idle = reason === "idle";
  showMessage(
    idle ? "Still playing?" : "Paused",
    idle ? "The game is paused to save battery and keep your computer cool." : "The game paused while you were away.",
    [
      { label: "Resume", primary: true, onClick: resume },
      { label: "Back to library", onClick: () => (location.href = "/") },
    ],
  );
}

function resume(): void {
  if (!paused) return;
  paused = false;
  tracker?.start();
  hideMessage();
  engine()?.Module?.resumeMainLoop?.();
  applyMute();
  if (game.mouse === "free") idlePointer.start();
  if (wantsMouse() && !engineDoc()?.pointerLockElement) mouseHint();
  focusGame();
  noteInput();
}

function noteInput(): void {
  lastInput = Date.now();
  // Input in the game is when the engine may first create its audio.
  const ctx = audioContext();
  if (ctx && !quietContexts.has(ctx)) window.setTimeout(applyMute, 0);
}

// ----------------------------------------------------------------- controller
// The controller presses the game's own keys and mouse buttons (src/gamepad.ts). Keys and
// clicks go to the game's canvas like real input; look movement goes straight to the
// engine's relative-mouse call, so it works with or without mouse capture.
let padInput: PadInput | null = null;
let padFrame = 0;
let padWasPressed = false;

function padTarget(canvas: HTMLElement, w: EngineWindow) {
  const center = () => {
    const r = canvas.getBoundingClientRect();
    return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
  };
  return {
    key(a: { key: string; code: string; keyCode: number }, down: boolean) {
      const init = { key: a.key, code: a.code, keyCode: a.keyCode, which: a.keyCode, bubbles: true, cancelable: true } as KeyboardEventInit;
      canvas.dispatchEvent(new w.KeyboardEvent(down ? "keydown" : "keyup", init));
    },
    mouseButton(button: 0 | 2, down: boolean) {
      canvas.dispatchEvent(
        new w.MouseEvent(down ? "mousedown" : "mouseup", {
          ...center(),
          button,
          buttons: down ? (button === 0 ? 1 : 2) : 0,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    mouseMove(dx: number, dy: number) {
      w.Module?._boxedwineEmscriptenMouseMove?.(dx, dy, 1);
    },
  };
}

function padTick(now: number): void {
  padFrame = 0;
  const p = firstPad();
  if (!p || !running) return;
  if (paused) {
    // Any button resumes, like a console.
    const pressed = p.buttons.some((b) => b.pressed);
    if (pressed && !padWasPressed) resume();
    padWasPressed = pressed;
  } else {
    const w = engine();
    const canvas = engineDoc()?.getElementById("canvas");
    if (w && canvas) {
      padInput ??= new PadInput(padTarget(canvas, w), loadMapping(game));
      if (padInput.poll(p, now)) noteInput();
    }
    padWasPressed = p.buttons.some((b) => b.pressed);
  }
  padFrame = requestAnimationFrame(padTick);
}

function startPad(): void {
  if (!padFrame && firstPad()) padFrame = requestAnimationFrame(padTick);
}

window.addEventListener("gamepadconnected", () => {
  showToast("Controller connected. Change its buttons on the game's page.", 4000);
  startPad();
});
window.addEventListener("gamepaddisconnected", () => {
  padInput?.releaseAll();
  if (!firstPad()) showToast("Controller disconnected.", 3000);
});

// User choice (2026-12-19): idle only pauses; the game is never unloaded automatically.
function idleCheck(): void {
  if (running && !paused && Date.now() - lastInput > IDLE_PAUSE_MS) pause("idle");
}

// User choice (2026-12-19): pause 30 s after the tab is hidden, so quick tab switches don't interrupt play.
const HIDDEN_PAUSE_MS = 30_000;
let hiddenTimer = 0;
document.addEventListener("visibilitychange", () => {
  clearTimeout(hiddenTimer);
  if (document.visibilityState === "hidden") tracker?.stop();
  else if (running && !paused) tracker?.start();
  if (document.visibilityState === "hidden") hiddenTimer = window.setTimeout(() => pause("hidden"), HIDDEN_PAUSE_MS);
});

// ------------------------------------------------------------------ controls
$("btn-fullscreen").addEventListener("click", async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await stage.requestFullscreen({ navigationUI: "hide" }).catch(() => showToast("Fullscreen is not available here."));
  focusGame();
});
document.addEventListener("fullscreenchange", () => {
  const on = !!document.fullscreenElement;
  // Switching fullscreen can drop mouse capture; that's not the player pressing Esc, so no prompt.
  // The next click in the game captures again if the game wants the mouse.
  expectUnlockUntil = Date.now() + 1500;
  stage.classList.toggle("is-fullscreen", on);
  $("fullscreen-label").textContent = on ? "Exit fullscreen" : "Fullscreen";
});

restartBtn.addEventListener("click", () => {
  hideMessage();
  traced = 0;
  startEngine();
});

muteBtn.addEventListener("click", () => {
  muted = !muted;
  muteBtn.setAttribute("aria-pressed", String(muted));
  muteBtn.innerHTML = muted ? ICON_MUTED : ICON_SOUND;
  muteBtn.title = muted ? "Unmute" : "Mute";
  applyMute();
  focusGame();
});

for (const type of ["keydown", "mousedown", "mousemove"]) document.addEventListener(type, noteInput, { passive: true });
frameWrap.addEventListener("pointermove", () => idlePointer.moved(), { passive: true });

// --------------------------------------------------------------------- main
async function main(): Promise<void> {
  renderSteps();
  const found = findGame(new URLSearchParams(location.search).get("game"));
  if (!found) {
    $("play-title").textContent = "Game not found";
    showMessage("Game not found", "That game is not in the library.", [
      { label: "Back to library", primary: true, onClick: () => (location.href = "/") },
    ]);
    loader.hidden = true;
    return;
  }
  game = found;
  if (game.comingSoon) {
    $("loader-title").textContent = game.title;
    fail(
      0,
      `${game.title} is coming soon`,
      "It still has problems in the browser, so it can't be played yet. Pick another game in the library.",
    );
    return;
  }
  tracker = sessionTracker(game.id);
  document.title = `${game.title} · wasmr`;
  $("play-title").textContent = game.title;
  $("loader-title").textContent = game.title;
  stage.style.setProperty("--accent", game.accent);
  setBackdrop($("loader-backdrop"), game);
  const boxPic = picture("boxart", game.boxart.src, {
    sizes: "(max-width: 900px) 150px, 340px",
    width: game.boxart.width,
    height: game.boxart.height,
    alt: `${game.title} box art`,
    className: "box loader-box",
  });
  boxPic.querySelector("img")!.style.setProperty("--ratio", `${game.boxart.width} / ${game.boxart.height}`);
  $("loader-box").replaceWith(boxPic);
  $("loader-keys").replaceChildren(...game.controls.map(([k, a]) => el("li", {}, el("kbd", {}, k), a)));

  // 1. Device
  setStep(0, "active");
  detail.textContent = "Checking this computer…";
  const files = packageUrls(game);
  const canStore = await registerServiceWorker();
  const have = await cachedBytes(files);
  const total = files.reduce((n, f) => n + f.bytes, 0);
  // Show each download's own size from the start.
  const [runtimeFile, gameFileSpec] = files;
  const runtimeStored = await isCached(runtimeFile.url);
  const gameStored = await isCached(gameFileSpec.url);
  stepNote[1] = runtimeStored ? "Already installed" : formatBytes(runtimeFile.bytes);
  stepNote[2] = gameStored ? "Already installed" : formatBytes(gameFileSpec.bytes);
  renderSteps();
  const info = await checkDevice();
  lastDevice = {
    browser: info.browser,
    cores: info.cores,
    memoryGB: info.memoryGB,
    gpu: info.gpu,
    webgl2: info.webgl2,
    cpuScore: info.cpuScore,
  };
  const rows = rowsFor(info, game, total - have);
  renderChecks(rows);
  const v = verdict(rows);
  if (v === "unsupported") {
    const why = rows.find((r) => r.mark === "fail");
    fail(0, "This computer can't run the game", why?.hint ?? "Your browser is missing something the game needs.");
    return;
  }
  if (!canStore) {
    // Games are hosted in pieces that only stored downloads can join back together.
    fail(
      0,
      "This browser can't run games",
      "It blocks the storage games need. Open this page in Chrome, Brave or Edge, outside a private window, to play.",
    );
    return;
  }
  const hint = await limitedBrowserHint(canStore);
  if (hint) {
    const box = $("browser-hint");
    box.textContent = hint;
    box.hidden = false;
  }
  if (v === "slow") showToast("This computer may run the game slowly.", 5000);

  // 2–3. Downloads. Each step shows its own size and progress; the line under the bar is the total.
  setStep(1, "active");
  await useLatestWorker();
  try {
    await ensureFiles(files, (p) => {
      // p.loaded counts across the files still missing, runtime first.
      const runtimeDone = runtimeStored ? runtimeFile.bytes : Math.min(p.loaded, runtimeFile.bytes);
      const gameDone = gameStored ? gameFileSpec.bytes : Math.max(0, p.loaded - (runtimeStored ? 0 : runtimeFile.bytes));
      const inGame = runtimeDone >= runtimeFile.bytes;
      if (!runtimeStored) stepNote[1] = inGame ? "Done" : `${formatBytes(runtimeDone)} of ${formatBytes(runtimeFile.bytes)}`;
      if (!gameStored && inGame) stepNote[2] = `${formatBytes(gameDone)} of ${formatBytes(gameFileSpec.bytes)}`;
      setStep(inGame ? 2 : 1, "active");
      setBar((have + p.loaded) / total);
      const left = (p.total - p.loaded) / Math.max(p.bytesPerSecond, 1);
      detail.textContent = `Total ${formatBytes(have + p.loaded)} of ${formatBytes(total)} · ${formatBytes(p.bytesPerSecond)}/s · about ${formatDuration(left)} left`;
    });
  } catch (e) {
    console.warn("[wasmr] download failed:", e);
    fail(
      stepState[2] === "active" ? 2 : 1,
      "Download interrupted",
      "Check your internet connection and try again. Parts that finished are kept.",
    );
    return;
  }
  if (!runtimeStored) stepNote[1] = null;
  if (!gameStored) stepNote[2] = null;
  setStep(2, "done");
  setBar(1);
  detail.textContent = have === total ? "Installed on this computer." : "Download complete. Kept on this computer for next time.";

  holdPlayLock(game.id);
  startEngine();
  window.setInterval(idleCheck, 5000);
}

void main();
