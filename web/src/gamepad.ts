// Controller support: reads a standard-layout gamepad (Xbox, PlayStation, most others in
// Chrome) and turns it into the keyboard and mouse input each game already understands.
// Per-game defaults live in profiles/*.json ("gamepad"); players can remap on the game
// page, saved in this browser.

import type { GameProfile } from "./catalog";

export const PAD_BUTTONS = [
  "A",
  "B",
  "X",
  "Y",
  "LB",
  "RB",
  "LT",
  "RT",
  "Back",
  "Start",
  "LS",
  "RS",
  "Up",
  "Down",
  "Left",
  "Right",
] as const;
export type PadButton = (typeof PAD_BUTTONS)[number];
/** Button index in the browser's "standard" gamepad layout. */
const STANDARD: Record<PadButton, number> = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  Back: 8,
  Start: 9,
  LS: 10,
  RS: 11,
  Up: 12,
  Down: 13,
  Left: 14,
  Right: 15,
};
export const BUTTON_LABELS: Record<PadButton, string> = {
  A: "A / Cross",
  B: "B / Circle",
  X: "X / Square",
  Y: "Y / Triangle",
  LB: "Left bumper",
  RB: "Right bumper",
  LT: "Left trigger",
  RT: "Right trigger",
  Back: "View / Share",
  Start: "Menu / Options",
  LS: "Left stick click",
  RS: "Right stick click",
  Up: "D-pad up",
  Down: "D-pad down",
  Left: "D-pad left",
  Right: "D-pad right",
};

export type Action = { type: "key"; key: string; code: string; keyCode: number } | { type: "mouse"; button: 0 | 2 } | { type: "none" };

export interface PadMapping {
  buttons: Partial<Record<PadButton, Action>>;
  leftStick: "wasd" | "arrows" | "none";
  rightStick: "mouse" | "none";
  /** Right-stick look speed, 1 (slow) to 10 (fast). */
  sensitivity: number;
  invertY: boolean;
}

/** Keys a controller can send, by KeyboardEvent.code. */
const KEYS: Record<string, { key: string; keyCode: number }> = {
  Space: { key: " ", keyCode: 32 },
  Enter: { key: "Enter", keyCode: 13 },
  Escape: { key: "Escape", keyCode: 27 },
  Tab: { key: "Tab", keyCode: 9 },
  Backspace: { key: "Backspace", keyCode: 8 },
  ShiftLeft: { key: "Shift", keyCode: 16 },
  ControlLeft: { key: "Control", keyCode: 17 },
  AltLeft: { key: "Alt", keyCode: 18 },
  ArrowUp: { key: "ArrowUp", keyCode: 38 },
  ArrowDown: { key: "ArrowDown", keyCode: 40 },
  ArrowLeft: { key: "ArrowLeft", keyCode: 37 },
  ArrowRight: { key: "ArrowRight", keyCode: 39 },
  PageUp: { key: "PageUp", keyCode: 33 },
  PageDown: { key: "PageDown", keyCode: 34 },
  ShiftRight: { key: "Shift", keyCode: 16 },
  ControlRight: { key: "Control", keyCode: 17 },
  Comma: { key: ",", keyCode: 188 },
  Period: { key: ".", keyCode: 190 },
  Slash: { key: "/", keyCode: 191 },
  Backslash: { key: "\\", keyCode: 220 },
  Semicolon: { key: ";", keyCode: 186 },
  Quote: { key: "'", keyCode: 222 },
  BracketLeft: { key: "[", keyCode: 219 },
  BracketRight: { key: "]", keyCode: 221 },
  Minus: { key: "-", keyCode: 189 },
  Equal: { key: "=", keyCode: 187 },
};
for (let c = 65; c <= 90; c++) KEYS[`Key${String.fromCharCode(c)}`] = { key: String.fromCharCode(c + 32), keyCode: c };
for (let d = 0; d <= 9; d++) KEYS[`Digit${d}`] = { key: String(d), keyCode: 48 + d };
for (let f = 1; f <= 12; f++) KEYS[`F${f}`] = { key: `F${f}`, keyCode: 111 + f };

/** A key action for a KeyboardEvent.code, or null if a controller can't send it. */
export function keyFor(code: string): Action | null {
  const k = KEYS[code];
  return k ? { type: "key", code, key: k.key, keyCode: k.keyCode } : null;
}

export function actionLabel(a: Action | undefined): string {
  if (!a || a.type === "none") return "Nothing";
  if (a.type === "mouse") return a.button === 0 ? "Left click" : "Right click";
  const names: Record<string, string> = {
    Space: "Space",
    ControlLeft: "Ctrl",
    ControlRight: "Right Ctrl",
    ShiftLeft: "Shift",
    ShiftRight: "Right Shift",
    AltLeft: "Alt",
    Escape: "Esc",
    PageUp: "Page Up",
    PageDown: "Page Down",
  };
  if (names[a.code]) return names[a.code];
  if (a.code.startsWith("Key")) return a.code.slice(3);
  if (a.code.startsWith("Digit")) return a.code.slice(5);
  if (a.code.startsWith("Arrow")) return `${a.code.slice(5)} arrow`;
  return a.key;
}

// ------------------------------------------------------------ mappings

/** Profile shorthand: "Space", "KeyE", "mouse:left", "mouse:right" or "none". */
type ShortAction = string;
export interface ProfileGamepad {
  buttons: Partial<Record<PadButton, ShortAction>>;
  leftStick?: PadMapping["leftStick"];
  rightStick?: PadMapping["rightStick"];
}

function fromShort(s: ShortAction): Action | null {
  if (s === "none") return { type: "none" };
  if (s === "mouse:left") return { type: "mouse", button: 0 };
  if (s === "mouse:right") return { type: "mouse", button: 2 };
  return keyFor(s);
}

export function defaultMapping(game: Pick<GameProfile, "gamepad">): PadMapping {
  const p = game.gamepad;
  const buttons: PadMapping["buttons"] = {};
  for (const [b, s] of Object.entries(p?.buttons ?? {})) {
    const a = fromShort(s as string);
    if (a && (PAD_BUTTONS as readonly string[]).includes(b)) buttons[b as PadButton] = a;
  }
  return { buttons, leftStick: p?.leftStick ?? "wasd", rightStick: p?.rightStick ?? "mouse", sensitivity: 5, invertY: false };
}

const storeKey = (id: string) => `wasmr.pad.${id}`;

/** The player's mapping for a game, or the game's defaults. Damaged saved mappings are ignored. */
export function loadMapping(game: GameProfile, storage: Pick<Storage, "getItem"> = localStorage): PadMapping {
  const base = defaultMapping(game);
  try {
    const saved = JSON.parse(storage.getItem(storeKey(game.id)) ?? "null") as Partial<PadMapping> | null;
    if (!saved || typeof saved !== "object") return base;
    const buttons = { ...base.buttons };
    for (const b of PAD_BUTTONS) {
      const a = saved.buttons?.[b];
      if (!a) continue;
      if (a.type === "none" || (a.type === "mouse" && (a.button === 0 || a.button === 2))) buttons[b] = a;
      else if (a.type === "key" && keyFor(a.code)) buttons[b] = keyFor(a.code)!;
    }
    return {
      buttons,
      leftStick: ["wasd", "arrows", "none"].includes(saved.leftStick as string)
        ? (saved.leftStick as PadMapping["leftStick"])
        : base.leftStick,
      rightStick: ["mouse", "none"].includes(saved.rightStick as string) ? (saved.rightStick as PadMapping["rightStick"]) : base.rightStick,
      sensitivity: Number.isFinite(saved.sensitivity)
        ? Math.min(10, Math.max(1, Math.round(saved.sensitivity as number)))
        : base.sensitivity,
      invertY: saved.invertY === true,
    };
  } catch {
    return base;
  }
}

export function saveMapping(game: GameProfile, m: PadMapping): void {
  localStorage.setItem(storeKey(game.id), JSON.stringify(m));
}

export function resetMapping(game: GameProfile): void {
  localStorage.removeItem(storeKey(game.id));
}

// ------------------------------------------------------------ input

export interface PadTarget {
  key(action: Extract<Action, { type: "key" }>, down: boolean): void;
  mouseButton(button: 0 | 2, down: boolean): void;
  mouseMove(dx: number, dy: number): void;
}

const STICK_KEYS = { wasd: ["KeyW", "KeyS", "KeyA", "KeyD"], arrows: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] } as const;
const PRESS = 0.5; // a stick direction or trigger counts as pressed past this
const RELEASE = 0.35; // ...and released below this, so it doesn't flicker at the edge
const LOOK_DEADZONE = 0.15;

/** Turns gamepad state into key presses and mouse input. Call poll() every frame. */
export class PadInput {
  /** Inputs held down, by id, with the action each one pressed. */
  private held = new Map<string, Action | undefined>();
  /** How many held inputs press each key or mouse button. */
  private holders = new Map<string, number>();
  private carry = { x: 0, y: 0 };
  private last: number | null = null;

  constructor(
    private target: PadTarget,
    public mapping: PadMapping,
  ) {}

  /** Returns true if the player did anything this frame (for idle detection). */
  poll(pad: Pick<Gamepad, "buttons" | "axes">, now: number): boolean {
    const dt = this.last === null ? 0 : Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    let active = false;

    for (const b of PAD_BUTTONS) {
      const btn = pad.buttons[STANDARD[b]];
      if (!btn) continue;
      const was = this.held.has(`b:${b}`);
      const down = was ? btn.value > RELEASE || btn.pressed : btn.pressed && btn.value >= PRESS - 0.001;
      if (down) active = true;
      if (down !== was) this.set(`b:${b}`, this.mapping.buttons[b], down);
    }

    // Left stick: four directions as keys.
    if (this.mapping.leftStick !== "none") {
      const [up, downKey, left, right] = STICK_KEYS[this.mapping.leftStick];
      const x = pad.axes[0] ?? 0;
      const y = pad.axes[1] ?? 0;
      const dirs: [string, number][] = [
        [up, -y],
        [downKey, y],
        [left, -x],
        [right, x],
      ];
      for (const [code, v] of dirs) {
        const id = `s:${code}`;
        const was = this.held.has(id);
        const down = was ? v > RELEASE : v > PRESS;
        if (down) active = true;
        if (down !== was) this.set(id, keyFor(code) ?? undefined, down);
      }
    }

    // Right stick: mouse look, with a curve for fine aim.
    if (this.mapping.rightStick === "mouse" && dt > 0) {
      const rx = pad.axes[2] ?? 0;
      const ry = pad.axes[3] ?? 0;
      const mag = Math.hypot(rx, ry);
      if (mag > LOOK_DEADZONE) {
        active = true;
        const scaled = ((mag - LOOK_DEADZONE) / (1 - LOOK_DEADZONE)) ** 1.6 / mag;
        const speed = 120 + this.mapping.sensitivity * 110; // pixels per second at full tilt
        this.carry.x += rx * scaled * speed * dt;
        this.carry.y += ry * scaled * speed * dt * (this.mapping.invertY ? -1 : 1);
        const dx = Math.trunc(this.carry.x);
        const dy = Math.trunc(this.carry.y);
        this.carry.x -= dx;
        this.carry.y -= dy;
        if (dx || dy) this.target.mouseMove(dx, dy);
      }
    }
    return active;
  }

  /** Let go of everything (pause, focus loss, controller unplugged). */
  releaseAll(): void {
    for (const id of [...this.held.keys()]) this.set(id, undefined, false);
    this.carry = { x: 0, y: 0 };
    this.last = null;
  }

  /**
   * Hold or let go of one input. Several inputs can press the same key (a trigger, the D-pad
   * and the stick in a racing game), so the key goes down with the first and up with the last.
   */
  private set(id: string, action: Action | undefined, down: boolean): void {
    if (down) this.held.set(id, action);
    else {
      action = this.held.get(id);
      this.held.delete(id);
    }
    if (!action || action.type === "none") return;
    const slot = action.type === "key" ? `k:${action.code}` : `m:${action.button}`;
    const count = (this.holders.get(slot) ?? 0) + (down ? 1 : -1);
    if (count > 0) this.holders.set(slot, count);
    else this.holders.delete(slot);
    if (down ? count !== 1 : count !== 0) return;
    if (action.type === "key") this.target.key(action, down);
    else this.target.mouseButton(action.button, down);
  }
}

/** The first connected controller with the standard layout, if any. */
export function firstPad(): Gamepad | null {
  for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && p.mapping === "standard") return p;
  return null;
}
