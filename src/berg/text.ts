// Words the iceberg and the card share.
import type { Browser } from "$lib/catalog";
import { tr } from "$lib/prefs.svelte";

export const statusText = (b: Browser) =>
  b.status === "alive" ? tr("жив", "alive") : b.status === "sunset" ? tr("закрывается", "shutting down") : tr("закрыт", "discontinued");

export const REPO = "https://github.com/yourconscience/browser-iceberg";

/** Popularity brackets as defined in research/catalog-notes.md. */
export const bracketText = (n: number) =>
  [
    "",
    tr("меньше 0,5 млн", "under 0.5M"),
    tr("0,5-5 млн", "0.5-5M"),
    tr("5-50 млн", "5-50M"),
    tr("50-500 млн", "50-500M"),
    tr("больше 500 млн", "over 500M"),
  ][n] ?? "";

/** True when the catalogue says nobody has counted the users. */
export const unmeasured = (b: Browser) => !b.evidence || /unmeasured|^no (current user|public release)/i.test(b.evidence);
/** What the card says about popularity. Nothing when the note only says that nobody counted. */
export const popularityNote = (b: Browser) => {
  const e = b.evidence ?? "";
  if (!unmeasured(b)) return e;
  if (/^unmeasured/i.test(e)) return "";
  const rest = e.replace(/^([a-z ]*unmeasured|no current user counts)[^.:;]*[.:;] */i, "");
  return rest === e || /GitHub|Flathub|Google Play|App Store|install|download|million|used by/.test(rest) ? rest[0].toUpperCase() + rest.slice(1) : "";
};

export const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};

export const browsersCount = (n: number) => tr(`${n} ${plural(n, "браузер", "браузера", "браузеров")}`, `${n} browser${n === 1 ? "" : "s"}`);

export const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
