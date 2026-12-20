// Toolbar pictures for Netscape Navigator 3.0, drawn in the chunky colour style of 1996.
const I = (body: string) => `<svg viewBox="0 0 26 24" width="26" height="24" aria-hidden="true">${body}</svg>`;
const arrowL = `<path d="M3 12l9-8v5h11v6H12v5z" fill="url(#nsA)" stroke="#000" stroke-linejoin="round"/><path d="M5 12l6-5.3" stroke="#d9ecff" stroke-width="1.2"/>`;
const grad = `<defs><linearGradient id="nsA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc7ff"/><stop offset=".5" stop-color="#3b78d8"/><stop offset="1" stop-color="#173f88"/></linearGradient></defs>`;

export const NS_ICONS: Record<string, string> = {
  back: I(grad + arrowL),
  fwd: I(grad + `<g transform="translate(26 0) scale(-1 1)">${arrowL}</g>`),
  home: I(`<path d="M4 12L13 4l9 8" fill="none" stroke="#000" stroke-width="1.4"/><path d="M6 11v10h14V11l-7-6z" fill="#f4f0e0" stroke="#000"/><path d="M3 12.5L13 3.5l10 9-1.6 1.4L13 6.3l-8.4 7.6z" fill="#c8312a" stroke="#000" stroke-linejoin="round"/><rect x="11" y="14" width="4.5" height="7" fill="#7a4a1f" stroke="#000"/><rect x="16.5" y="12.5" width="3" height="3" fill="#8fd0ff" stroke="#000"/><rect x="17" y="3.5" width="2.5" height="4" fill="#7a2a1a" stroke="#000"/>`),
  reload: I(`<path d="M20 9a8 8 0 1 0 1 6" fill="none" stroke="#000" stroke-width="4.6"/><path d="M20 9a8 8 0 1 0 1 6" fill="none" stroke="#3fb34a" stroke-width="2.6"/><path d="M15 4l7 1-1.6 6.8z" fill="#3fb34a" stroke="#000" stroke-linejoin="round"/>`),
  images: I(`<rect x="3" y="4" width="20" height="16" fill="#fff" stroke="#000"/><rect x="5" y="6" width="16" height="12" fill="#8ed1ff"/><circle cx="17" cy="9.5" r="2" fill="#ffd400" stroke="#b07800" stroke-width=".6"/><path d="M5 18l5-6 3 3 3-4 5 7z" fill="#2f9a3a" stroke="#14501a" stroke-width=".6"/>`),
  open: I(`<path d="M3 7h7l2 2h9v11H3z" fill="#f2cf54" stroke="#000"/><path d="M3 20l3-8h18l-3 8z" fill="#ffe58a" stroke="#000" stroke-linejoin="round"/><path d="M15 2v6M12.5 5.5L15 8l2.5-2.5" fill="none" stroke="#1a4fbf" stroke-width="1.6"/>`),
  print: I(`<rect x="7" y="3" width="12" height="7" fill="#fff" stroke="#000"/><path d="M3 10h20v8H3z" fill="#b8b8b8" stroke="#000"/><rect x="7" y="15" width="12" height="7" fill="#fff" stroke="#000"/><path d="M9 18h8M9 20h6" stroke="#555"/><rect x="18.5" y="12" width="2.5" height="1.6" fill="#2a2"/>`),
  find: I(`<path d="M3 3h11l4 4v14H3z" fill="#fff" stroke="#000"/><path d="M5.5 9h8M5.5 12h6M5.5 15h7" stroke="#888"/><rect x="11" y="10" width="5" height="9" rx="2" fill="#333" stroke="#000"/><rect x="17" y="10" width="5" height="9" rx="2" fill="#333" stroke="#000"/><rect x="15.5" y="12" width="2" height="3" fill="#333" stroke="#000"/><circle cx="13.5" cy="18" r="2.4" fill="#7ac0ff" stroke="#000"/><circle cx="19.5" cy="18" r="2.4" fill="#7ac0ff" stroke="#000"/>`),
  stop: I(`<path d="M8.5 2h9l6 6v8.5l-6 6h-9l-6-6V8z" fill="#d8231b" stroke="#000"/><path d="M9 3.2h8l5.3 5.3" fill="none" stroke="#ff8a80"/><rect x="6.5" y="10" width="13" height="3.6" fill="#fff" stroke="#000" stroke-width=".7"/>`),
  key: `<svg viewBox="0 0 24 14" width="24" height="14" aria-hidden="true"><g transform="rotate(-10 6 7)"><circle cx="5" cy="7" r="3.6" fill="#e6c34a" stroke="#000"/><circle cx="5" cy="7" r="1.3" fill="#c0c0c0" stroke="#000" stroke-width=".6"/><path d="M8.6 6h3.2v2H8.6z" fill="#e6c34a" stroke="#000"/></g><g transform="translate(1.5 1.2) rotate(12 18 7)"><path d="M13.6 6h7v2h-1v2.2h-1.4V8h-1.2v2.2h-1.4V8h-2z" fill="#e6c34a" stroke="#000"/></g></svg>`,
  mail: `<svg viewBox="0 0 22 14" width="22" height="14" aria-hidden="true"><rect x="2" y="2" width="18" height="11" fill="#fff" stroke="#000"/><path d="M2 2l9 6 9-6" fill="none" stroke="#000"/></svg>`,
  mailNew: `<svg viewBox="0 0 22 14" width="22" height="14" aria-hidden="true"><rect x="2" y="2" width="18" height="11" fill="#fff" stroke="#000"/><path d="M2 2l9 6 9-6" fill="none" stroke="#000"/><rect x="16" y="0" width="5" height="9" fill="#e03020" stroke="#000"/><path d="M18.5 1.5v4.4M18.5 7v.9" stroke="#fff" stroke-width="1.4"/></svg>`,
  // mail window
  getmail: I(`<rect x="3" y="7" width="16" height="12" fill="#fff" stroke="#000"/><path d="M3 7l8 6 8-6" fill="none" stroke="#000"/><path d="M21 2v9M18 8l3 3 3-3" fill="none" stroke="#1a8a2a" stroke-width="2"/>`),
  tomail: I(`<rect x="3" y="7" width="16" height="12" fill="#fff" stroke="#000"/><path d="M3 7l8 6 8-6" fill="none" stroke="#000"/><path d="M14 20l9-11 2 1.6-9 11-3 1z" fill="#ffd84a" stroke="#000"/>`),
  remail: I(`<rect x="7" y="8" width="16" height="12" fill="#fff" stroke="#000"/><path d="M7 8l8 6 8-6" fill="none" stroke="#000"/><path d="M10 4H4v6M4 4l6 6" fill="none" stroke="#1a4fbf" stroke-width="2"/>`),
  forward: I(`<rect x="3" y="8" width="16" height="12" fill="#fff" stroke="#000"/><path d="M3 8l8 6 8-6" fill="none" stroke="#000"/><path d="M16 4h6v6M22 4l-6 6" fill="none" stroke="#1a4fbf" stroke-width="2"/>`),
  prev: I(`<path d="M13 4l-9 8 9 8z" fill="#3fb34a" stroke="#000" stroke-linejoin="round"/><rect x="14" y="9" width="8" height="6" fill="#3fb34a" stroke="#000"/>`),
  next: I(`<path d="M13 4l9 8-9 8z" fill="#3fb34a" stroke="#000" stroke-linejoin="round"/><rect x="4" y="9" width="8" height="6" fill="#3fb34a" stroke="#000"/>`),
  del: I(`<path d="M6 7h14l-1.5 14h-11z" fill="#d6d6d6" stroke="#000"/><rect x="4" y="4" width="18" height="3" fill="#bbb" stroke="#000"/><path d="M10 9.5v9M13 9.5v9M16 9.5v9" stroke="#777"/>`),
  send: I(`<path d="M2 12l21-8-6 17-4-7z" fill="#fff" stroke="#000" stroke-linejoin="round"/><path d="M13 14l10-10" stroke="#000"/>`),
};
