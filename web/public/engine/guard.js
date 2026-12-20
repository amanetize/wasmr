// Runs before any Boxedwine code on the engine page (scripts/stage-site.sh adds it as the
// page's first script). The upstream shell takes every setting from its own address, so a
// crafted link could inject markup or run another program. This guard:
//   1. stops the page unless it is framed by wasmr's own /play page;
//   2. keeps only the settings /play sends (web/src/catalog.ts engineUrl), each checked
//      against a strict pattern, and rewrites the address before the engine reads it;
//   3. applies the game's scaling setting (scale=crisp) to the engine canvases.
(() => {
  const ALLOWED = {
    app: /^[A-Za-z0-9._-]{1,80}\.zip$/,
    overlay: /^[A-Za-z0-9._-]{1,80}\.zip$/,
    p: /^[A-Za-z0-9 :._/\\-]{1,120}$/,
    // Quotes and & appear only in profiles with setup commands (catalog.ts engineUrl): cmd /c a & b.
    args: /^[A-Za-z0-9 :.,_/\\=+&"-]{0,1000}$/,
    resolution: /^\d{3,4}x\d{3,4}$/,
    bpp: /^(8|16|24|32)$/,
    registry: /^[a-z]{1,16}$/,
    auto: /^(true|false)$/,
    "wine-override": /^[a-z0-9:,]{1,64}$/,
    scale: /^(smooth|crisp)$/,
  };

  function halt(redirectHome = false) {
    window.stop(); // stop loading the engine's scripts (this would also cancel a redirect, so it goes first)
    document.documentElement.replaceChildren();
    if (redirectHome) location.replace("/");
    throw new Error("wasmr: engine page blocked");
  }

  let framedByPlayer = false;
  try {
    framedByPlayer = window.top !== window && window.top.location.origin === location.origin && window.top.location.pathname === "/play";
  } catch {
    framedByPlayer = false; // a cross-origin parent can't be read
  }
  if (!framedByPlayer) halt(window.top === window);

  const given = new URLSearchParams(location.search);
  const kept = new URLSearchParams();
  for (const [key, value] of given) {
    const pattern = Object.hasOwn(ALLOWED, key) ? ALLOWED[key] : null;
    if (!pattern) continue; // drop anything /play never sends
    if (!pattern.test(value) || kept.has(key)) halt(); // a malformed or repeated setting
    kept.set(key, value);
  }
  if (!kept.has("p") || kept.has("app") === kept.has("overlay")) halt();
  history.replaceState(null, "", `${location.pathname}?${kept.toString()}`);

  // scale=crisp keeps hard pixel edges on both engine canvases; the default blends them.
  if (kept.get("scale") === "crisp") {
    const style = document.createElement("style");
    style.textContent = "canvas.emscripten { image-rendering: pixelated; }";
    document.documentElement.appendChild(style);
  }
})();
