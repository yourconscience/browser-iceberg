// Desktop backgrounds of the Windows simulations, all drawn in CSS and SVG here: patterns for 95,
// a green hill under a blue sky for XP (our own landscape), light rays over a bay for 7.
import type { WinKind } from "./win.svelte";

const svg = (w: number, h: number, body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${body}</svg>`)}")`;
export interface Wall { id: string; ru: string; en: string; css: string }

const cloud = (x: number, y: number, k: number, o: number) => `<g transform="translate(${x} ${y}) scale(${k})" fill="#fff" opacity="${o}"><ellipse cx="0" cy="0" rx="90" ry="20"/><ellipse cx="-38" cy="-14" rx="42" ry="24"/><ellipse cx="8" cy="-26" rx="50" ry="32"/><ellipse cx="52" cy="-10" rx="40" ry="20"/></g>`;

const HILL = svg(1024, 768, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2462c4"/><stop offset=".55" stop-color="#6aa5ea"/><stop offset="1" stop-color="#d4e8fa"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#9ccf46"/><stop offset=".45" stop-color="#5fa326"/><stop offset="1" stop-color="#2f6f16"/></linearGradient><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb83c"/><stop offset="1" stop-color="#3f8420"/></linearGradient>
<radialGradient id="l" cx=".66" cy="0" r=".7"><stop offset="0" stop-color="#e9ff9a" stop-opacity=".55"/><stop offset="1" stop-color="#e9ff9a" stop-opacity="0"/></radialGradient><filter id="b" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="9"/></filter><filter id="b2" x="-40%" y="-200%" width="180%" height="500%"><feGaussianBlur stdDeviation="26"/></filter></defs>
<rect width="1024" height="768" fill="url(#s)"/><g filter="url(#b)">${cloud(190, 150, 1.35, .9)}${cloud(520, 92, .8, .75)}${cloud(850, 196, 1.15, .85)}${cloud(640, 300, .7, .6)}${cloud(70, 330, .75, .55)}</g>
<path d="M0 520 Q170 455 380 492 T780 470 Q910 452 1024 476 V768 H0z" fill="url(#g2)"/><path d="M0 640 C180 560 330 486 560 478 C760 471 900 540 1024 600 V768 H0z" fill="url(#g)"/><path d="M0 640 C180 560 330 486 560 478 C760 471 900 540 1024 600 V768 H0z" fill="url(#l)"/>
<ellipse cx="300" cy="690" rx="260" ry="44" fill="#1f5410" opacity=".35" filter="url(#b2)"/>`);

const AERO = svg(1366, 768, `<defs><radialGradient id="a" cx=".5" cy=".42" r=".85"><stop offset="0" stop-color="#3fb4e8"/><stop offset=".45" stop-color="#1479bd"/><stop offset="1" stop-color="#072d5c"/></radialGradient><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="w" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9be7ff" stop-opacity="0"/><stop offset=".5" stop-color="#d8f7ff" stop-opacity=".7"/><stop offset="1" stop-color="#9be7ff" stop-opacity="0"/></linearGradient><filter id="f"><feGaussianBlur stdDeviation="16"/></filter><filter id="f2"><feGaussianBlur stdDeviation="3"/></filter></defs>
<rect width="1366" height="768" fill="url(#a)"/><g filter="url(#f)" opacity=".55"><path d="M683 340L420 -60H560z" fill="url(#r)"/><path d="M683 340L640 -60H760z" fill="url(#r)"/><path d="M683 340L860 -60H1010z" fill="url(#r)"/><path d="M683 340L180 -60H300z" fill="url(#r)" opacity=".6"/><path d="M683 340L1120 -60H1260z" fill="url(#r)" opacity=".6"/></g>
<g fill="none" stroke="url(#w)" filter="url(#f2)"><path d="M-40 560C260 430 520 640 800 520S1220 430 1420 520" stroke-width="5"/><path d="M-40 600C300 500 540 690 820 580S1200 500 1420 590" stroke-width="3" opacity=".7"/><path d="M-40 520C220 360 500 590 780 460S1240 350 1420 430" stroke-width="2" opacity=".6"/></g>
<g transform="translate(683 352)"><path d="M-86 22L-34 -62L-6 -22L18 -54L84 22z" fill="#fff" opacity=".96"/><path d="M-34 -62L-6 -22L-18 22H-52z" fill="#cfeaf6"/><path d="M-86 22H84L52 92L-46 98z" fill="#bdeaff" opacity=".42"/><path d="M-86 22H84" stroke="#fff" stroke-width="3" opacity=".8"/></g>`);

const NIGHT = svg(1366, 768, `<defs><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b1e"/><stop offset=".7" stop-color="#123456"/><stop offset="1" stop-color="#0a1a2c"/></linearGradient><filter id="f"><feGaussianBlur stdDeviation="26"/></filter></defs><rect width="1366" height="768" fill="url(#n)"/><g filter="url(#f)" opacity=".7"><path d="M60 380C260 120 420 420 640 200S1040 60 1320 260V330C1080 160 900 320 680 320S320 520 60 470z" fill="#3fe0a0"/><path d="M200 300C420 60 620 260 860 130S1200 120 1340 60V140C1150 200 1000 180 860 230S440 260 200 380z" fill="#5b7bff" opacity=".7"/></g><path d="M0 620L180 520L300 590L470 470L640 600L820 510L1010 610L1190 500L1366 600V768H0z" fill="#081522"/><path d="M470 470L520 515L450 530L430 498zM1190 500L1236 540L1160 548zM180 520L222 548L150 552z" fill="#b8dcf0" opacity=".75"/>`);

export const WALLS: Record<WinKind, Wall[]> = {
  w95: [
    { id: "default", ru: "(Нет)", en: "(None)", css: "#008080" },
    { id: "clouds", ru: "Облака", en: "Clouds", css: svg(800, 600, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b78c8"/><stop offset="1" stop-color="#a9d0f2"/></linearGradient><filter id="b" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="10"/></filter></defs><rect width="800" height="600" fill="url(#s)"/><g filter="url(#b)">${cloud(160, 130, 1.2, .9)}${cloud(560, 90, 1, .8)}${cloud(390, 290, 1.5, .85)}${cloud(690, 390, 1.1, .8)}${cloud(120, 470, 1.3, .85)}${cloud(500, 540, 1, .7)}</g>`) + " center / cover" },
    { id: "bricks", ru: "Кирпичи", en: "Bricks", css: `${svg(32, 16, `<rect width="32" height="16" fill="#a04830"/><path d="M0 .5h32M0 8.500h32M8.500 0v8M24.500 8v8" stroke="#d8c8b8"/><path d="M0 7.500h32M0 15.500h32" stroke="#6a2c1c"/>`)} 0 0 / 64px 32px` },
    { id: "waves", ru: "Волны", en: "Waves", css: `${svg(32, 16, `<rect width="32" height="16" fill="#000080"/><path d="M0 8q8-8 16 0t16 0" fill="none" stroke="#4060d0" stroke-width="2"/><path d="M0 15q8-8 16 0t16 0" fill="none" stroke="#2038a0" stroke-width="2"/>`)} 0 0 / 64px 32px` },
    { id: "tiles", ru: "Плитка", en: "Tiles", css: `${svg(32, 32, `<rect width="32" height="32" fill="#406040"/><path d="M16 2l14 14-14 14L2 16z" fill="#5c8a5c"/><path d="M16 9l7 7-7 7-7-7z" fill="#c8b860"/>`)} 0 0 / 48px 48px` },
    { id: "black", ru: "Чёрный", en: "Black", css: "#000" },
  ],
  xp: [
    { id: "default", ru: "Холмы", en: "Green Hill", css: HILL + " center / cover" },
    { id: "blue", ru: "Лазурь", en: "Azure", css: "linear-gradient(120deg, #0a3fb0, #3f8bea 45%, #a7d0ff 60%, #2a63c8)" },
    { id: "night", ru: "Северное сияние", en: "Northern Lights", css: NIGHT + " center / cover" },
    { id: "none", ru: "(Нет)", en: "(None)", css: "#004e98" },
  ],
  w7: [
    { id: "default", ru: "Льдина", en: "The Floe", css: AERO + " center / cover" },
    { id: "night", ru: "Северное сияние", en: "Northern Lights", css: NIGHT + " center / cover" },
    { id: "hill", ru: "Холмы", en: "Green Hill", css: HILL + " center / cover" },
    { id: "graphite", ru: "Графит", en: "Graphite", css: "radial-gradient(90% 90% at 30% 20%, #6d7683, #23272e)" },
  ],
};
export const wallCss = (kind: WinKind, id: string, img: string) => (id === "img" && img ? `#008080 url(${img}) center / contain` : WALLS[kind].find((x) => x.id === id)?.css ?? WALLS[kind][0].css);
