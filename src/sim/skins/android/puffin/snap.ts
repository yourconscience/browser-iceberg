// A page drawn as a picture, the way a cloud browser sends it to the phone: the live page is copied
// into an SVG with its styles and fonts, painted on a canvas and cut into JPEG strips. The bytes are
// the real size of those files. Dolphin's "Web to PDF" puts the same picture into a PDF.
const PAGE_RULE = /(^|[\s,{>])\.(pr|dk|f-[a-z0-9]+|ua-[a-z]+)\b/;

let css = "";
function pageCss() {
  if (css) return css;
  for (const s of document.styleSheets) {
    let rules: CSSRule[] = [];
    try { rules = [...s.cssRules]; } catch { /* a foreign style sheet */ }
    for (const r of rules) if (!(r instanceof CSSFontFaceRule) && PAGE_RULE.test(r.cssText) && !/url\(\s*["']?(?!data:)/.test(r.cssText)) css += r.cssText + "\n";
  }
  return css;
}

const dataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = no; r.readAsDataURL(b); });

let fonts: Promise<string> | null = null;
/** The two web fonts of the modern pages, inlined: an SVG picture cannot load files. */
function fontCss() {
  return (fonts ??= (async () => {
    const all = [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch { return []; } }).filter((r): r is CSSFontFaceRule => r instanceof CSSFontFaceRule && /Onest|Unbounded/.test(r.cssText));
    const out = await Promise.all(all.map(async (r) => {
      const m = r.cssText.match(/url\(["']?([^"')]+)["']?\)/);
      if (!m) return "";
      const b = await (await fetch(new URL(m[1], r.parentStyleSheet?.href ?? document.baseURI))).blob();
      return r.cssText.replace(m[1], await dataUrl(b));
    }));
    return out.join("\n");
  })().catch(() => ""));
}

/** Paint the page element (.pr) at the width it has now. k is the number of picture pixels per CSS pixel. */
export async function draw(pr: HTMLElement, k = 1, max = 5200): Promise<HTMLCanvasElement> {
  const w = pr.offsetWidth, h = Math.min(max, Math.max(pr.offsetHeight, 40));
  const copy = pr.cloneNode(true) as HTMLElement, from = pr.querySelectorAll("input"), to = copy.querySelectorAll("input");
  from.forEach((x, i) => { to[i].setAttribute("value", x.value); if (x.checked) to[i].setAttribute("checked", ""); });
  copy.querySelectorAll("marquee").forEach((x) => { const s = document.createElement("div"); s.innerHTML = x.innerHTML; s.style.cssText = "white-space:nowrap;overflow:hidden"; x.replaceWith(s); });
  copy.style.cssText += ";opacity:1;margin:0";
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const body = new XMLSerializer().serializeToString(copy);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="container-type:inline-size;width:${w}px;height:${h}px;overflow:hidden"><style>*{box-sizing:border-box}${esc(await fontCss())}${esc(pageCss())}</style>${body}</div></foreignObject></svg>`;
  const im = new Image();
  im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await im.decode();
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext("2d")!;
  g.fillStyle = getComputedStyle(pr).backgroundColor === "rgba(0, 0, 0, 0)" ? "#fff" : getComputedStyle(pr).backgroundColor;
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(im, 0, 0, c.width, c.height);
  return c;
}

/** One strip of the page: where it goes (CSS pixels of the page) and what it weighs. */
export interface Strip { url: string; y: number; h: number; bytes: number }
/** Cut the picture into strips and compress each one. */
export async function strips(c: HTMLCanvasElement, k: number, quality: number, step = 170): Promise<Strip[]> {
  const out: Strip[] = [], s = Math.round(step * k);
  for (let y = 0; y < c.height; y += s) {
    const h = Math.min(s, c.height - y), p = document.createElement("canvas");
    p.width = c.width; p.height = h;
    p.getContext("2d")!.drawImage(c, 0, y, c.width, h, 0, 0, c.width, h);
    const b = await new Promise<Blob>((ok, no) => p.toBlob((x) => (x ? ok(x) : no(new Error("no picture"))), "image/jpeg", quality));
    out.push({ url: await dataUrl(b), y: y / k, h: h / k, bytes: b.size });
  }
  return out;
}
