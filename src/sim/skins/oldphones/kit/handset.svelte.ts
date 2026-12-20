// The keys of an old phone. A desk (the device) owns one Handset: its buttons, the computer keyboard
// and the phone's own screens all go through it; everything else is passed on to the browser skin
// through sim.onKey as ordinary keydown events with these key names:
//   SoftLeft SoftRight ArrowUp ArrowDown ArrowLeft ArrowRight Enter 0-9 * # Call EndCall GoBack
//   ContextMenu (menu key) Backspace (C / clear key) Home, letters on QWERTY phones, and "Hold" + key
//   when a key is kept pressed (HoldEnter, Hold0, HoldGoBack ...).
// On the computer keyboard: F1 and F2 (or [ and ]) are the soft keys, F3 and F4 the call keys, F10 the menu key.
import type { Sim } from "$lib/sim.svelte";
import { insertText, backspace } from "./multitap.svelte";

const REPEAT = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Backspace"]);
const FROM_PC: Record<string, string> = { F1: "SoftLeft", F2: "SoftRight", F3: "Call", F4: "EndCall", F10: "ContextMenu" };

export const phoneKey = (key: string, shift = false) => new KeyboardEvent("keydown", { key, shiftKey: shift });

export class Handset {
  /** Keys drawn as pressed. */
  down = $state<Record<string, boolean>>({});
  /** The phone's own screen (idle, menu, messages) is in front of the browser. */
  home = $state(false);
  /** The backlight; the red key on the idle screen turns it off, any key turns it on. */
  lit = $state(true);
  /** Keys while the phone's own screen is shown. */
  onHomeKey: ((k: string) => boolean) | null = null;
  /** Device keys that never reach the browser (camera flap, keyboard slide). Return true when used. */
  onDeviceKey: ((k: string) => boolean) | null = null;
  /** Extra computer keys for this device outside text fields, e.g. { Backspace: "GoBack" }. */
  extra: Record<string, string> = {};
  /** The red key puts the screen to sleep instead of going to the idle screen (Android, BlackBerry). */
  endSleeps = false;
  /** Letters of the device's own keyboard go into the focused field. */
  qwerty = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private held = false;
  readonly sim: Sim;

  constructor(sim: Sim) { this.sim = sim; }

  /** Put the handset between the shell and the skin. Call from an $effect of the desk (runs after the skin's setup). */
  attach() {
    const skin = this.sim.onKey;
    const on = (e: KeyboardEvent, typing: boolean) => this.route(e, typing, skin);
    this.sim.onKey = on;
    return () => { if (this.sim.onKey === on) this.sim.onKey = skin; };
  }

  private route(e: KeyboardEvent, typing: boolean, skin: Sim["onKey"]): boolean {
    if (e.ctrlKey || e.metaKey) return false;
    let k = FROM_PC[e.key] ?? (typing ? undefined : this.extra[e.key]) ?? e.key;
    if (!typing && e.code === "BracketLeft") k = "SoftLeft";
    if (!typing && e.code === "BracketRight") k = "SoftRight";
    if (e.isTrusted) this.flash(k);
    return this.send(k, typing, skin, e);
  }

  private send(k: string, typing: boolean, skin: Sim["onKey"], e?: KeyboardEvent): boolean {
    if (!this.lit) { this.lit = true; return k !== "Escape"; }
    if (!(typing && k === "Home") && this.onDeviceKey?.(k)) return true;
    if (k === "EndCall" && this.endSleeps && !(this.home && this.onHomeKey?.(k))) { this.lit = false; return true; }
    if (k === "EndCall") {
      if (this.home && this.onHomeKey?.(k)) return true;
      if (this.home) this.lit = false; else this.toHome();
      return true;
    }
    if (this.home) return this.onHomeKey?.(k) ?? false;
    const ev = e && e.key === k ? e : phoneKey(k, e?.shiftKey);
    if (skin?.(ev, typing)) return true;
    if (k === "Call") { this.toHome(); this.onHomeKey?.("Call"); return true; }
    return false;
  }

  toHome() { (document.activeElement as HTMLElement | null)?.blur?.(); this.home = true; }
  toApp() { this.home = false; }

  /** A key of the device. Goes the same way as the computer keyboard. */
  press(k: string) {
    this.sim.sound("key");
    if (this.qwerty && this.lit && this.typeKey(k)) return true;
    return this.sim.onKey?.(phoneKey(k), false) ?? false;
  }

  private typeKey(k: string): boolean {
    const el = document.activeElement;
    if (!(el instanceof HTMLInputElement) || !el.closest(".dev-screen")) return false;
    if (k.length === 1) { insertText(el, k); return true; }
    if (k === "Backspace") return backspace(el);
    return false;
  }

  /** Attributes of a trackball: rolling it sends arrows, a click is OK, the mouse wheel rolls it too. */
  ball(label: string) {
    let from: { x: number; y: number; moved: boolean } | null = null;
    const base = this.key("Enter", label);
    return {
      ...base,
      onpointerdown: (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY, moved: false }; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); base.onpointerdown(); },
      onpointermove: (e: PointerEvent) => {
        if (!from) return;
        const dx = e.clientX - from.x, dy = e.clientY - from.y, st = 13;
        if (Math.abs(dx) < st && Math.abs(dy) < st) return;
        from = { x: e.clientX, y: e.clientY, moved: true };
        this.up("Enter");
        this.held = true;
        this.press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : dy > 0 ? "ArrowDown" : "ArrowUp");
      },
      onpointerleave: () => {},
      onpointerup: () => { from = null; this.up("Enter"); },
      onwheel: (e: WheelEvent) => { e.preventDefault(); if (Math.abs(e.deltaY) > 2) this.press(e.deltaY > 0 ? "ArrowDown" : "ArrowUp"); },
    };
  }

  flash(k: string) {
    this.down[k] = true;
    setTimeout(() => { this.down[k] = false; }, 130);
  }

  /** Attributes of a device button: <button class="num" {...hs.key("5", "5")}>. Holding arrows repeats them. */
  key(k: string, label: string = k) {
    return {
      type: "button" as const,
      tabindex: -1,
      "aria-label": label,
      "data-key": k,
      "data-down": this.down[k] || undefined,
      // Keep the focus in the phone's text field while its keys are pressed.
      onmousedown: (e: MouseEvent) => e.preventDefault(),
      oncontextmenu: (e: MouseEvent) => e.preventDefault(),
      onpointerdown: () => {
        this.down[k] = true;
        this.held = false;
        clearTimeout(this.timer);
        const again = () => { this.held = true; this.press(k); this.timer = setTimeout(again, 90); };
        this.timer = setTimeout(() => {
          if (REPEAT.has(k)) again();
          else if (this.sim.onKey?.(phoneKey("Hold" + k), false)) this.held = true;
        }, REPEAT.has(k) ? 380 : 600);
      },
      onpointerup: () => this.up(k),
      onpointerleave: () => this.up(k),
      onpointercancel: () => this.up(k),
      onclick: () => {
        if (this.held) { this.held = false; return; }
        if (!this.down[k]) this.flash(k);
        this.press(k);
      },
    };
  }
  private up(k: string) { clearTimeout(this.timer); this.down[k] = false; }
}
