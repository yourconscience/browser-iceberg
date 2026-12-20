// SeaMonkey's toolbar pictures, drawn for this site in the spirit of its Default theme: solid
// coloured shapes with a dark outline, on a 32 px grid (16 px for the small ones).
const s = (b: string, v = 32) => `<svg viewBox="0 0 ${v} ${v}" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${b}</svg>`;
const ENV = `<path d="M5 14 17 5l11 7v14H5z" fill="#f4efe2" stroke="#6d6656"/><path d="M5 14l12 8 11-10" fill="none" stroke="#8d8572"/><path d="M9 11.5 17 6l8 5-8 7z" fill="#fff" stroke="#b9b09a" stroke-width=".8"/>`;
const badge = (b: string) => s(ENV + b);
const LEFT = `<path d="M15 19h7v5h-7v4l-8-6.500 8-6.500z" fill="#4f8fe6" stroke="#173f86"/>`;
const RIGHT = `<path d="M17 19h-7v5h7v4l8-6.500-8-6.500z" fill="#4f8fe6" stroke="#173f86"/>`;
const PAGE = `<path d="M7 4h13l6 6v18H7z" fill="#fff" stroke="#5d6b80"/><path d="M20 4v6h6" fill="#dfe8f5" stroke="#5d6b80"/>`;
const PENCIL = `<path d="M25 12l4 4-10 11-5 1 1-5z" fill="#ffc83a" stroke="#7a5200"/><path d="M14 28l1-5 4 4z" fill="#f4dcb4" stroke="#7a5200"/>`;
const GLOBE = (r = 12) => `<circle cx="16" cy="16" r="${r}" fill="#2f6fd0" stroke="#12306e"/><path d="M8 12c4-5 8-3 8 0s-4 3-4 6-4 1-5-1zM19 9c3 0 6 3 6 6l-5 2c-3 0-3-6-1-8zM15 21c3-1 6 1 5 4l-4 2c-2-1-3-5-1-6z" fill="#66c25a"/>`;

export const SM: Record<string, string> = {
  back: s(`<path d="M15 5 3 16l12 11v-6h13V11H15z" fill="#58b632" stroke="#1d5c0c"/><path d="M14 9 6.500 16H27v-4H14z" fill="#a7e57f"/>`),
  fwd: s(`<path d="M17 5l12 11-12 11v-6H4V11h13z" fill="#58b632" stroke="#1d5c0c"/><path d="M18 9l7.500 7H5v-4h13z" fill="#a7e57f"/>`),
  reload: s(`<path d="M8 4h11a6 6 0 0 1 6 6v8h4l-8 10-8-10h5v-7H8z" fill="#4a86dc" stroke="#163f86"/><path d="M9 5.500h10a4.500 4.500 0 0 1 4 3H9z" fill="#a9cbf7"/>`),
  stop: s(`<path d="M11 4h10l7 7v10l-7 7H11l-7-7V11z" fill="#e0392b" stroke="#7d1109"/><path d="M11.500 5.500h9l5.500 6H6z" fill="#f58d82"/><path d="M11 11l10 10M21 11 11 21" stroke="#fff" stroke-width="3.200"/>`),
  print: s(`<path d="M9 4h13l-2 10H7z" fill="#fff" stroke="#5d6470"/><path d="M4 14h23l2 4v6H3v-5z" fill="#c9ced6" stroke="#4c525d"/><path d="M7 21h17l2 6H6z" fill="#fff" stroke="#5d6470"/><path d="M11 8h7M10.500 11h7" stroke="#8ea6c9"/><circle cx="25" cy="18" r="1.200" fill="#43b32f"/>`),
  search: s(`<circle cx="13" cy="13" r="8" fill="#d8ecff" stroke="#4b5563" stroke-width="2.400"/><path d="M19 19l9 9" stroke="#8a4b12" stroke-width="5"/><path d="M8.500 12a5 5 0 0 1 4-4" stroke="#fff" stroke-width="2" fill="none"/>`),
  home: s(`<path d="M7 15h18v13H7z" fill="#f6ead0" stroke="#6b4a1c"/><path d="M3 16 16 4l13 12-2 2L16 8 5 18z" fill="#c5362a" stroke="#6f130b"/><path d="M14 20h5v8h-5z" fill="#8a5a2b" stroke="#54320f"/><path d="M22 6h3v5l-3-3z" fill="#a8998a" stroke="#54432f"/>`),
  folder: s(`<path d="M3 8h10l2 3h14v15H3z" fill="#f3cc62" stroke="#8a6410"/><path d="M4.500 14h23v10.500h-23z" fill="#ffe39b"/>`),
  mark: s(`<path d="M5 12 13 4l15 15-8 9z" fill="#6ec15a" stroke="#1f5c16"/><circle cx="12" cy="11" r="2" fill="#fff" stroke="#1f5c16"/><path d="M14 17l5 5M17 14l5 5" stroke="#d7f3cd" stroke-width="1.600"/>`),
  getmsg: badge(`<path d="M20 15h6v6h4l-7 8-7-8h4z" fill="#58b632" stroke="#1d5c0c"/>`),
  compose: s(PAGE + `<path d="M10 12h9M10 16h7M10 20h5" stroke="#9db2d0"/>` + PENCIL),
  reply: badge(LEFT), forward: badge(`<g transform="translate(5 1)">${RIGHT}</g>`),
  next: badge(`<path d="M8 2l2 5 5 .5-4 3.500 1.200 5L8 13.300 3.800 16 5 11 1 7.500 6 7z" fill="#ffcf3f" stroke="#8a5f00"/>`),
  junk: s(`<path d="M8 10h16l-2 18H10z" fill="#c9ced6" stroke="#4c525d"/><path d="M6 7h20v3H6z" fill="#e6e9ee" stroke="#4c525d"/><path d="M13 7V4h6v3M13 14v10M16 14v10M19 14v10" fill="none" stroke="#4c525d"/>`),
  del: badge(`<path d="M17 18l10 10M27 18 17 28" stroke="#7d1109" stroke-width="5"/><path d="M17 18l10 10M27 18 17 28" stroke="#f04a3a" stroke-width="3"/>`),
  flag: badge(`<path d="M22 16l7 7-7 7-7-7z" fill="#4f8fe6" stroke="#173f86"/>`),
  send: badge(`<path d="M15 21h6v-4l8 7-8 7v-4h-6z" fill="#58b632" stroke="#1d5c0c"/>`),
  address: s(`<path d="M6 4h20v24H6z" fill="#58a544" stroke="#1d5314"/><path d="M9 8h14v13H9z" fill="#f7f9f2" stroke="#1d5314" stroke-width=".8"/><circle cx="16" cy="12.500" r="2.500" fill="#4f8fe6"/><path d="M11.500 20a4.500 4.500 0 0 1 9 0z" fill="#4f8fe6"/><path d="M4 9h4M4 15h4M4 21h4" stroke="#333" stroke-width="1.600"/>`),
  attach: s(`<path d="M22 9 11 20a4 4 0 0 0 6 6L28 14a6.500 6.500 0 0 0-9-9L7 17" fill="none" stroke="#4c5f80" stroke-width="5"/><path d="M22 9 11 20a4 4 0 0 0 6 6L28 14a6.500 6.500 0 0 0-9-9L7 17" fill="none" stroke="#c3d3ee" stroke-width="2.600"/>`),
  save: s(`<path d="M4 4h22l3 3v21H4z" fill="#4a73c4" stroke="#1c356e"/><path d="M9 4h13v9H9z" fill="#e8edf6" stroke="#1c356e" stroke-width=".8"/><path d="M8 17h17v11H8z" fill="#fff" stroke="#1c356e" stroke-width=".8"/><path d="M18 5.500h2.500v5H18z" fill="#1c356e"/><path d="M11 21h11M11 24h11" stroke="#9db2d0"/>`),
  newpage: s(PAGE + `<path d="M8 16l1.500 4 4 .5-3 3 .7 4-3.200-2-3.500 2 .8-4-3-3 4.200-.5z" fill="#ffcf3f" stroke="#8a5f00"/>`),
  card: s(`<path d="M3 8h26v17H3z" fill="#fffbe8" stroke="#6b5f38"/><circle cx="10" cy="14" r="3" fill="#4f8fe6"/><path d="M5.500 22a4.500 4.500 0 0 1 9 0z" fill="#4f8fe6"/><path d="M18 13h8M18 17h8M18 21h5" stroke="#8d8572"/>`),
  link: s(`<g fill="none" stroke="#30466f" stroke-width="4.600"><path d="M13 19l-3 3a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M19 13l3-3a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0"/></g><g fill="none" stroke="#b9cdf2" stroke-width="2"><path d="M13 19l-3 3a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M19 13l3-3a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0"/></g>`),
  table: s(`<path d="M4 6h24v20H4z" fill="#fff" stroke="#3f5f98"/><path d="M4 6h24v6H4z" fill="#6f9be0" stroke="#3f5f98"/><path d="M4 19h24M12 12v14M20 12v14" stroke="#3f5f98"/>`),
  image: s(`<path d="M4 5h24v22H4z" fill="#bfe2fb" stroke="#4c5f80"/><path d="M5 24l7-9 5 5 4-4 6 7v3H5z" fill="#58a544" stroke="#1d5314" stroke-width=".8"/><circle cx="22" cy="10.500" r="2.500" fill="#ffd23e" stroke="#a27400" stroke-width=".8"/>`),
  rule: s(`<path d="M5 8h22M5 24h22" stroke="#a9b4c6" stroke-width="2"/><path d="M3 15h26v2H3z" fill="#3f5f98" stroke="#22375f"/>`),
  // the component bar
  c_nav: s(GLOBE()), c_mail: s(ENV), c_edit: s(`<g transform="translate(-3 -3) scale(.95)">${GLOBE(11)}</g><g transform="translate(1 2)">${PENCIL}</g>`),
  c_book: s(`<path d="M5 5h22v22H5z" fill="#58a544" stroke="#1d5314"/><path d="M9 5v22" stroke="#1d5314"/><path d="M13 10h10M13 14h10M13 18h7" stroke="#e7f6df" stroke-width="2"/>`),
  c_chat: `<svg viewBox="0 0 32 32" aria-hidden="true"><text x="16" y="23" text-anchor="middle" font-family="Trebuchet MS, Verdana, sans-serif" font-weight="700" font-style="italic" font-size="20" fill="#1b1b1b">cZ</text></svg>`,
  plug: s(`<path d="M1 16h7M24 16h7" stroke="#333" stroke-width="3"/><path d="M8 10h6v12H8zM18 10h6v12h-6z" fill="#9aa2ad" stroke="#333"/><path d="M14 13h4M14 19h4" stroke="#333" stroke-width="2"/>`),
  unplug: s(`<path d="M1 16h5M26 16h5" stroke="#333" stroke-width="3"/><path d="M6 10h5v12H6zM21 10h5v12h-5z" fill="#d5d9df" stroke="#333"/><path d="M11 13h3M11 19h3" stroke="#333" stroke-width="2"/>`),
};
