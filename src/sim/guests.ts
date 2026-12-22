// One listener on the bridge for all guests of the page.
import { bridge, type GuestEvent } from "$lib/web/real";

const all = new Set<(e: GuestEvent) => void>();
bridge?.on((e) => all.forEach((fn) => fn(e)));
export function listen(fn: (e: GuestEvent) => void) {
  all.add(fn);
  return () => { all.delete(fn); };
}
