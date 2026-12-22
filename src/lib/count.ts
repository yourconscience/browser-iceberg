/** Tells the site's own server that the page was opened ("open <source>"), a browser was started
    ("run <id>") or something broke ("err <id>"). The server keeps only sums per day. Without such a
    server nothing happens, and the desktop app sends nothing. Not /hit: EasyPrivacy, and so Brave and uBlock, block that name. */
export function count(what: string) {
  if (import.meta.env.PROD && !(globalThis as any).iceberg) navigator.sendBeacon?.("/seen", what);
}

/** Where the visitor came from, as one short name: a ?ref= in the link, else the site that linked
    here. Only the name is sent, never the address. The ?ref= is taken out of the address bar, so a
    link copied from it does not carry it on. */
export function source(): string {
  const q = new URLSearchParams(location.search), ref = q.get("ref")?.toLowerCase() ?? "";
  if (q.has("ref")) {
    q.delete("ref");
    const rest = q.toString();
    history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
  }
  if (/^[a-z]{1,12}$/.test(ref)) return ref;
  let host = "";
  try { host = document.referrer ? new URL(document.referrer).hostname : ""; } catch { /* not an address */ }
  if (!host) return "direct";
  if (host === location.hostname) return "";
  const is = (...names: string[]) => names.some((n) => host === n || host.endsWith("." + n));
  if (is("linkedin.com", "lnkd.in")) return "linkedin";
  if (is("reddit.com", "redd.it")) return "reddit";
  if (is("t.me", "telegram.org", "telegram.me")) return "telegram";
  if (is("github.com")) return "github";
  if (is("x.com", "twitter.com", "t.co")) return "x";
  if (is("news.ycombinator.com")) return "hn";
  if (/(^|\.)(google|yandex)\.[a-z.]+$/.test(host) || is("bing.com", "duckduckgo.com", "ecosia.org", "search.brave.com", "kagi.com")) return "search";
  return "other";
}

/** Counts uncaught errors, once per place and page load. Errors from browser extensions are not
    the site's and are left out. */
export function countErrors(where: () => string) {
  const seen = new Set<string>();
  const report = (foreign: boolean) => {
    const id = where();
    if (foreign || seen.has(id)) return;
    seen.add(id);
    count(`err ${id}`);
  };
  addEventListener("error", (e) => report(!!e.filename && !e.filename.startsWith(location.origin)));
  addEventListener("unhandledrejection", (e) => report(/-extension:\/\//.test(String(e.reason?.stack ?? ""))));
}

// ---------- Umami ----------
// The tracker (/floe.js, loaded in index.html) counts pages and catches uncaught errors with their
// stack. Hash routes are reported as paths (#/run/arc as /run/arc): Umami does not count a change of
// the hash alone. Without the tracker (a blocker, the desktop app, a local build) nothing happens.
type Umami = {
  track: (p: (payload: Record<string, unknown>) => Record<string, unknown>) => Promise<void>;
  captureException?: (e: unknown, o?: { tags?: Record<string, string> }) => Promise<void>;
};
const umami = () => (globalThis as { umami?: Umami }).umami;
const ref = (new URLSearchParams(location.search).get("ref") ?? "").toLowerCase();
let tagged = false;

/** A page view. The first one carries the ?ref= of the link as utm_source. */
export function view(path: string) {
  const u = umami();
  if (!u) return;
  const from = !tagged && /^[a-z]{1,12}$/.test(ref) ? `?utm_source=${ref}` : "";
  tagged = true;
  void u.track((p) => ({ ...p, url: path + from, title: document.title }));
}

/** An error the site caught itself, with the browser it happened in. */
export function report(e: unknown, browser: string) {
  void umami()?.captureException?.(e, { tags: { browser } });
}
