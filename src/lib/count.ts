/** Tells the site's own server that the page was opened ("open") or a browser was started
    ("run <id>"). The server keeps only sums per day. Without such a server nothing happens.
    Not /hit: EasyPrivacy, and so Brave and uBlock, block that name. */
export function count(what: string) {
  if (import.meta.env.PROD) navigator.sendBeacon?.("/seen", what);
}
