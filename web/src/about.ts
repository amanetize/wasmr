import "./styles.css";
import { GAMES } from "./catalog";
import { SENTRY_DSN } from "./config";
import { initErrorReporting } from "./errors";
import { el } from "./format";

/** End a credit with exactly one full stop. */
const sentence = (s: string) => `${s.trim().replace(/\.+$/, "")}.`;

initErrorReporting("about");

document
  .getElementById("game-credits")
  ?.replaceChildren(
    ...GAMES.map((g) =>
      el(
        "li",
        {},
        el("strong", {}, g.title),
        ` (${g.edition}, ${g.year}), © ${g.developer}. ${sentence(g.boxart.credit)} ${sentence(g.keyart.credit)}`,
      ),
    ),
  );

if (SENTRY_DSN) {
  document
    .getElementById("error-reports")
    ?.replaceChildren(
      "When a game fails to start or the site hits an error, a report goes to ",
      el("a", { href: "https://sentry.io/privacy/", rel: "noopener" }, "Sentry"),
      ", which wasmr uses to find and fix problems. A report contains what failed, which game, the loading step, your browser and version, and the device check result. It never contains your saves, files or play history. Your IP address is not stored, and no cookies are set.",
    );
}
