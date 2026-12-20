// What the Android device (src/sim/desktops/android.svelte) and the skins on it tell each other:
// colour of the status bar icons, immersive mode, navigation style, shortcuts on the home screen.
export interface Pin { title: string; url: string; b: string }

const KEY = "sim.android.pins", OPEN = "sim.android.open", NAV = "sim.android.nav", RECENT = "sim.android.recent";
function read<T>(s: Storage, k: string, d: T): T { try { const v = s.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } }
function write(s: Storage, k: string, v: unknown) { try { s.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }

class Phone {
  /** White status bar icons: the app draws a dark colour under the status bar. */
  light = $state(false);
  /** The same for the navigation bar at the bottom. */
  navLight = $state(false);
  /** Colour painted under the navigation keys when the app itself does not reach there. */
  navBg = $state("transparent");
  /** Immersive: the status and navigation bars are hidden. */
  hide = $state(false);
  /** Shortcuts made with "Add to Home screen". */
  pins = $state<Pin[]>(read<Pin[]>(localStorage, KEY, []));
  /** Navigation chosen by the user: three buttons or gestures; null = the phone's default. */
  nav = $state<"buttons" | "gesture" | null>(read(localStorage, NAV, null));
  /** Browsers opened on this phone, latest first. */
  recent = $state<string[]>(read<string[]>(sessionStorage, RECENT, []));
  /** The app asks the phone to go to its home screen (Exit in old Android apps). */
  goHome: () => void = () => {};

  reset() { this.light = false; this.navLight = false; this.navBg = "transparent"; this.hide = false; }
  bars(light: boolean, nav = light) { this.light = light; this.navLight = nav; }
  setNav(v: "buttons" | "gesture") { this.nav = v; write(localStorage, NAV, v); }
  pin(p: Pin) {
    if (this.pins.some((x) => x.url === p.url && x.b === p.b)) return false;
    this.pins = [...this.pins, p].slice(-8);
    write(localStorage, KEY, this.pins);
    return true;
  }
  unpin(p: Pin) { this.pins = this.pins.filter((x) => !(x.url === p.url && x.b === p.b)); write(localStorage, KEY, this.pins); }
  visit(id: string) { this.recent = [id, ...this.recent.filter((x) => x !== id)].slice(0, 6); write(sessionStorage, RECENT, this.recent); }
  forget(id: string) { this.recent = this.recent.filter((x) => x !== id); write(sessionStorage, RECENT, this.recent); }
  /** Leave a URL for the browser that is about to start (a shortcut of another browser). */
  leave(url: string) { write(sessionStorage, OPEN, url); }
  take(): string | null { const u = read<string | null>(sessionStorage, OPEN, null); try { sessionStorage.removeItem(OPEN); } catch { /* none */ } return u; }
}
export const phone = new Phone();
