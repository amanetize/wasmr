import { afterEach, describe, expect, it, vi } from "vitest";
import { sentryOptions } from "./errors";
import * as sentry from "./sentry-lite";

const DSN = "https://public@o1.ingest.de.sentry.io/1";

type Sent = Record<string, unknown> & {
  breadcrumbs?: unknown[];
  contexts?: Record<string, unknown>;
  request?: { url?: string; headers?: unknown };
  tags?: Record<string, string>;
  user?: unknown;
  release?: string;
};

/** Start the real SDK with wasmr's options and a fake transport, and collect the events it would send. */
function startWithFakeTransport(release: string): Sent[] {
  const sent: Sent[] = [];
  sentry.init({
    ...sentryOptions("play", DSN, release),
    transport: () => ({
      send: async (envelope) => {
        const items = envelope[1] as [{ type: string }, unknown][];
        for (const [header, body] of items) if (header.type === "event") sent.push(body as Sent);
        return {};
      },
      flush: async () => true,
    }),
  });
  return sent;
}

describe("error reports", () => {
  it("send what failed, the tags and the release, and nothing about the person or their activity", async () => {
    const sent = startWithFakeTransport("abc123");
    sentry.captureMessage("Play: could not start", {
      level: "error",
      tags: { game: "halflife", step: "2" },
      extra: { device: { cores: 8 } },
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(sent).toHaveLength(1);
    const event = sent[0];
    expect(event.message).toBe("Play: could not start");
    expect(event.release).toBe("abc123");
    expect(event.tags).toMatchObject({ page: "play", game: "halflife", step: "2" });
    expect(event.user).toBeUndefined();
    expect(event.breadcrumbs ?? []).toEqual([]);
    expect(event.contexts?.culture).toBeUndefined();
  });

  it("leave out integrations that collect activity, locale or sessions", () => {
    const keep = sentryOptions("play", DSN, "").integrations;
    const names = ["Breadcrumbs", "CultureContext", "BrowserSession", "Console", "GlobalHandlers"].map((name) => ({
      name,
      setupOnce() {},
    }));
    expect(typeof keep).toBe("function");
    const kept = (keep as (all: typeof names) => typeof names)(names).map((i) => i.name);
    expect(kept).toEqual(["GlobalHandlers"]);
  });

  it("set no release when the build has none", () => {
    expect(sentryOptions("play", DSN, "").release).toBeUndefined();
  });

  it("send the page address with only the game id, and no headers", () => {
    const scrub = sentryOptions("play", DSN, "").beforeSend!;
    const event = scrub(
      {
        type: undefined,
        user: { id: "x" },
        breadcrumbs: [{ message: "click" }],
        contexts: { culture: { locale: "en-IN", timezone: "Asia/Kolkata" } },
        request: { url: "https://wasmr.pages.dev/play?game=halflife&debug&other=1#frag", headers: { "User-Agent": "x" } },
      },
      {},
    ) as unknown as Sent;
    expect(event.user).toBeUndefined();
    expect(event.breadcrumbs).toBeUndefined();
    expect(event.contexts?.culture).toBeUndefined();
    expect(event.request).toEqual({ url: "https://wasmr.pages.dev/play?game=halflife" });
  });
});

describe("initErrorReporting", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.doUnmock("./sentry-lite");
    vi.resetModules();
  });

  it("queues errors until the SDK loads, then leaves uncaught errors to the SDK alone", async () => {
    vi.stubEnv("VITE_SENTRY_DSN", DSN);
    const captureMessage = vi.fn();
    vi.doMock("./sentry-lite", () => ({ init: vi.fn(), captureException: vi.fn(), captureMessage }));
    let idle: () => void = () => {};
    const win = Object.assign(new EventTarget(), { requestIdleCallback: (cb: () => void) => (idle = cb) });
    vi.stubGlobal("window", win);
    vi.stubGlobal("requestIdleCallback", win.requestIdleCallback);
    vi.resetModules();
    const { initErrorReporting } = await import("./errors");
    initErrorReporting("play");

    const rejection = (reason: unknown) => Object.assign(new Event("unhandledrejection"), { reason });
    win.dispatchEvent(rejection("early"));
    idle();
    await vi.waitFor(() => expect(captureMessage).toHaveBeenCalledTimes(1));
    expect(captureMessage).toHaveBeenCalledWith("early", expect.objectContaining({ level: "error" }));

    win.dispatchEvent(rejection("late"));
    await new Promise((r) => setTimeout(r, 20));
    expect(captureMessage).toHaveBeenCalledTimes(1);
  });
});
