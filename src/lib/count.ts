// Umami counts the visits. Its tracker (/floe.js, loaded in index.html) counts pages and catches
// uncaught errors with their stack. Hash routes are reported as paths (#/run/arc as /run/arc): Umami
// does not count a change of the hash alone. Without the tracker (a blocker, the desktop app, a local
// build) nothing is sent.
type Umami = {
  track: (p: (payload: Record<string, unknown>) => Record<string, unknown>) => Promise<void>;
  captureException?: (e: unknown, o?: { tags?: Record<string, string> }) => Promise<void>;
};
const umami = () => (globalThis as { umami?: Umami }).umami;

// The ?ref= of the link (?ref=reddit) goes with the first page view as utm_source, and is taken out
// of the address bar, so a link copied from it does not carry it on.
const query = new URLSearchParams(location.search);
let ref = (query.get("ref") ?? "").toLowerCase();
if (query.has("ref")) {
  query.delete("ref");
  const rest = query.toString();
  history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
}

/** A page view. */
export function view(path: string) {
  const u = umami();
  if (!u) return;
  const from = /^[a-z]{1,12}$/.test(ref) ? `?utm_source=${ref}` : "";
  ref = "";
  void u.track((p) => ({ ...p, url: path + from, title: document.title }));
}

/** An error the site caught itself, with the browser it happened in. */
export function report(e: unknown, browser: string) {
  void umami()?.captureException?.(e, { tags: { browser } });
}
