// Mac OS X in its Aqua years (10.4, 2005-2007): what the desktop (desktops/aqua.svelte) and the
// browsers running on it share. On a Mac the menu bar belongs to the program in front, so a skin
// hands its menus over here; the desktop owns the Apple menu, the Dock and where the window sits.
// One simulation runs at a time; the desktop calls aqua.reset() when it mounts.
import type { Menu, MenuItem } from "$sim/parts/menus";

class Aqua {
  /** The application menu (the bold one with the program's name). */
  app = $state.raw<MenuItem[]>([]);
  /** File, Edit, View ... of the program in front. */
  menus = $state.raw<Menu[]>([]);
  /** Minimized into the Dock. */
  min = $state(false);
  /** Hidden with Hide (⌘H): the window is gone until the program is clicked in the Dock. */
  hidden = $state(false);
  /** The green button: the window fills the screen between the menu bar and the Dock. */
  zoomed = $state(true);
  /** iCab's kiosk mode: no menu bar, no Dock, nothing but the browser. */
  kiosk = $state(false);
  /** Appearance: blue or graphite buttons and selection. */
  graphite = $state(false);
  reset() {
    this.app = []; this.menus = []; this.min = false; this.hidden = false; this.zoomed = true; this.kiosk = false;
    try { this.graphite = localStorage.getItem("desk.aqua.graphite") === "1"; } catch { this.graphite = false; }
  }
  setGraphite(v: boolean) { this.graphite = v; try { localStorage.setItem("desk.aqua.graphite", v ? "1" : "0"); } catch { /* private mode */ } }
  /** Bring the program's window back (Dock click, Show All). */
  show() { this.min = false; this.hidden = false; }
}
export const aqua = new Aqua();

/** Command-key shortcut as the menus write it. */
export const cmd = (k: string, o: { shift?: boolean; alt?: boolean } = {}) => `${o.alt ? "⌥" : ""}${o.shift ? "⇧" : ""}⌘${k}`;

/** True for ⌘ (or Ctrl on other systems) without other modifiers we do not expect. */
export const isCmd = (e: KeyboardEvent) => (e.metaKey || e.ctrlKey) && !e.altKey;

/** Host of a .ice address. */
export const hostOf = (url: string) => url.replace(/^view-source:/, "").split(/[/?#]/)[0];
export const isWeb = (url: string) => !!url && url !== "newtab" && !url.startsWith("about:") && !url.startsWith("view-source:");
