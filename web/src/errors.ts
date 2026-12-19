// Error reports to Sentry, only when a DSN is configured at build time (src/config.ts).
// Without one this module does nothing and the Sentry code is never downloaded. With one,
// the SDK loads once the page is idle; errors from before that are queued and sent then.
// What is sent is listed on the About page: what failed, the game, the loading step, the
// browser and the device check result. No saves, files, play history, IP address or cookies.

import { SENTRY_DSN } from "./config";

type Sentry = typeof import("./sentry-lite");
type Problem = { message: string; tags?: Record<string, string>; extra?: Record<string, unknown> };

let sentry: Sentry | null = null;
const queued: (Error | Problem)[] = [];

function send(item: Error | Problem): void {
  if (!sentry) {
    if (queued.length < 20) queued.push(item);
    return;
  }
  if (item instanceof Error) sentry.captureException(item);
  else sentry.captureMessage(item.message, { level: "error", tags: item.tags, extra: item.extra });
}

/** Report a problem a player hit (e.g. a game that couldn't start). No-op when reporting is off. */
export function reportProblem(message: string, tags: Record<string, string> = {}, extra: Record<string, unknown> = {}): void {
  if (SENTRY_DSN) send({ message, tags, extra });
}

/** Start error reporting for this page. Safe to call on every page; does nothing without a DSN. */
export function initErrorReporting(page: string): void {
  if (!SENTRY_DSN) return;
  window.addEventListener("error", (e) => send(e.error instanceof Error ? e.error : { message: String(e.message) }));
  window.addEventListener("unhandledrejection", (e) => send(e.reason instanceof Error ? e.reason : { message: String(e.reason) }));
  const load = async () => {
    const s = await import("./sentry-lite");
    s.init({
      dsn: SENTRY_DSN,
      // Collect nothing about the person: no user fields, cookies, headers or bodies.
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] },
      tracesSampleRate: 0,
      initialScope: { tags: { page } },
      beforeSend(event) {
        // Keep the address without query details beyond the game id, and drop anything user-like.
        delete event.user;
        if (event.request) event.request = { url: event.request.url?.split("#")[0] };
        return event;
      },
    });
    sentry = s;
    for (const item of queued.splice(0)) send(item);
  };
  if ("requestIdleCallback" in window) requestIdleCallback(() => void load(), { timeout: 5000 });
  else setTimeout(() => void load(), 2000);
}
