// The arrow pointer of phones with a pad or a trackball (S60, BlackBerry page view, KaiOS): a short
// press jumps to a link close by, a held key moves faster and faster, the page scrolls at the edges.
import type { LinkNav } from "./nav.svelte";

export class Pointer {
  x = $state(40);
  y = $state(44);
  w = $state(240);
  h = $state(280);
  private speed = 0;
  private last = 0;
  readonly nav: LinkNav;
  constructor(nav: LinkNav) { this.nav = nav; }

  reset(x = 40, y = 44) { this.x = x; this.y = y; }
  /** The link or field under the arrow. */
  under(): HTMLElement | null {
    const v = this.nav.vp;
    if (!v) return null;
    const x = this.x + v.scrollLeft, y = this.y + v.scrollTop;
    return this.nav.items().find((e) => { const b = this.nav.box(e); return x > b.left - 5 && x < b.right + 5 && y > b.top - 5 && y < b.bottom + 5; }) ?? null;
  }
  /** Follow a tap or the mouse: x and y as fractions of the view. */
  put(fx: number, fy: number) { this.x = fx * this.w; this.y = fy * this.h; }

  move(k: string, rep = false) {
    const v = this.nav.vp;
    if (!v) return;
    const dx = k === "ArrowLeft" ? -1 : k === "ArrowRight" ? 1 : 0, dy = k === "ArrowUp" ? -1 : k === "ArrowDown" ? 1 : 0;
    const now = performance.now();
    const quick = rep || now - this.last < 130;
    this.speed = quick ? Math.min(30, this.speed + 3) : 14;
    this.last = now;
    if (!quick && this.jump(v, dx, dy)) return;
    let x = this.x + dx * this.speed, y = this.y + dy * this.speed;
    const top = v.scrollTop, left = v.scrollLeft, { w, h } = this;
    if (y > h - 34) { v.scrollTop += y - (h - 34) + 10; y = h - 34; } else if (y < 22) { v.scrollTop += y - 32; y = 22; }
    if (x > w - 24) { v.scrollLeft += x - (w - 24) + 10; x = v.scrollLeft === left ? Math.min(w - 8, x) : w - 24; } else if (x < 14) { v.scrollLeft += x - 24; x = Math.max(4, x); }
    // The page cannot scroll further: the arrow itself goes to the edge.
    if (v.scrollTop === top && dy) y = Math.max(4, Math.min(h - 12, this.y + dy * this.speed));
    this.x = x;
    this.y = y;
    this.nav.set(this.under(), false);
  }
  private jump(v: HTMLElement, dx: number, dy: number): boolean {
    const px = this.x + v.scrollLeft, py = this.y + v.scrollTop;
    let best: HTMLElement | null = null, d = 64;
    for (const e of this.nav.items()) {
      if (e === this.nav.cur) continue;
      const b = this.nav.box(e), cx = Math.max(b.left, Math.min(px, b.right)), cy = (b.top + b.bottom) / 2;
      if (cy < v.scrollTop || cy > v.scrollTop + v.clientHeight || b.left > v.scrollLeft + v.clientWidth - 8 || b.right < v.scrollLeft) continue;
      const along = dx ? (cx - px) * dx : (cy - py) * dy, cross = dx ? Math.abs(cy - py) : Math.abs(cx - px);
      if (along < 5 || cross > (dx ? 12 : 60)) continue;
      if (along + cross < d) { d = along + cross; best = e; }
    }
    if (!best) return false;
    const b = this.nav.box(best);
    this.x = Math.min(this.w - 6, Math.max(b.left + 8, Math.min(px, b.right - 6)) - v.scrollLeft);
    this.y = (b.top + b.bottom) / 2 - v.scrollTop;
    this.nav.set(best, false);
    return true;
  }
}
