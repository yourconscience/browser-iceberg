// The text dumps of Ladybird's Debug menu, made from the page that is on screen.
const name = (e: Element, root: Element) => (e === root ? "body" : e.tagName.toLowerCase()) + (e !== root && e.id ? "#" + e.id : "") + (e !== root && typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).join(".") : "");
const blank = (n: Node) => n.nodeType === 8 || (n.nodeType === 3 && !n.textContent!.trim());
const MAX = 420;

export function dumpDom(root: Element, title: string): string {
  const out = ["*Document*", "  *html*", "    *head*", "      *title*", `        "${title}"`];
  const walk = (n: Node, d: number) => {
    if (blank(n) || out.length > MAX) return;
    if (n.nodeType === 3) { out.push("  ".repeat(d) + `"${n.textContent!.trim().replace(/\s+/g, " ").slice(0, 90)}"`); return; }
    const e = n as Element;
    out.push("  ".repeat(d) + `*${e === root ? "body" : e.tagName.toLowerCase()}*` + (e === root ? "" : [...e.attributes].map((a) => ` ${a.name}=${a.value.slice(0, 40)}`).join("")));
    e.childNodes.forEach((c) => walk(c, d + 1));
  };
  walk(root, 2);
  return out.join("\n");
}

export function dumpLayout(root: Element, paint = false): string {
  const o = root.getBoundingClientRect(), out = [`${paint ? "ViewportPaintable" : "Viewport"} <#document> at [0,0] ${Math.round(o.width)}x${Math.round(o.height)} children: not-inline`];
  const kind = (e: Element, disp: string) => e.tagName === "IMG" ? "ImageBox" : e.tagName === "BR" ? "BreakNode" : disp === "table" ? "TableWrapper" : disp.startsWith("table-") ? "Box" : disp === "list-item" ? "ListItemBox" : disp.startsWith("inline") && disp !== "inline-block" ? "InlineNode" : "BlockContainer";
  const walk = (n: Node, d: number) => {
    if (blank(n) || out.length > MAX) return;
    const pad = "  ".repeat(d);
    if (n.nodeType === 3) {
      const r = document.createRange(); r.selectNodeContents(n);
      if (paint) out.push(pad + "TextPaintable (TextNode<#text>)");
      else { [...r.getClientRects()].slice(0, 4).forEach((q, i) => out.push(`${pad}frag ${i} from TextNode rect: [${Math.round(q.left - o.left)},${Math.round(q.top - o.top)} ${q.width.toFixed(1)}x${q.height.toFixed(1)}]`)); out.push(`${pad}  "${n.textContent!.trim().replace(/\s+/g, " ").slice(0, 60)}"`); }
      return;
    }
    const e = n as Element, cs = getComputedStyle(e), r = e.getBoundingClientRect();
    if (cs.display === "none") return;
    const k = kind(e, cs.display);
    out.push(`${pad}${paint ? k.replace(/Node$|Container$|Box$/, "") + "Paintable (" + k + `<${name(e, root)}>)` : `${k} <${name(e, root)}>`} at [${Math.round(r.left - o.left)},${Math.round(r.top - o.top)}] content-size ${Math.round(r.width)}x${Math.round(r.height)}${cs.position !== "static" ? " positioned" : ""}${cs.display === "flex" ? " [FFC]" : cs.display === "grid" ? " [GFC]" : ""}`);
    e.childNodes.forEach((c) => walk(c, d + 1));
  };
  walk(root, 1);
  return out.join("\n");
}

export function dumpStacking(root: Element): string {
  const out = ["StackingContext for Viewport <#document>"];
  const walk = (e: Element, d: number) => { for (const c of e.children) { const s = getComputedStyle(c), own = s.opacity !== "1" || s.transform !== "none" || (s.position !== "static" && s.zIndex !== "auto") || s.filter !== "none"; if (own) out.push("  ".repeat(d) + `StackingContext for <${name(c, root)}> (z-index: ${s.zIndex}, opacity: ${s.opacity})`); walk(c, own ? d + 1 : d); } };
  walk(root, 1);
  out.push(`  ${out.length} context(s)`);
  return out.join("\n");
}

/** Colours, fonts and sizes the page really uses, most frequent first. */
export function dumpStyles(root: Element): string {
  const tally = (f: (s: CSSStyleDeclaration) => string) => { const m = new Map<string, number>(); root.querySelectorAll("*").forEach((e) => { const v = f(getComputedStyle(e)); m.set(v, (m.get(v) ?? 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([v, n]) => `    ${String(n).padStart(4)} x ${v}`).join("\n"); };
  return ["Computed values in use", "  color", tally((s) => s.color), "  font-family", tally((s) => s.fontFamily.slice(0, 60)), "  font-size", tally((s) => s.fontSize), "  display", tally((s) => s.display)].join("\n");
}
