// Text entry on twelve keys: press 2 three times for "c". The field is a real input, so the computer
// keyboard, the caret and paste work too; the phone keys edit it through this class.
export type TapMode = "abc" | "Abc" | "ABC" | "123" | "абв" | "Абв";

const LAT: Record<string, string> = { "1": ".,?!1@:;-_()'/&%", "2": "abc2", "3": "def3", "4": "ghi4", "5": "jkl5", "6": "mno6", "7": "pqrs7", "8": "tuv8", "9": "wxyz9", "0": " 0\n" };
const CYR: Record<string, string> = { "1": ".,?!1@:;-_()'/&%", "2": "абвг2", "3": "дежзё3", "4": "ийкл4", "5": "мноп5", "6": "рсту6", "7": "фхцч7", "8": "шщъы8", "9": "ьэюя9", "0": " 0" };
const URL1 = "./:-1_?=&@";
const SYMBOLS = "./:-_@?!=&#+*()";

export function insertText(el: HTMLInputElement | HTMLTextAreaElement, s: string, select = false) {
  const a = el.selectionStart ?? el.value.length, z = el.selectionEnd ?? a;
  el.setRangeText(s, a, z, select ? "select" : "end");
  el.dispatchEvent(new Event("input", { bubbles: true }));
}
export function backspace(el: HTMLInputElement | HTMLTextAreaElement) {
  const a = el.selectionStart ?? 0, z = el.selectionEnd ?? a;
  if (a === z && a === 0) return false;
  el.setRangeText("", a === z ? a - 1 : a, z, "end");
  el.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}

export class MultiTap {
  mode = $state<TapMode>("abc");
  /** Address entry: 1 starts with a dot and 0 is a zero. */
  url = $state(false);
  private last = "";
  private n = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  readonly modes: TapMode[];

  constructor(ru: boolean, url = false) {
    this.url = url;
    this.modes = url ? ["abc", "ABC", "123"] : ru ? ["Абв", "абв", "abc", "ABC", "123"] : ["Abc", "abc", "ABC", "123"];
    this.mode = this.modes[0];
  }
  next() { this.commit(); this.mode = this.modes[(this.modes.indexOf(this.mode) + 1) % this.modes.length]; }
  commit(el?: HTMLInputElement) {
    clearTimeout(this.timer);
    if (el && this.last) { const z = el.selectionEnd ?? el.value.length; el.setSelectionRange(z, z); }
    if (this.last && (this.mode === "Abc" || this.mode === "Абв")) this.mode = this.mode === "Abc" ? "abc" : "абв";
    this.last = "";
    this.n = 0;
  }
  private chars(k: string) {
    if (k === "*") return SYMBOLS;
    if (this.url && k === "1") return URL1;
    if (this.url && k === "0") return "0 ";
    return (/[аА]/.test(this.mode) ? CYR : LAT)[k];
  }
  /** A phone key while the field is edited; true when it was used. */
  key(el: HTMLInputElement, k: string): boolean {
    if (document.activeElement !== el) el.focus({ preventScroll: true });
    if (k === "#") { this.commit(el); this.next(); return true; }
    if (k === "Backspace" || k === "GoBack") { this.commit(el); return backspace(el); }
    if (k === "HoldBackspace") { el.select(); return backspace(el); }
    if (k === "ArrowLeft" || k === "ArrowRight") {
      this.commit(el);
      const p = Math.max(0, (el.selectionEnd ?? 0) + (k === "ArrowLeft" ? -1 : 1));
      el.setSelectionRange(p, p);
      return true;
    }
    if (!/^[0-9*]$/.test(k)) return false;
    if (this.mode === "123") { insertText(el, k); return true; }
    const set = this.chars(k);
    if (!set) return false;
    if (this.last === k) this.n = (this.n + 1) % set.length;
    else { this.commit(el); this.n = 0; this.last = k; }
    let ch = set[this.n];
    if (this.mode === "ABC" || this.mode === "Abc" || this.mode === "Абв") ch = ch.toUpperCase();
    insertText(el, ch, true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.commit(el), 950);
    return true;
  }
}
