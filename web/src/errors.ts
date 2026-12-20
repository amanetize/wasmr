// Error reports to Sentry, only when a DSN is configured at build time (src/config.ts).
// Without one this module does nothing and the Sentry code is never downloaded. With one,
// the SDK loads once the page is idle; errors from before that are queued and sent then.
// What is sent is listed on the About page: what failed, the game, the loading step, the
// browser and the device check result. No saves, files, play history, IP address or cookies.

import type { ExhaustiveDataCollection } from "@sentry/browser";
import { RELEASE, SENTRY_DSN } from "./config";

type Sentry = typeof import("./sentry-lite");
type Options = NonNullable<Parameters<Sentry["init"]>[0]>;
type Problem = { message: string; tags?: Record<string, string>; extra?: Record<string, unknown> };

/** SDK integrations that would add page activity, locale and time zone, or a session per page view. */
const LEFT_OUT = new Set(["Breadcrumbs", "Console", "CultureContext", "BrowserSession"]);

/** Init options: report errors with their page tag and release, and collect nothing about the person. */
export function sentryOptions(page: string, dsn: string, release: string): Options {
  return {
    dsn,
    release: release || undefined,
    // Every key is listed, so an SDK update that adds a new kind of data fails the build.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: { allow: ["game"] },
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      frameContextLines: 0,
    } satisfies ExhaustiveDataCollection,
    integrations: (all) => all.filter((i) => !LEFT_OUT.has(i.name)),
    maxBreadcrumbs: 0,
    initialScope: { tags: { page } },
    beforeSend(event) {
      // No user fields, activity trail or locale. The address keeps only the game id.
      delete event.user;
      delete event.breadcrumbs;
      if (event.contexts) delete event.contexts.culture;
      if (event.request) {
        const url = event.request.url ? new URL(event.request.url) : null;
        const game = url?.searchParams.get("game");
        event.request = url ? { url: `${url.origin}${url.pathname}${game ? `?game=${encodeURIComponent(game)}` : ""}` } : {};
      }
      return event;
    },
  };
}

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
  // Until the SDK loads, queue uncaught errors here. Once it loads, its own handlers take over.
  const onError = (e: ErrorEvent) => send(e.error instanceof Error ? e.error : { message: String(e.message) });
  const onRejection = (e: PromiseRejectionEvent) => send(e.reason instanceof Error ? e.reason : { message: String(e.reason) });
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  const load = async () => {
    const s = await import("./sentry-lite");
    s.init(sentryOptions(page, SENTRY_DSN, RELEASE));
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    sentry = s;
    for (const item of queued.splice(0)) send(item);
  };
  if ("requestIdleCallback" in window) requestIdleCallback(() => void load(), { timeout: 5000 });
  else setTimeout(() => void load(), 2000);
}
