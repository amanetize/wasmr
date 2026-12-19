// Play history, kept only in this browser. Time counts only while a game is
// actually running: not while loading, paused, or in a hidden tab.

const KEY = "wasmr.stats";

export interface GameStats {
  playMs: number;
  lastPlayed: number | null;
  sessions: number;
}

type All = Record<string, GameStats>;

function readAll(): All {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as All;
  } catch {
    return {};
  }
}

export function statsFor(id: string): GameStats {
  return readAll()[id] ?? { playMs: 0, lastPlayed: null, sessions: 0 };
}

export function clearStats(id: string): void {
  const all = readAll();
  delete all[id];
  localStorage.setItem(KEY, JSON.stringify(all));
}

function update(id: string, fn: (s: GameStats) => GameStats): void {
  const all = readAll();
  all[id] = fn(all[id] ?? { playMs: 0, lastPlayed: null, sessions: 0 });
  localStorage.setItem(KEY, JSON.stringify(all));
}

/** Tracks one play session. Call start()/stop() as play begins and pauses. */
export function sessionTracker(id: string) {
  let since: number | null = null;
  let counted = false;
  const flush = () => {
    if (since === null) return;
    const now = Date.now();
    const add = now - since;
    since = now;
    update(id, (s) => ({ ...s, playMs: s.playMs + add, lastPlayed: now }));
  };
  const timer = window.setInterval(flush, 15_000);
  addEventListener("pagehide", flush);
  return {
    start(): void {
      if (since !== null) return;
      since = Date.now();
      if (!counted) {
        counted = true;
        update(id, (s) => ({ ...s, sessions: s.sessions + 1, lastPlayed: Date.now() }));
      }
    },
    stop(): void {
      flush();
      since = null;
    },
    dispose(): void {
      flush();
      since = null;
      clearInterval(timer);
    },
  };
}

export function formatPlayTime(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 1) return ms > 0 ? "Under a minute" : "Not played yet";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function formatLastPlayed(t: number | null): string {
  if (!t) return "Never";
  const days = Math.floor((Date.now() - t) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
