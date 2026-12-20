// "Web to PDF": the page as a picture on A4 sheets, a real file.
import { draw } from "../puffin/snap";

export async function pagePdf(pr: HTMLElement): Promise<{ blob: Blob; sheets: number }> {
  const c = await draw(pr, 2), W = 595, H = 842, M = 24, step = Math.floor((c.width * (H - 2 * M)) / (W - 2 * M));
  const parts: (string | Uint8Array<ArrayBuffer>)[] = [], at: number[] = [], enc = new TextEncoder();
  let size = 0;
  const put = (x: string | Uint8Array<ArrayBuffer>) => { parts.push(x); size += typeof x === "string" ? enc.encode(x).length : x.length; };
  const obj = (n: number, s: string) => { at[n] = size; put(`${n} 0 obj\n${s}\nendobj\n`); };
  const n = Math.max(1, Math.ceil(c.height / step));
  put("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Count ${n} /Kids [${Array.from({ length: n }, (_, i) => `${3 + i * 3} 0 R`).join(" ")}] >>`);
  for (let i = 0; i < n; i++) {
    const h = Math.min(step, c.height - i * step), p = document.createElement("canvas"), id = 3 + i * 3;
    p.width = c.width; p.height = h;
    p.getContext("2d")!.drawImage(c, 0, i * step, c.width, h, 0, 0, c.width, h);
    const jpg = new Uint8Array(await (await new Promise<Blob>((ok, no) => p.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.85))).arrayBuffer());
    const ph = ((W - 2 * M) * h) / c.width, draws = `q ${W - 2 * M} 0 0 ${ph.toFixed(2)} ${M} ${(H - M - ph).toFixed(2)} cm /P Do Q`;
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${id + 1} 0 R /Resources << /XObject << /P ${id + 2} 0 R >> >> >>`);
    obj(id + 1, `<< /Length ${draws.length} >>\nstream\n${draws}\nendstream`);
    at[id + 2] = size;
    put(`${id + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
    put(jpg);
    put("\nendstream\nendobj\n");
  }
  const last = 3 + n * 3, xref = size;
  put(`xref\n0 ${last}\n0000000000 65535 f \n${at.slice(1).map((x) => String(x).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${last} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return { blob: new Blob(parts, { type: "application/pdf" }), sheets: n };
}
