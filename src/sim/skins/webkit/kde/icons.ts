// Icons of the KDE 3.5 simulation on a 32 grid, drawn here in the glossy style of the time.
// Gradient ids get the instance id, so a hidden icon never takes the colours of a visible one.
type Draw = (g: (c1: string, c2: string, x?: number) => string) => string;

const folder = (a: string, b: string, extra = ""): Draw => (g) =>
  `<path d="M3 8.5C3 7 4 6 5.4 6h6.8l2.6 3h11.8C28 9 29 10 29 11.4V13H3z" fill="${g(b, a)}" stroke="rgba(20,40,80,.55)" stroke-width=".8"/><path d="M2.4 12.4h27.2c.8 0 1.3.6 1.2 1.4l-1.6 11.4c-.1.9-.9 1.6-1.8 1.6H4.6c-.9 0-1.7-.7-1.8-1.6L1.2 13.8c-.1-.8.4-1.4 1.2-1.4z" fill="${g(a, b)}" stroke="rgba(20,40,80,.6)" stroke-width=".8"/><path d="M2.6 13.4h26.8" stroke="rgba(255,255,255,.75)"/>${extra}`;
const BLUE: [string, string] = ["#b9d4f4", "#4b82c9"];
const doc = (inner: string): Draw => (g) =>
  `<path d="M7 2.5h13l6 6v21H7z" fill="${g("#ffffff", "#dfe5ee")}" stroke="#6b7688" stroke-width=".9"/><path d="M20 2.5v6h6z" fill="#c6cfdd" stroke="#6b7688" stroke-width=".9"/>${inner}`;
const ball = (a: string, b: string, inner: string): Draw => (g) =>
  `<circle cx="16" cy="16" r="13" fill="${g(a, b)}" stroke="rgba(0,0,0,.45)" stroke-width=".8"/>${inner}<ellipse cx="16" cy="9.6" rx="9" ry="5" fill="#fff" opacity=".35"/>`;
const arrow = (rot: number, a = "#a9d0ff", b = "#2a63c0"): Draw => (g) =>
  `<g transform="rotate(${rot} 16 16)"><path d="M3.5 16L16 4.5v6.6h12v9.8H16v6.6z" fill="${g(a, b)}" stroke="#163a78" stroke-width="1" stroke-linejoin="round"/><path d="M6 15.4L15 7.4v4.8h11.8v3z" fill="#fff" opacity=".4"/></g>`;

const D: Record<string, Draw> = {
  folder: folder(...BLUE),
  "folder-red": folder("#f2b6a8", "#b84a3a"),
  "folder-home": folder(...BLUE, `<path d="M16 13.6l7 6h-2v5.4H11v-5.4H9z" fill="#fff" stroke="#24508f" stroke-width=".9"/><rect x="14.6" y="20.4" width="2.8" height="4.6" fill="#b5542e"/>`),
  "folder-image": folder(...BLUE, `<rect x="10" y="15.5" width="12" height="9" fill="#fff" stroke="#24508f" stroke-width=".8"/><path d="M11 23.5l3-4 2.5 2.6 2-1.6 2.5 3z" fill="#3f9a4c"/><circle cx="19.4" cy="17.8" r="1.2" fill="#e7a52a"/>`),
  "folder-sound": folder(...BLUE, `<path d="M13.4 23.2v-7l6-1.4v7" fill="none" stroke="#fff" stroke-width="1.7"/><circle cx="12" cy="23.2" r="1.9" fill="#fff"/><circle cx="18" cy="21.8" r="1.9" fill="#fff"/>`),
  desktop: (g) => `<rect x="2.5" y="4" width="27" height="19" rx="1.6" fill="${g("#e9ecf1", "#9fa9b8")}" stroke="#4b5566" stroke-width=".9"/><rect x="5" y="6.5" width="22" height="13.6" fill="${g("#7fb2ee", "#1c4f9c")}" stroke="#2c3a52" stroke-width=".6"/><rect x="5" y="18" width="22" height="2.1" fill="#d7dce4"/><rect x="5.6" y="18.4" width="3" height="1.3" fill="#3a6db4"/><path d="M11 28h10l-1.4-5h-7.2z" fill="#b7c0ce" stroke="#4b5566" stroke-width=".8"/>`,
  text: doc(`<path d="M10 12h12M10 15h12M10 18h12M10 21h12M10 24h7" stroke="#7a8699"/>`),
  html: (g) => doc("")(g) + `<circle cx="16.5" cy="18.5" r="7" fill="${g("#9bd0ff", "#1d62bd")}" stroke="#123c78" stroke-width=".8"/><path d="M10 18.5h13M16.5 11.5c-4 4-4 10 0 14M16.5 11.5c4 4 4 10 0 14M11 15h11M11 22h11" fill="none" stroke="#fff" stroke-width=".8" opacity=".85"/>`,
  image: doc(`<rect x="9.5" y="12" width="14" height="11" fill="#bfe0f5" stroke="#5d6b80" stroke-width=".7"/><path d="M10 22.6l4-5.6 3.4 3.6 2.2-2 3.6 4z" fill="#4d9b52"/><circle cx="20.6" cy="14.6" r="1.5" fill="#f2b233"/>`),
  audio: doc(`<path d="M13 24v-9.6l7.4-1.8v9.4" fill="none" stroke="#2b5fae" stroke-width="1.8"/><ellipse cx="11.4" cy="24" rx="2.3" ry="1.8" fill="#2b5fae"/><ellipse cx="18.8" cy="22" rx="2.3" ry="1.8" fill="#2b5fae"/>`),
  exec: (g) => `<path d="${gear(16, 16, 13, 10, 9)}" fill="${g("#e6ebf2", "#7e8ba0")}" stroke="#424d60" stroke-width=".8"/><circle cx="16" cy="16" r="4.2" fill="#f5f7fa" stroke="#424d60" stroke-width=".8"/>`,
  trash: (g) => `<path d="M8 9h16l-1.8 19.2c-.1.8-.8 1.3-1.6 1.3h-9.2c-.8 0-1.5-.5-1.6-1.3z" fill="${g("#eef1f5", "#a5afbe")}" stroke="#505b6d" stroke-width=".9"/><ellipse cx="16" cy="9" rx="9" ry="2.8" fill="#5b667a" stroke="#3c4657" stroke-width=".9"/><path d="M12 13l.8 13M16 13v13M20 13l-.8 13" stroke="#7d889b"/>`,
  "trash-full": (g) => `<path d="M10 8l3-5 5 1.6 4-1 1 5z" fill="#fff" stroke="#6b7688" stroke-width=".8"/>` + D.trash(g),
  terminal: (g) => `<rect x="2.5" y="4.5" width="27" height="20" rx="2" fill="${g("#e4e8ee", "#98a2b2")}" stroke="#444e5f" stroke-width=".9"/><rect x="5" y="7" width="22" height="15" fill="#10151d"/><path d="M8 11l4 3-4 3M14 18.4h6" stroke="#8df08d" stroke-width="1.6" fill="none"/><path d="M11 28.5h10l-1-4h-8z" fill="#b6bfcc" stroke="#444e5f" stroke-width=".8"/>`,
  konqueror: (g) => `<circle cx="17" cy="15" r="12.4" fill="${g("#8ccaff", "#1a58b4")}" stroke="#0f3268" stroke-width=".9"/><path d="M8 11c3-2 6-1 6 1.6s3 2.4 3 5-3 3-4 5c-3-1-6-4-6.600-7.600zM20 5c4 .6 7 3.600 8 7-2 1-4 0-5 1.600s-3 .4-3.600-2-.8-5 .6-6.600zM21 18c2-1 5-.6 7-.4-1 3-3.400 6-6 7.200-1.600-2-2.600-5.400-1-6.800z" fill="#56b35a" stroke="#1f6a2c" stroke-width=".5"/><ellipse cx="15" cy="8.600" rx="7.600" ry="4" fill="#fff" opacity=".35"/><path d="${gear(8.600, 23.400, 7.200, 5.400, 8)}" fill="${g("#f7f9fc", "#8b96a8")}" stroke="#3c4759" stroke-width=".8"/><circle cx="8.600" cy="23.400" r="2.300" fill="#dfe5ee" stroke="#3c4759" stroke-width=".7"/>`,
  globe: ball("#9bd0ff", "#1c5cb5", `<path d="M3.600 16h24.800M16 3.200c-7 7-7 18.600 0 25.600M16 3.200c7 7 7 18.600 0 25.600M5.600 9.600h20.800M5.600 22.400h20.800" fill="none" stroke="#fff" stroke-width=".9" opacity=".7"/>`),
  network: (g) => `<rect x="3" y="4" width="13" height="9.600" rx="1" fill="${g("#cfe1f7", "#4a7cc0")}" stroke="#27406b" stroke-width=".9"/><rect x="16" y="18" width="13" height="9.600" rx="1" fill="${g("#cfe1f7", "#4a7cc0")}" stroke="#27406b" stroke-width=".9"/><path d="M9.500 14v8.800h6M22.500 17.600V9h-6" fill="none" stroke="#3b7c42" stroke-width="2"/>`,
  hdd: (g) => `<path d="M6 7h20l4 10v8H2v-8z" fill="${g("#f1f3f6", "#97a2b3")}" stroke="#4c576a" stroke-width=".9"/><path d="M2 17h28" stroke="#4c576a" stroke-width=".9"/><rect x="5" y="20" width="12" height="2" fill="#5f6a7d"/><circle cx="26" cy="21" r="1.500" fill="#4fd05a"/>`,
  cdrom: (g) => `<circle cx="16" cy="16" r="13" fill="${g("#f6f8ff", "#a9b4cc")}" stroke="#5a657a" stroke-width=".9"/><path d="M16 16L5 10a13 13 0 017-6.400zM16 16l11 6a13 13 0 01-7 6.400z" fill="#bfe6ff" opacity=".8"/><circle cx="16" cy="16" r="4" fill="#e4e8f0" stroke="#5a657a" stroke-width=".8"/><circle cx="16" cy="16" r="1.600" fill="#fff" stroke="#5a657a" stroke-width=".6"/>`,
  floppy: (g) => `<path d="M4 4h22l2.500 2.500V28H4z" fill="${g("#6e8fc4", "#274277")}" stroke="#182a4e" stroke-width=".9"/><rect x="9" y="4.500" width="13" height="8.500" fill="#dfe5ee" stroke="#4c576a" stroke-width=".6"/><rect x="17.500" y="6" width="2.600" height="5.500" fill="#274277"/><rect x="8" y="16.500" width="16.500" height="11" fill="#fff" stroke="#4c576a" stroke-width=".6"/><path d="M10 20h12M10 23h12" stroke="#9fb0cc"/>`,
  settings: (g) => `<rect x="3" y="5" width="20" height="16" rx="1.500" fill="${g("#e4e8ee", "#98a2b2")}" stroke="#444e5f" stroke-width=".9"/><rect x="5.500" y="7.500" width="15" height="11" fill="${g("#8fbdf0", "#2a5da8")}"/><path d="${gear(22, 21, 9, 6.800, 8)}" fill="${g("#fdf3d0", "#d49a2a")}" stroke="#7a5310" stroke-width=".8"/><circle cx="22" cy="21" r="2.800" fill="#fff" stroke="#7a5310" stroke-width=".8"/>`,
  kwrite: (g) => doc(`<path d="M10 12h10M10 15h10M10 18h7" stroke="#7a8699"/>`)(g) + `<path d="M14 25l12-14 3.400 2.800-12 14-4.400 1.600z" fill="${g("#ffe08a", "#d98f1b")}" stroke="#7a4d08" stroke-width=".8"/><path d="M14 25l1.800 1.500" stroke="#7a4d08"/>`,
  kcalc: (g) => `<rect x="6" y="2.500" width="20" height="27" rx="2" fill="${g("#dfe5ee", "#8995a8")}" stroke="#3e4a5e" stroke-width=".9"/><rect x="9" y="5.500" width="14" height="5" fill="#cfe6c8" stroke="#3e4a5e" stroke-width=".6"/>${[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => `<rect x="${9 + c * 5}" y="${13 + r * 3.900}" width="3.900" height="2.800" rx=".6" fill="${c === 2 ? "#e58a3c" : "#fff"}" stroke="#4c576a" stroke-width=".5"/>`).join("")).join("")}`,
  lock: (g) => `<path d="M9.500 14v-4a6.500 6.500 0 0113 0v4" fill="none" stroke="#6b7688" stroke-width="3"/><rect x="6" y="13.500" width="20" height="15" rx="2" fill="${g("#ffe59a", "#d49a1f")}" stroke="#7a5310" stroke-width=".9"/><circle cx="16" cy="20" r="2" fill="#5a3b06"/><rect x="15.200" y="20.500" width="1.600" height="4" fill="#5a3b06"/>`,
  exit: ball("#ffb0a4", "#c22a1c", `<path d="M11.500 11a6.500 6.500 0 109 0M16 7.500v8" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/>`),
  run: ball("#d6f2c9", "#3a9a35", `<path d="M12.500 9.500l10 6.500-10 6.500z" fill="#fff"/>`),
  find: (g) => `<circle cx="13" cy="13" r="8.600" fill="${g("#eaf5ff", "#9fc8ee")}" stroke="#4a566a" stroke-width="2.400"/><path d="M19.600 19.600l8 8" stroke="#4a566a" stroke-width="4" stroke-linecap="round"/><path d="M8 11a5.500 5.500 0 015-3.600" stroke="#fff" stroke-width="1.800" fill="none"/>`,
  print: (g) => `<rect x="8.500" y="3" width="15" height="11" fill="#fff" stroke="#6b7688" stroke-width=".9"/><path d="M11 6h10M11 9h10" stroke="#9aa5b8"/><rect x="3" y="12.500" width="26" height="11" rx="1.600" fill="${g("#e8ecf2", "#97a2b3")}" stroke="#4c576a" stroke-width=".9"/><rect x="8.500" y="19.500" width="15" height="9" fill="#fff" stroke="#6b7688" stroke-width=".9"/><circle cx="25.500" cy="16" r="1.300" fill="#4fd05a"/>`,
  up: arrow(90, "#c2ecad", "#3d9a2f"),
  back: arrow(0),
  fwd: arrow(180),
  home: (g) => `<path d="M6 15.500V28h20V15.500L16 7z" fill="${g("#fffdf5", "#e0d3b0")}" stroke="#6b5a34" stroke-width=".9"/><path d="M16 3.500L2.500 15.600l2 2.200L16 7.600l11.500 10.200 2-2.200z" fill="${g("#f29a7c", "#b63a22")}" stroke="#6e1d0f" stroke-width=".8" stroke-linejoin="round"/><rect x="13.400" y="19" width="5.200" height="9" fill="#8b5a2b" stroke="#4e2f10" stroke-width=".7"/><rect x="20" y="18.600" width="3.600" height="3.600" fill="#9fd0f5" stroke="#4a6a86" stroke-width=".6"/>`,
  reload: (g) => `<path d="M26.500 13A11 11 0 007 10.200" fill="none" stroke="${g("#8fd07e", "#2c8a2a")}" stroke-width="4"/><path d="M3.500 6.500l1.600 9.600 8.400-4.400z" fill="#2f8f2c"/><path d="M5.500 19a11 11 0 0019.500 2.800" fill="none" stroke="${g("#8fc0f5", "#2a63c0")}" stroke-width="4"/><path d="M28.500 25.500l-1.600-9.600-8.400 4.400z" fill="#2a63c0"/>`,
  stop: (g) => `<path d="M10.600 3h10.800L29 10.600v10.800L21.400 29H10.600L3 21.400V10.600z" fill="${g("#ff9a8c", "#c01f12")}" stroke="#6e0f08" stroke-width=".9"/><path d="M11 11l10 10M21 11L11 21" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/>`,
  clear: () => `<path d="M2.500 16l8-8.500h19v17h-19z" fill="#2e3440" stroke="#151922" stroke-width=".9"/><path d="M14.500 12l8 8M22.500 12l-8 8" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>`,
  go: (g) => `<path d="M16 3v5.500H5v15h11V29l13-13z" fill="${g("#c8efb4", "#3f9c30")}" stroke="#1f5c17" stroke-width="1" stroke-linejoin="round"/>`,
  "zoom-in": (g) => D.find(g) + `<path d="M13 9.500v7M9.500 13h7" stroke="#1f5fb8" stroke-width="2"/>`,
  "zoom-out": (g) => D.find(g) + `<path d="M9.500 13h7" stroke="#1f5fb8" stroke-width="2"/>`,
  bookmark: (g) => `<path d="M16 3l4 8.400 9.200 1.200-6.800 6.300 1.700 9.100L16 23.500 7.900 28l1.700-9.100-6.800-6.300L12 11.400z" fill="${g("#fff0a8", "#e5a41a")}" stroke="#8a5a08" stroke-width=".9" stroke-linejoin="round"/>`,
  history: ball("#fdfdfd", "#c2cbd9", `<path d="M16 8.500V16l5 3" fill="none" stroke="#22304a" stroke-width="2" stroke-linecap="round"/><path d="M16 4.500v2M16 25.500v2M4.500 16h2M25.500 16h2" stroke="#51607a" stroke-width="1.400"/>`),
  services: (g) => `<path d="${gear(12, 12, 9.500, 7, 8)}" fill="${g("#d8e6fb", "#5c87c4")}" stroke="#2b4b7d" stroke-width=".8"/><circle cx="12" cy="12" r="3" fill="#fff" stroke="#2b4b7d" stroke-width=".8"/><path d="${gear(22.500, 22.500, 7, 5.200, 8)}" fill="${g("#fbe3b4", "#d18f22")}" stroke="#7a5310" stroke-width=".8"/><circle cx="22.500" cy="22.500" r="2.200" fill="#fff" stroke="#7a5310" stroke-width=".8"/>`,
  info: ball("#a7cdf8", "#2357ad", `<circle cx="16" cy="10" r="2" fill="#fff"/><path d="M16 14.500V23" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/>`),
  security: (g) => `<path d="M9.500 15v-4.500a6.500 6.500 0 0113 0" fill="none" stroke="#6b7688" stroke-width="3"/><rect x="6" y="14.500" width="20" height="14" rx="2" fill="${g("#ffe59a", "#d49a1f")}" stroke="#7a5310" stroke-width=".9"/>`,
  "new-tab": (g) => `<path d="M3 11h10l2-4h12l2 4v16H3z" fill="${g("#ffffff", "#cdd6e4")}" stroke="#4c576a" stroke-width=".9"/><path d="M16 14.500v8M12 18.500h8" stroke="#3b9a35" stroke-width="3"/>`,
  mail: (g) => `<rect x="3" y="7" width="26" height="18" rx="1" fill="${g("#ffffff", "#d5dde9")}" stroke="#4c576a" stroke-width=".9"/><path d="M3.500 7.500L16 18 28.500 7.500M3.500 24.500l9-9M28.500 24.500l-9-9" fill="none" stroke="#4c576a" stroke-width=".9"/>`,
  mines: (g) => `<circle cx="16" cy="17" r="9.500" fill="${g("#7b8494", "#15181e")}" stroke="#000" stroke-width=".8"/><path d="M16 3.500v5M16 25.500v5M2.500 17h5M24.500 17h5M6.500 7.500l3.500 3.500M22 23l3.500 3.500M25.500 7.500L22 11M10 23l-3.500 3.500" stroke="#15181e" stroke-width="2.200" stroke-linecap="round"/><circle cx="12.500" cy="13.500" r="2.400" fill="#fff" opacity=".8"/>`,
  volume: () => `<path d="M3 12h6l8-7v22l-8-7H3z" fill="#46556e" stroke="#1d2636" stroke-width=".9"/><path d="M20.500 11q4 5 0 10M24 8q7 8 0 16" fill="none" stroke="#46556e" stroke-width="2.200" stroke-linecap="round"/>`,
  mute: () => `<path d="M3 12h6l8-7v22l-8-7H3z" fill="#8a93a3" stroke="#4a5364" stroke-width=".9"/><path d="M21 12l8 8M29 12l-8 8" stroke="#c22a1c" stroke-width="2.600" stroke-linecap="round"/>`,
  clipboard: (g) => `<rect x="6" y="4.500" width="20" height="24.500" rx="1.600" fill="${g("#c99a5b", "#8a5a22")}" stroke="#4e2f10" stroke-width=".9"/><rect x="9" y="8" width="14" height="18.500" fill="#fff" stroke="#6b7688" stroke-width=".6"/><rect x="11.500" y="2.500" width="9" height="5" rx="1" fill="#c9d1dd" stroke="#4c576a" stroke-width=".8"/><path d="M11 13h10M11 16.500h10M11 20h7" stroke="#8a95a8"/>`,
};

function gear(cx: number, cy: number, r: number, ri: number, n: number) {
  const p: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, w = Math.PI / n;
    for (const [t, rr] of [[a - w * .95, ri], [a - w * .55, r], [a + w * .55, r], [a + w * .95, ri]] as const) p.push(`${(cx + rr * Math.cos(t)).toFixed(1)} ${(cy + rr * Math.sin(t)).toFixed(1)}`);
  }
  return "M" + p.join("L") + "Z";
}

export function kicon(name: string, id: string): string {
  const defs: string[] = [];
  const g = (c1: string, c2: string) => {
    const gid = `${id}-${defs.length}`;
    defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`);
    return `url(#${gid})`;
  };
  const body = (D[name] ?? D.text)(g);
  return `<defs>${defs.join("")}</defs>${body}`;
}
