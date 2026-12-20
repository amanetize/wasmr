import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const script = resolve(import.meta.dirname, "../../scripts/static-server.mjs");
let root = "";
let server: ChildProcess;
let base = "";

async function freePort(): Promise<number> {
  return new Promise((done) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address() as { port: number };
      s.close(() => done(port));
    });
  });
}

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "wasmr-server-"));
  writeFileSync(join(root, "index.html"), "<!doctype html><title>t</title>");
  writeFileSync(join(root, "sitemap.xml"), "<urlset/>");
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, [script, "--root", root, "--port", String(port)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise<void>((ready) => server.stdout?.once("data", () => ready()));
});

afterAll(() => {
  server.kill();
  rmSync(root, { recursive: true, force: true });
});

describe("scripts/static-server.mjs", () => {
  it("serves XML with an XML content type", async () => {
    const res = await fetch(`${base}/sitemap.xml`);
    expect(res.headers.get("content-type")).toMatch(/^application\/xml/);
  });

  it("answers a malformed address with 400 and keeps serving", async () => {
    expect((await fetch(`${base}/%E0%A4%A`)).status).toBe(400);
    expect((await fetch(`${base}/`)).status).toBe(200);
  });
});
