// Screenshots: a region of the page copied with its computed styles into an SVG (foreignObject),
// so the saved file looks like the page. No canvas, so nothing is tainted and nothing is uploaded.
const PROPS = [
  "display", "position", "top", "left", "right", "bottom", "width", "height", "min-height", "max-width", "box-sizing",
  "margin-top", "margin-right", "margin-bottom", "margin-left", "padding-top", "padding-right", "padding-bottom", "padding-left",
  "border-top", "border-right", "border-bottom", "border-left", "border-radius", "background-color", "background-image",
  "color", "font-family", "font-size", "font-weight", "font-style", "line-height", "text-align", "text-decoration", "letter-spacing",
  "white-space", "box-shadow", "opacity", "list-style-type", "vertical-align", "float", "clear", "flex-direction", "flex-wrap",
  "align-items", "justify-content", "gap", "grid-template-columns", "overflow-wrap", "text-transform", "border-collapse", "visibility",
];
function inline(src: Element, dst: Element) {
  const cs = getComputedStyle(src);
  let css = "";
  for (const p of PROPS) { const v = cs.getPropertyValue(p); if (v) css += `${p}:${v};`; }
  dst.setAttribute("style", css);
  dst.removeAttribute("class");
  for (let i = 0; i < src.children.length; i++) if (dst.children[i]) inline(src.children[i], dst.children[i]);
}
/** el: the page root (.pr); the region is in its own coordinates. */
export function svgShot(el: HTMLElement, r: { x: number; y: number; w: number; h: number }): string {
  const clone = el.cloneNode(true) as HTMLElement;
  inline(el, clone);
  const wrap = document.createElement("div");
  wrap.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
  wrap.setAttribute("style", `width:${el.offsetWidth}px;transform:translate(${-r.x}px,${-r.y}px);`);
  wrap.append(clone);
  const xml = new XMLSerializer().serializeToString(wrap);
  const w = Math.max(1, Math.round(r.w)), h = Math.max(1, Math.round(r.h));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${xml}</foreignObject></svg>`;
}
export function shotName(url: string) {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `Screenshot ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} at ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())} ${url.split("/")[0]}.svg`;
}
