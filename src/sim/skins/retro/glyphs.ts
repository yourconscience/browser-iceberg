// Small drawn glyphs shared by the retro skins and desktops: caption buttons of each OS and a few
// generic icons (folders, documents, the computer, the notepad). All drawn here, no system artwork.

const s = (w: number, h: number, body: string, extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" ${extra}>${body}</svg>`;

/** Windows 95 caption buttons (8x7 pixel glyphs). */
export const W95 = {
  min: s(8, 7, `<rect x="1" y="5" width="6" height="2"/>`),
  max: s(9, 9, `<path d="M0 0h9v9H0zM1 2v6h7V2z" fill-rule="evenodd"/>`),
  restore: s(8, 8, `<path d="M2 0h6v5H6v3H0V3h2zM3 1v1h4V1zM1 4v1h4V4zM1 5v2h4V5z" fill-rule="evenodd"/>`),
  close: s(8, 7, `<path d="M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v1h1v1h1v1h1v1H6V6H5V5H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0z"/>`),
};

/** Windows XP caption buttons (white strokes). */
export const XP = {
  min: `<svg viewBox="0 0 11 11"><rect x="2" y="7" width="6" height="3" fill="#fff"/></svg>`,
  max: `<svg viewBox="0 0 11 11"><path d="M1 1h9v9H1z" fill="none" stroke="#fff" stroke-width="1.5"/><rect x="1" y="1" width="9" height="2.6" fill="#fff"/></svg>`,
  restore: `<svg viewBox="0 0 11 11"><path d="M3.5 1h6.5v6" fill="none" stroke="#fff" stroke-width="1.4"/><rect x="3.5" y="1" width="6.5" height="2" fill="#fff"/><path d="M1 4h6v6H1z" fill="none" stroke="#fff" stroke-width="1.4"/><rect x="1" y="4" width="6" height="2" fill="#fff"/></svg>`,
  close: `<svg viewBox="0 0 11 11"><path d="M1.5 1.5l8 8M9.5 1.5l-8 8" stroke="#fff" stroke-width="2.2" stroke-linecap="square"/></svg>`,
};

/** Windows 7 caption buttons. */
export const W7 = {
  min: `<svg viewBox="0 0 10 10"><rect x="1" y="6.5" width="8" height="2.5" fill="#fff" stroke="#333" stroke-width=".6"/></svg>`,
  max: `<svg viewBox="0 0 10 10"><path d="M1 1.5h8v7H1z" fill="none" stroke="#fff" stroke-width="2"/></svg>`,
  restore: `<svg viewBox="0 0 10 10"><path d="M3 1h6v5" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M1 3.5h6v5.5H1z" fill="none" stroke="#fff" stroke-width="1.8"/></svg>`,
  close: `<svg viewBox="0 0 10 10"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="#fff" stroke-width="2"/></svg>`,
};

/** NeXTSTEP title bar buttons. */
export const NX = {
  mini: `<svg viewBox="0 0 11 11" width="11" height="11"><rect x="1.5" y="1.5" width="8" height="8" fill="none" stroke="#000"/><rect x="3" y="3" width="2" height="2"/></svg>`,
  close: `<svg viewBox="0 0 11 11" width="11" height="11"><path d="M2 2l7 7M9 2l-7 7" stroke="#000" stroke-width="1.6"/></svg>`,
  /** The broken close box: the document has been edited and not saved. */
  dirty: `<svg viewBox="0 0 11 11" width="11" height="11"><path d="M2 2l2.6 2.6M6.4 6.4L9 9M9 2L6.4 4.6M4.6 6.4L2 9" stroke="#000" stroke-width="1.6"/></svg>`,
};

/** Motif window manager decorations. */
export const MO = {
  menu: `<svg viewBox="0 0 14 14" width="14" height="14"><rect x="2" y="5" width="10" height="4" fill="#c9c9c9"/><path d="M2 5h10v1H3v3H2z" fill="#fff"/><path d="M12 5v4H2v-1h9V5z" fill="#4b4b4b"/></svg>`,
  min: `<svg viewBox="0 0 14 14" width="14" height="14"><rect x="5" y="5" width="4" height="4" fill="#c9c9c9"/><path d="M5 5h4v1H6v3H5z" fill="#fff"/><path d="M9 5v4H5V8h3V5z" fill="#4b4b4b"/></svg>`,
  max: `<svg viewBox="0 0 14 14" width="14" height="14"><rect x="2" y="2" width="10" height="10" fill="#c9c9c9"/><path d="M2 2h10v1H3v9H2z" fill="#fff"/><path d="M12 2v10H2v-1h9V2z" fill="#4b4b4b"/></svg>`,
};

/** Generic 32x32 desktop icons, drawn in the period style. */
export const ICON32 = {
  computer: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="4" y="3" width="24" height="18" fill="#c0c0c0"/><rect x="4" y="3" width="24" height="1" fill="#fff"/><rect x="4" y="3" width="1" height="18" fill="#fff"/><rect x="27" y="3" width="1" height="18" fill="#000"/><rect x="4" y="20" width="24" height="1" fill="#000"/><rect x="7" y="6" width="18" height="12" fill="#008080"/><rect x="7" y="6" width="18" height="1" fill="#000"/><rect x="7" y="6" width="1" height="12" fill="#000"/><rect x="12" y="21" width="8" height="3" fill="#808080"/><rect x="3" y="24" width="26" height="5" fill="#c0c0c0"/><rect x="3" y="24" width="26" height="1" fill="#fff"/><rect x="3" y="28" width="26" height="1" fill="#000"/><rect x="28" y="24" width="1" height="5" fill="#000"/><rect x="19" y="26" width="7" height="1" fill="#000"/><rect x="5" y="26" width="2" height="1" fill="#0f0"/></svg>`,
  bin: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><path d="M8 7h16l-2 22H10z" fill="#e0e0e0" stroke="#000"/><path d="M7 5h18v3H7z" fill="#c0c0c0" stroke="#000"/><path d="M12 10l1 17M16 10v17M20 10l-1 17" stroke="#808080"/><path d="M13 3h6v2h-6z" fill="#c0c0c0" stroke="#000"/></svg>`,
  globe: `<svg viewBox="0 0 32 32" width="32" height="32"><circle cx="16" cy="16" r="12" fill="#2c78d4" stroke="#0b2a66"/><path d="M9 11c3 0 4 2 6 1s3-4 6-3 2 4 0 5-5 1-5 4 3 3 2 6-4 2-5 0 1-4-1-5-4 0-4-3 0-5 1-5z" fill="#3fae3c"/><ellipse cx="12" cy="10" rx="5" ry="3" fill="#fff" opacity=".35"/></svg>`,
  folder: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><path d="M3 8h9l2 2h15v17H3z" fill="#f4d64c" stroke="#806000"/><path d="M3 12h26v15H3z" fill="#ffe680" stroke="#806000"/><path d="M4 13h24" stroke="#fff6c0"/></svg>`,
  doc: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><path d="M7 3h13l6 6v20H7z" fill="#fff" stroke="#000"/><path d="M20 3v6h6" fill="#c0c0c0" stroke="#000"/><path d="M10 13h12M10 16h12M10 19h12M10 22h9" stroke="#000080"/></svg>`,
  notepad: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="7" y="5" width="18" height="24" fill="#fff" stroke="#000"/><rect x="7" y="3" width="18" height="4" fill="#2a6ad8" stroke="#000"/><path d="M10 12h12M10 15h12M10 18h12M10 21h12M10 24h8" stroke="#7d7d7d"/></svg>`,
  network: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="2" y="4" width="12" height="9" fill="#c0c0c0" stroke="#000"/><rect x="4" y="6" width="8" height="5" fill="#008080"/><rect x="18" y="4" width="12" height="9" fill="#c0c0c0" stroke="#000"/><rect x="20" y="6" width="8" height="5" fill="#008080"/><rect x="10" y="18" width="12" height="9" fill="#c0c0c0" stroke="#000"/><rect x="12" y="20" width="8" height="5" fill="#008080"/><path d="M8 13v3h16v-3M16 16v2" fill="none" stroke="#000"/></svg>`,
  drive: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="3" y="11" width="26" height="11" fill="#c0c0c0" stroke="#000"/><path d="M3 11l3-4h20l3 4" fill="#dfdfdf" stroke="#000"/><rect x="6" y="17" width="3" height="2" fill="#0c0"/><path d="M14 18h12" stroke="#808080"/></svg>`,
  floppy: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="5" y="5" width="22" height="22" fill="#303060" stroke="#000"/><rect x="10" y="5" width="12" height="8" fill="#c0c0c0"/><rect x="18" y="6" width="3" height="6" fill="#303060"/><rect x="8" y="17" width="16" height="10" fill="#fff"/></svg>`,
  web: `<svg viewBox="0 0 32 32" width="32" height="32"><rect x="4" y="5" width="24" height="22" fill="#fff" stroke="#000"/><rect x="4" y="5" width="24" height="4" fill="#000080"/><circle cx="16" cy="18" r="6" fill="#2c78d4" stroke="#0b2a66"/><path d="M12 16c2 0 2 1 3 1s2-2 4-1 0 3-1 3-2 0-2 2-2 1-2 0" fill="#3fae3c"/></svg>`,
  printer: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="9" y="4" width="14" height="9" fill="#fff" stroke="#000"/><rect x="4" y="12" width="24" height="11" fill="#c0c0c0" stroke="#000"/><rect x="9" y="20" width="14" height="8" fill="#fff" stroke="#000"/><rect x="22" y="15" width="3" height="2" fill="#0c0"/></svg>`,
  control: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><path d="M3 8h9l2 2h15v17H3z" fill="#f4d64c" stroke="#806000"/><path d="M3 12h26v15H3z" fill="#ffe680" stroke="#806000"/><rect x="9" y="15" width="14" height="9" fill="#c0c0c0" stroke="#000"/><path d="M12 17v5M16 17v5M20 17v5" stroke="#000"/><rect x="11" y="18" width="3" height="2" fill="#808080"/><rect x="15" y="20" width="3" height="2" fill="#808080"/><rect x="19" y="17" width="3" height="2" fill="#808080"/></svg>`,
  run: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="4" y="6" width="24" height="20" fill="#c0c0c0" stroke="#000"/><rect x="4" y="6" width="24" height="4" fill="#000080"/><rect x="8" y="16" width="16" height="4" fill="#fff" stroke="#808080"/></svg>`,
  help: `<svg viewBox="0 0 32 32" width="32" height="32"><path d="M6 5h18l3 3v19H6z" fill="#2a5bd7" stroke="#0b1f66"/><path d="M9 5v22" stroke="#7fa0ff"/><text x="17" y="22" font-family="Georgia,serif" font-weight="700" font-size="15" text-anchor="middle" fill="#ffe14d">?</text></svg>`,
  shutdown: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="3" y="6" width="22" height="16" fill="#c0c0c0" stroke="#000"/><rect x="6" y="9" width="16" height="10" fill="#000"/><rect x="10" y="22" width="8" height="3" fill="#808080"/><circle cx="24" cy="24" r="6" fill="#d02020" stroke="#000" shape-rendering="auto"/><path d="M24 20v5" stroke="#fff" stroke-width="2"/></svg>`,
  docs: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><path d="M3 8h9l2 2h15v17H3z" fill="#f4d64c" stroke="#806000"/><path d="M8 6h12l4 4v12H8z" fill="#fff" stroke="#000"/><path d="M3 14h26v13H3z" fill="#ffe680" stroke="#806000"/></svg>`,
  settings: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="4" y="6" width="24" height="20" fill="#c0c0c0" stroke="#000"/><path d="M8 12h16M8 17h16M8 22h16" stroke="#808080"/><rect x="11" y="10" width="3" height="4" fill="#000080"/><rect x="18" y="15" width="3" height="4" fill="#000080"/><rect x="13" y="20" width="3" height="4" fill="#000080"/></svg>`,
  find: `<svg viewBox="0 0 32 32" width="32" height="32"><path d="M5 4h14l5 5v19H5z" fill="#fff" stroke="#000"/><circle cx="17" cy="17" r="6" fill="#bfe3ff" stroke="#000" stroke-width="2"/><path d="M21 21l6 6" stroke="#7a4a1a" stroke-width="3.5"/></svg>`,
  dos: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="3" y="5" width="26" height="22" fill="#000" stroke="#808080"/><rect x="3" y="5" width="26" height="4" fill="#000080"/><path d="M6 14h3M6 17h8M10 20h1" stroke="#c0c0c0" stroke-width="2"/></svg>`,
  app: `<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="4" y="6" width="24" height="20" fill="#fff" stroke="#000"/><rect x="4" y="6" width="24" height="4" fill="#000080"/><rect x="7" y="13" width="7" height="10" fill="#c0c0c0"/></svg>`,
};
