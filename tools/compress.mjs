// Writes a .gz next to every text file of dist/, so the front door can send it as is.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const dir = process.argv[2] ?? "dist";
let raw = 0, small = 0;
for (const f of readdirSync(dir, { recursive: true })) {
  if (!/\.(js|css|html|svg|json|txt|md)$/.test(f)) continue;
  const data = readFileSync(join(dir, f)), gz = gzipSync(data, { level: 9 });
  writeFileSync(join(dir, f + ".gz"), gz);
  raw += data.length; small += gz.length;
}
console.log(`compressed ${(raw / 1e6).toFixed(1)} MB to ${(small / 1e6).toFixed(1)} MB`);
