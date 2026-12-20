// HardDisc4 of the RISC OS computer: directories, text files, pictures and applications (names that
// start with "!"). Kept between visits; the Filer, !Edit and NetSurf's Save box share it.
import type { Sim } from "$lib/sim.svelte";

export interface RoNode { name: string; type: "dir" | "app" | "text" | "sprite" | "url"; kids?: RoNode[]; text?: string; url?: string; pic?: string; icon?: string; run?: string }

function fresh(L: (ru: string, en: string) => string): RoNode {
  const app = (name: string, icon: string, run: string): RoNode => ({ name, type: "app", icon, run });
  return { name: "$", type: "dir", kids: [
    app("!Boot", "boot", "configure"),
    { name: "Apps", type: "dir", kids: [app("!NetSurf", "netsurf", "netsurf"), app("!Edit", "edit", "edit"), app("!Alarm", "alarm", "alarm"), app("!SciCalc", "calc", "calc")] },
    { name: "Diversions", type: "dir", kids: [app("!Puzzle", "puzzle", "puzzle")] },
    { name: "Documents", type: "dir", kids: [
      { name: "ReadMe", type: "text", text: L("RISC OS на этой льдине.\n\nКнопки мыши здесь называются Select, Menu и Adjust.\nСредняя (или правая) кнопка открывает меню там, где стоит указатель.\nСтроки меню наверху экрана нет: оно и не нужно.\nДвойной щелчок открывает папки и программы.\nF12 вызывает командную строку.\n", "RISC OS on this floe.\n\nThe mouse buttons are called Select, Menu and Adjust.\nThe middle (or right) button opens a menu where the pointer is.\nThere is no menu bar at the top of the screen: none is needed.\nDouble click opens directories and applications.\nF12 brings up the command line.\n") },
      { name: "NetSurfNotes", type: "text", text: L("NetSurf: браузер на собственном движке.\nНачат в апреле 2002 года, первая стабильная версия вышла 19 мая 2007 года.\nHTML разбирает библиотека Hubbub, стили LibCSS.\n", "NetSurf: a browser with its own engine.\nStarted in April 2002, first stable release on 19 May 2007.\nHTML is parsed by the Hubbub library, styles by LibCSS.\n") },
      { name: "TheFloe", type: "url", url: "home.ice/" },
    ] },
    { name: "Pictures", type: "dir", kids: [{ name: "Boat", type: "sprite", pic: "boat" }, { name: "Lighthouse", type: "sprite", pic: "lighthouse" }] },
    { name: "Saved", type: "dir", kids: [] },
  ] };
}

export class RoDisc {
  root = $state<RoNode>({ name: "$", type: "dir", kids: [] });
  private sim: Sim;
  constructor(sim: Sim) {
    this.sim = sim;
    const s = sim.getState<{ lang: string; root: RoNode } | null>("disc", null);
    this.root = s && s.lang === sim.lang ? s.root : fresh((ru, en) => sim.t(ru, en));
  }
  save() { this.sim.setState("disc", { lang: this.sim.lang, root: $state.snapshot(this.root) }); }
  /** Paths are written the RISC OS way: "$.Documents.ReadMe". */
  get(path: string): RoNode | null {
    let n: RoNode = this.root;
    for (const s of path.split(".").slice(1)) { const k = n.kids?.find((x) => x.name.toLowerCase() === s.toLowerCase()); if (!k) return null; n = k; }
    return n;
  }
  list(path: string) { return [...(this.get(path)?.kids ?? [])].sort((a, b) => a.name.localeCompare(b.name)); }
  add(path: string, n: RoNode) {
    const d = this.get(path);
    if (!d?.kids) return "";
    n.name = n.name.replace(/[.\s]+/g, "_").slice(0, 24) || "File";
    d.kids = [...d.kids.filter((k) => k.name.toLowerCase() !== n.name.toLowerCase()), n];
    this.save();
    return path + "." + n.name;
  }
  remove(path: string) { const i = path.lastIndexOf("."), d = this.get(path.slice(0, i)), name = path.slice(i + 1); if (!d?.kids) return; d.kids = d.kids.filter((k) => k.name !== name); this.save(); }
  rename(path: string, name: string) { const n = this.get(path); if (n && name.trim()) { n.name = name.trim().replace(/[.\s]+/g, "_").slice(0, 24); this.save(); } }
}
const discs = new WeakMap<Sim, RoDisc>();
export function discOf(sim: Sim) { let d = discs.get(sim); if (!d) discs.set(sim, (d = new RoDisc(sim))); return d; }
export const roIconOf = (n: RoNode) => (n.type === "app" ? n.icon ?? "apps" : n.type === "dir" ? "dir" : n.type);
