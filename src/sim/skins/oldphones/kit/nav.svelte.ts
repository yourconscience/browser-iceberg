// Link navigation of a phone without a touch screen: a focus ring that jumps between the links and
// fields of the page, scrolling when the next one is out of sight. Works inside scaled devices.
export class LinkNav {
  /** The element around the Viewport. */
  host = $state.raw<HTMLElement | null>(null);
  /** The element under the ring. */
  cur = $state.raw<HTMLElement | null>(null);
  /** A text field was activated: the phone opens its own text entry. */
  onEdit: ((el: HTMLInputElement) => void) | null = null;
  /** Let fields take the real focus (QWERTY and touch devices); the on-screen keyboard of the visitor stays away. */
  native = false;
  /** The screen is drawn turned by 90 degrees clockwise (landscape mode of a portrait phone). */
  rot = false;

  get vp(): HTMLElement | null { return this.host?.querySelector<HTMLElement>(".vp, [data-nav]") ?? null; }

  /** Links, fields and buttons of the page in reading order. */
  items(): HTMLElement[] {
    const vp = this.vp;
    if (!vp) return [];
    return [...vp.querySelectorAll<HTMLElement>("a[href], input:not([type=hidden]), button, select")].filter((e) => e.getClientRects().length > 0);
  }
  /** Position inside the scrolled page, in unscaled pixels. */
  box(e: HTMLElement) {
    const vp = this.vp!;
    const r = e.getClientRects()[0] ?? e.getBoundingClientRect(), v = vp.getBoundingClientRect();
    if (this.rot) {
      const k = v.height / (vp.offsetWidth || 1) || 1;
      const t = (v.right - r.right) / k + vp.scrollTop, l = (r.top - v.top) / k + vp.scrollLeft;
      return { top: t, left: l, bottom: t + r.width / k, right: l + r.height / k };
    }
    const s = v.width / (vp.offsetWidth || 1) || 1;
    const top = (r.top - v.top) / s + vp.scrollTop, left = (r.left - v.left) / s + vp.scrollLeft;
    return { top, left, bottom: top + r.height / s, right: left + r.width / s };
  }
  private visible(e: HTMLElement) {
    const vp = this.vp!, b = this.box(e);
    return b.bottom > vp.scrollTop + 2 && b.top < vp.scrollTop + vp.clientHeight - 4;
  }

  set(e: HTMLElement | null, reveal = true) {
    this.cur?.classList.remove("opf");
    this.cur = e;
    if (!e) return;
    e.classList.add("opf");
    const vp = this.vp;
    if (!reveal || !vp) return;
    const b = this.box(e);
    if (b.top < vp.scrollTop + 4) vp.scrollTop = Math.max(0, b.top - 14);
    else if (b.bottom > vp.scrollTop + vp.clientHeight - 4) vp.scrollTop = b.bottom - vp.clientHeight + 14;
    if (b.left < vp.scrollLeft) vp.scrollLeft = Math.max(0, b.left - 10);
    else if (b.right > vp.scrollLeft + vp.clientWidth) vp.scrollLeft = Math.min(b.left - 10, b.right - vp.clientWidth + 10);
  }

  /** Up or down: the next link when it is near, otherwise a scroll. Returns false when nothing moved. */
  step(d: 1 | -1, dist?: number): boolean {
    const vp = this.vp;
    if (!vp) return false;
    const by = dist ?? Math.round(vp.clientHeight * 0.3);
    const list = this.items();
    let i = this.cur && this.cur.isConnected && this.visible(this.cur) ? list.indexOf(this.cur) : -1;
    let next: HTMLElement | undefined;
    if (i >= 0) next = list[i + d];
    else {
      const seen = list.filter((e) => this.visible(e));
      next = d > 0 ? seen[0] : seen[seen.length - 1];
      if (!next) next = d > 0 ? list.find((e) => this.box(e).top > vp.scrollTop) : [...list].reverse().find((e) => this.box(e).top < vp.scrollTop);
    }
    if (next) {
      const b = this.box(next);
      const near = d > 0 ? b.top < vp.scrollTop + vp.clientHeight + by : b.bottom > vp.scrollTop - by;
      if (near) { this.set(next); return true; }
    }
    return this.scroll(d * by);
  }
  /** Moves in two dimensions: the nearest element in the direction of the arrow, otherwise a scroll. */
  go(k: string, dist?: number): boolean {
    const vp = this.vp;
    if (!vp) return false;
    const v = k === "ArrowUp" || k === "ArrowDown", sign = k === "ArrowUp" || k === "ArrowLeft" ? -1 : 1;
    const by = dist ?? Math.round(vp.clientHeight * 0.3);
    const list = this.items();
    if (!this.cur || !this.cur.isConnected || !this.visible(this.cur)) {
      const seen = list.filter((e) => this.visible(e));
      const e = sign > 0 ? seen[0] : seen[seen.length - 1];
      if (e) { this.set(e); return true; }
      return v ? this.scroll(sign * by) : false;
    }
    const c = this.box(this.cur);
    const cx = (c.left + c.right) / 2, cy = (c.top + c.bottom) / 2;
    let best: HTMLElement | null = null, d = Infinity;
    for (const e of list) {
      if (e === this.cur) continue;
      const b = this.box(e);
      const along = v ? (sign > 0 ? b.top - c.bottom : c.top - b.bottom) : (sign > 0 ? b.left - c.right : c.left - b.right);
      if (along < -4) continue;
      const cross = v ? Math.max(b.left - cx, 0, cx - b.right) : Math.max(b.top - cy, 0, cy - b.bottom);
      if (!v && cross > 4) continue;
      const m = Math.max(0, along) + cross * 0.6;
      if (m < d) { d = m; best = e; }
    }
    if (best) {
      const b = this.box(best);
      if (!v || (sign > 0 ? b.top < vp.scrollTop + vp.clientHeight + by : b.bottom > vp.scrollTop - by)) { this.set(best); return true; }
    }
    return v ? this.scroll(sign * by) : false;
  }
  scroll(dy: number): boolean {
    const vp = this.vp;
    if (!vp) return false;
    const t = vp.scrollTop;
    vp.scrollTop = t + dy;
    return vp.scrollTop !== t;
  }
  page(d: 1 | -1) { return this.scroll(d * ((this.vp?.clientHeight ?? 100) - 24)); }
  top() { if (this.vp) this.vp.scrollTop = 0; this.set(null); }
  bottom() { if (this.vp) this.vp.scrollTop = this.vp.scrollHeight; this.set(null); }

  /** OK: follow the link, press the button, or edit the field under the ring. */
  click(): boolean {
    const e = this.cur;
    if (!e || !e.isConnected) return false;
    if (e instanceof HTMLInputElement && !/^(submit|button|checkbox|radio|image|reset)$/.test(e.type)) { this.edit(e); return true; }
    e.click();
    return true;
  }
  edit(e: HTMLInputElement) {
    this.set(e);
    if (this.native) { e.inputMode = "none"; e.focus(); }
    this.onEdit?.(e);
  }
  /** Send the form of a field. */
  submit(e: HTMLInputElement) { e.form?.requestSubmit(); }

  /** Put on the element around the Viewport: taps on a page's fields open the phone's text entry. */
  attach = (host: HTMLElement) => {
    this.host = host;
    const field = (t: EventTarget | null) => {
      const f = (t as Element | null)?.closest?.("input");
      return f && !/^(submit|button|checkbox|radio|image|reset)$/.test(f.type) ? f : null;
    };
    const down = (e: MouseEvent) => {
      const f = field(e.target);
      if (f) {
        if (this.native) { f.inputMode = "none"; this.set(f, false); this.onEdit?.(f); return; }
        e.preventDefault();
        this.edit(f);
        return;
      }
      const a = (e.target as Element).closest<HTMLElement>("a[href], button, input");
      if (a) this.set(a, false);
    };
    host.addEventListener("mousedown", down, true);
    return () => { host.removeEventListener("mousedown", down, true); if (this.host === host) this.host = null; };
  };
  /** A new page: the old element is gone. */
  reset(first = false) {
    this.cur = null;
    if (!first) return;
    const e = this.items().find((x) => this.visible(x));
    if (e) this.set(e, false);
  }
}
