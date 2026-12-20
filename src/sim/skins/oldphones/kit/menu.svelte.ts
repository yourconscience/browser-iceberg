// Menus and lists driven by the D-pad, soft keys and digits. One controller holds a stack of lists,
// so submenus open over their parent and the right soft key goes one level up.
import type { MenuItem } from "$sim/parts/menus";

export interface Item extends MenuItem {
  icon?: string;
  /** Second line or value on the right. */
  sub?: string;
  value?: string;
  id?: string;
  items?: Item[];
}
export interface Level { title: string; items: Item[]; sel: number; id?: string }

export class MenuCtl {
  stack = $state<Level[]>([]);
  /** Digits 1-9 pick an item. */
  digits = true;
  wrap = true;
  onclose: (() => void) | null = null;

  get open() { return this.stack.length > 0; }
  get top(): Level | undefined { return this.stack[this.stack.length - 1]; }
  get item(): Item | undefined { return this.top?.items[this.top.sel]; }

  show(items: Item[], title = "", id?: string) {
    const list = items.filter((x) => !x.sep);
    this.stack = [{ title, items: list, sel: Math.max(0, list.findIndex((x) => !x.disabled)), id }];
  }
  push(items: Item[], title = "", id?: string, sel?: number) {
    const list = items.filter((x) => !x.sep);
    this.stack.push({ title, items: list, sel: sel ?? Math.max(0, list.findIndex((x) => !x.disabled)), id });
  }
  toggle(items: Item[], title = "", id?: string) { if (this.open) this.close(); else this.show(items, title, id); }
  back() { if (this.stack.length > 1) this.stack.pop(); else this.close(); }
  close() { const was = this.open; this.stack = []; if (was) this.onclose?.(); }
  move(d: number) {
    const l = this.top;
    if (!l || !l.items.length) return;
    const n = l.items.length;
    let i = l.sel;
    for (let g = 0; g < n; g++) {
      i += Math.sign(d);
      if (i < 0 || i >= n) { if (!this.wrap) return; i = (i + n) % n; }
      if (!l.items[i].disabled) break;
    }
    l.sel = i;
  }
  pick(i?: number) {
    const l = this.top;
    if (!l) return;
    if (i !== undefined) l.sel = i;
    const it = l.items[l.sel];
    if (!it || it.disabled) return;
    if (it.items) { this.push(it.items as Item[], it.label); return; }
    this.close();
    it.act?.();
  }
  /** Keys while open; true when used. */
  key(k: string): boolean {
    if (!this.open) return false;
    if (k === "ArrowUp") this.move(-1);
    else if (k === "ArrowDown") this.move(1);
    else if (k === "Enter" || k === "SoftLeft") this.pick();
    else if (k === "ArrowRight") { if (this.item?.items) this.pick(); }
    else if (k === "ArrowLeft" || k === "SoftRight" || k === "GoBack" || k === "Escape" || k === "Backspace") { if (k !== "ArrowLeft" || this.stack.length > 1) this.back(); }
    else if (this.digits && /^[1-9]$/.test(k) && this.top!.items[+k - 1]) this.pick(+k - 1);
    return true;
  }
}

/** Keep the selected row of a list in view. Use as {@attach reveal(selected)} on the row. */
export const reveal = (on: boolean) => (el: HTMLElement) => {
  if (!on) return;
  const p = el.closest<HTMLElement>("[data-scroll]");
  if (!p) return;
  const top = el.offsetTop, bottom = top + el.offsetHeight;
  if (top < p.scrollTop) p.scrollTop = top;
  else if (bottom > p.scrollTop + p.clientHeight) p.scrollTop = bottom - p.clientHeight;
};
