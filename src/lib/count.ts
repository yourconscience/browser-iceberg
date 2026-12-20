/** Tells the site's own server that the page was opened ("open") or a browser was started
    ("run <id>"). The server keeps only sums per day. Without such a server nothing happens. */
export function count(what: string) {
  if (import.meta.env.PROD) navigator.sendBeacon?.("/hit", what);
}
