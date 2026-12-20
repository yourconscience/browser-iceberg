// Two engines in one window (QQ Browser, 360): every address opens in Blink ("speed mode") or in
// the IE compatibility kernel, by a rule for its host. The compatibility kernel is real here: the
// page is rendered again with the capabilities of Internet Explorer, version by version.
import { untrack } from "svelte";
import { capsOf } from "$lib/web/web.js";
import { byId } from "$lib/catalog";
import type { Cr } from "./kit.svelte";

export type Core = "blink" | "ie";
export interface Rule { host: string; core: Core }
export const IE_VERSIONS = [11, 10, 9, 8, 7] as const;

/** Old sites of the .ice web that ask for the old engine by themselves. */
export const DEFAULT_RULES: Rule[] = [{ host: "penguin.ice", core: "ie" }, { host: "w3.ice", core: "ie" }];

export function ieCaps(v: number): Record<string, number> {
  const c: Record<string, number> = { ...capsOf(byId.ie), png: 1 };
  if (v >= 9) { c.css3 = 1; c.webfont = 1; }
  if (v >= 11) c.emoji = 1;
  return c;
}

export class Cores {
  constructor(private cr: Cr) {}
  get rules(): Rule[] { return this.cr.set.x.rules ?? DEFAULT_RULES; }
  get auto(): boolean { return this.cr.set.x.autoCore !== false; }
  get ie(): number { return this.cr.set.x.ieVer ?? 7; }
  host(url = this.cr.sim.url) { return !url || url === "newtab" || url.startsWith("about:") ? "" : url.replace(/^view-source:/, "").split(/[/?]/)[0]; }
  of(url = this.cr.sim.url): Core {
    const h = this.host(url);
    if (!h) return "blink";
    const own = this.rules.find((r) => r.host === h);
    if (!own) return "blink";
    // Without automatic switching only the user's own choices count.
    return !this.auto && DEFAULT_RULES.some((d) => d.host === h && d.core === own.core) && !this.cr.set.x.rules ? "blink" : own.core;
  }
  get now(): Core { return this.of(); }
  setRules(list: Rule[]) { this.cr.saveX("rules", list); this.refresh(); }
  /** Choose the engine for the open site and render the page again. */
  use(core: Core) {
    const h = this.host();
    if (!h) return;
    this.setRules([...this.rules.filter((r) => r.host !== h), { host: h, core }]);
  }
  setIe(v: number) { this.cr.saveX("ieVer", v); this.refresh(); }
  setAuto(on: boolean) { this.cr.saveX("autoCore", on); this.refresh(); }
  /** Give the renderer the capabilities of the current engine. Call it in an effect. */
  apply() {
    const ie = this.now === "ie", v = this.ie;
    untrack(() => {
      this.cr.sim.capsOverride = ie ? ieCaps(v) : {};
      if (!ie) this.cr.applyPageTheme();
    });
  }
  private refresh() { this.apply(); if (this.host()) this.cr.sim.reload(); }
}
