// Local static server that mirrors the production hosting rules:
// headers from the site's _headers file, correct content types and a 404 page. Usage: node scripts/static-server.mjs --root <dir> --port <n>
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

let root = process.cwd();
let port = 8080;
let host = "127.0.0.1";
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === "--root") root = resolve(process.argv[++i]);
  else if (a === "--port") port = Number(process.argv[++i]);
  else if (a === "--host") host = process.argv[++i];
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

// Headers come from the site's _headers file (Cloudflare Pages format), so the
// local server and production send the same headers. Re-read on each request.
async function loadHeaderRules() {
  let text = "";
  try {
    text = await readFile(join(root, "_headers"), "utf8");
  } catch {
    return [];
  }
  const rules = [];
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\s+$/, "");
    if (!line || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      const re = new RegExp(`^${line.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
      rules.push({ re, headers: [] });
    } else if (rules.length) {
      const t = line.trim();
      if (t.startsWith("!")) {
        rules.at(-1).headers.push([t, ""]); // "! Name" removes a header set earlier
        continue;
      }
      const i = t.indexOf(":");
      if (i > 0) rules.at(-1).headers.push([t.slice(0, i).trim(), t.slice(i + 1).trim()]);
    }
  }
  return rules;
}

async function headersFor(pathname) {
  // Pages' defaults, before the rules apply (they may override or remove them).
  const out = { "Cache-Control": "public, max-age=0, must-revalidate", "Access-Control-Allow-Origin": "*" };
  // Like Pages: a header set by two matching rules gets both values, joined with ", "
  // (use "! Name" first to replace instead); rules replace the defaults above.
  const fromRules = new Set();
  for (const rule of await loadHeaderRules()) {
    if (!rule.re.test(pathname)) continue;
    for (const [name, value] of rule.headers) {
      if (name.startsWith("!")) {
        const gone = name.slice(1).trim();
        delete out[gone];
        fromRules.delete(gone);
      } else {
        out[name] = fromRules.has(name) ? `${out[name]}, ${value}` : value;
        fromRules.add(name);
      }
    }
  }
  return out;
}

/** The file a request maps to; null outside the root, "malformed" for an undecodable path. */
function resolvePath(url) {
  const { pathname } = new URL(url, "http://localhost");
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return "malformed";
  }
  const rel = normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  const abs = join(root, rel);
  if (abs !== root && !abs.startsWith(root + sep)) return null;
  return { abs, pathname };
}

const server = createServer(async (req, res) => {
  const p = resolvePath(req.url || "/");
  const base = await headersFor(p && p !== "malformed" ? p.pathname : "/");
  if (p === "malformed") {
    res.writeHead(400, base).end("Bad request");
    return;
  }
  if (!p) {
    res.writeHead(403, base).end("Forbidden");
    return;
  }
  // Mirror Cloudflare Pages' pretty URLs: "/x.html" redirects to "/x" (query kept),
  // and "/x" serves x.html.
  if (p.pathname.endsWith(".html") && p.pathname !== "/404.html") {
    const query = (req.url || "").slice((req.url || "").indexOf("?") >>> 0);
    const target = p.pathname.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
    res.writeHead(308, { ...base, Location: target + (query.startsWith("?") ? query : "") }).end();
    return;
  }
  let file = p.abs;
  if (!extname(file) && !(await stat(file).catch(() => null))?.isDirectory()) file += ".html";
  try {
    let info = await stat(file);
    if (info.isDirectory()) {
      file = join(file, "index.html");
      info = await stat(file);
    }
    res.writeHead(200, {
      ...base,
      "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream",
      "Content-Length": info.size,
    });
    if (req.method === "HEAD") res.end();
    else createReadStream(file).pipe(res);
  } catch {
    try {
      const nf = join(root, "404.html");
      const info = await stat(nf);
      res.writeHead(404, { ...base, "Content-Type": TYPES[".html"], "Content-Length": info.size });
      createReadStream(nf).pipe(res);
    } catch {
      res.writeHead(404, base).end("Not found");
    }
  }
});

server.listen(port, host, () => console.log(`Serving ${root} at http://${host}:${port}/`));
