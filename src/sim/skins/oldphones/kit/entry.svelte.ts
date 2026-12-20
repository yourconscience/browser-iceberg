// The text entry screen of a phone without a keyboard: one line, a mode (abc, ABC, 123), completions
// from bookmarks and history for addresses. The skin draws it with EntryScreen.svelte or its own markup.
import type { Sim } from "$lib/sim.svelte";
import { MultiTap } from "./multitap.svelte";
import type { LinkNav } from "./nav.svelte";

export class EntryCtl {
  open = $state(false);
  title = $state("");
  value = $state("");
  url = $state(false);
  tap = $state.raw<MultiTap | null>(null);
  el = $state<HTMLInputElement>();
  /** The highlighted completion, -1 for the typed text. */
  sug = $state(-1);
  /** Called after the screen is left without OK. */
  oncancel: (() => void) | null = null;
  private done: (v: string) => void = () => {};
  readonly sim: Sim;
  constructor(sim: Sim) { this.sim = sim; }

  ask(title: string, value: string, done: (v: string) => void, url = false) {
    this.title = title;
    this.value = value;
    this.url = url;
    this.done = done;
    this.sug = -1;
    this.tap = new MultiTap(this.sim.lang === "ru", url);
    this.open = true;
  }
  get list(): { url: string; title: string }[] {
    if (!this.url) return [];
    const q = this.value.replace(/^https?:\/\//, "").toLowerCase();
    const out: { url: string; title: string }[] = [];
    for (const x of [...this.sim.bookmarks, ...[...this.sim.visits].reverse()]) {
      if (!out.some((o) => o.url === x.url) && (!q || x.url.includes(q) || x.title.toLowerCase().includes(q))) out.push(x);
    }
    return out.slice(0, 6);
  }
  enter(i = this.sug) {
    const v = i >= 0 && this.list[i] ? this.list[i].url : this.value;
    this.tap?.commit();
    this.open = false;
    this.done(v);
  }
  cancel() { this.tap?.commit(); this.open = false; this.oncancel?.(); }
  /** The right soft key: clears a letter, or leaves an empty field. */
  clear() { if (this.value && this.el) this.tap?.key(this.el, "Backspace"); else this.cancel(); }

  /** Keys while open; true when used. */
  key(k: string, typing: boolean): boolean {
    if (!this.open) return false;
    if (k === "Enter" || k === "SoftLeft") { this.enter(); return true; }
    if (k === "SoftRight") { this.clear(); return true; }
    if (k === "Escape" || (k === "GoBack" && !this.value)) { this.cancel(); return true; }
    const n = this.list.length;
    if (n && (k === "ArrowDown" || k === "ArrowUp")) { this.sug = Math.max(-1, Math.min(n - 1, this.sug + (k === "ArrowDown" ? 1 : -1))); return true; }
    if (typing) { this.sug = -1; return false; }
    this.sug = -1;
    if (this.el && this.tap?.key(this.el, k)) return true;
    return !/^(EndCall|Call)$/.test(k);
  }
  /** Fields of the page are edited here; a form with one field is sent at once. */
  bind(nav: LinkNav, title: () => string) {
    nav.onEdit = (el) => this.ask(title(), el.value, (v) => {
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      const f = el.form;
      if (f && f.querySelectorAll("input:not([type=submit]):not([type=hidden])").length === 1) f.requestSubmit();
    });
  }
}
