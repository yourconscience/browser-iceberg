// Camino 1.5 (2007): the toolbar pictures, drawn for this site after the period screenshots (glossy
// round buttons: green Back and Forward, blue Reload, red Stop), and what the .ice pages do in it:
// which sites try to open a pop-up window, which carry a Flash animation and which offer a feed.

const disc = (id: string, a: string, b: string, glyph: string) =>
  `<svg viewBox="0 0 28 28" aria-hidden="true"><defs><radialGradient id="${id}" cx=".5" cy=".75" r=".75"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs>` +
  `<circle cx="14" cy="14" r="12.5" fill="url(#${id})" stroke="rgba(0,0,0,.45)"/><ellipse cx="14" cy="8.5" rx="8.5" ry="5" fill="#fff" opacity=".45"/>${glyph}</svg>`;

export const CM = {
  back: disc("cmg1", "#bff08a", "#3f9a19", `<path d="M17.5 8.5L10.5 14l7 5.5z" fill="#fff" stroke="#246b0b" stroke-width=".8" stroke-linejoin="round"/>`),
  fwd: disc("cmg2", "#bff08a", "#3f9a19", `<path d="M10.5 8.5l7 5.5-7 5.5z" fill="#fff" stroke="#246b0b" stroke-width=".8" stroke-linejoin="round"/>`),
  reload: disc("cmg3", "#bfe0ff", "#2b6bd6", `<path d="M19 13.5a5 5 0 1 1-1.6-3.7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M15.8 6.8l3.6 3.2-4.6 1.2z" fill="#fff"/>`),
  stop: disc("cmg4", "#ffc0b2", "#d1301c", `<path d="M10 10l8 8M18 10l-8 8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`),
  book: `<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M6 4.5h14a2 2 0 0 1 2 2v17H8a2 2 0 0 1-2-2z" fill="#5cbf3a" stroke="#256b12"/><path d="M8 21.5h14v2H8a1 1 0 0 1 0-2z" fill="#f4f4ec" stroke="#256b12" stroke-width=".8"/><path d="M15 4.5v8l2-1.6 2 1.6v-8z" fill="#d9302a"/><path d="M8.5 6.5h1v13h-1z" fill="#fff" opacity=".45"/></svg>`,
  feed: `<svg viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" rx="3" fill="#f08a1c"/><circle cx="4.5" cy="11.5" r="1.6" fill="#fff"/><path d="M3 7a6 6 0 0 1 6 6M3 3.5a9.5 9.5 0 0 1 9.5 9.5" fill="none" stroke="#fff" stroke-width="1.8"/></svg>`,
  globe: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#8fc2ff" stroke="#2b65c8"/><path d="M1.5 8h13M8 1.5c-3 3-3 10 0 13M8 1.5c3 3 3 10 0 13" fill="none" stroke="#2b65c8" stroke-width=".9"/></svg>`,
  folder: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 4h5l1.5 1.5H15v8H1z" fill="#8cbbf0" stroke="#4b7fbf"/></svg>`,
  person: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5.5" r="3" fill="#d7a56d"/><path d="M2.5 15a5.5 5.5 0 0 1 11 0z" fill="#5f84c8"/></svg>`,
  clock: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#fff" stroke="#666"/><path d="M8 4v4l3 2" fill="none" stroke="#333" stroke-width="1.3"/></svg>`,
  star: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l2 4.2 4.5.6-3.3 3.1.8 4.5L8 11.7l-4 2.2.8-4.5L1.5 6.3 6 5.7z" fill="#f5c518" stroke="#9a7300" stroke-width=".8"/></svg>`,
  net: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#cfe7cf" stroke="#3d8b3d"/><circle cx="8" cy="8" r="2" fill="#3d8b3d"/><path d="M8 1.5v4.5M8 10v4.5M1.5 8H6M10 8h4.5" stroke="#3d8b3d"/></svg>`,
  play: `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="rgba(0,0,0,.55)" stroke="#fff" stroke-width="2"/><path d="M16 12l12 8-12 8z" fill="#fff"/></svg>`,
};

/** Sites of the .ice web that try to open a pop-up window when they load. */
export const POPUP_SITES = ["penguin.ice", "news.ice"];
/** Sites with a Flash animation, and where it goes: after the first heading. */
export const FLASH_SITES = ["news.ice", "home.ice", "penguin.ice"];
/** Sites that offer a feed. */
export const FEED_SITES = ["news.ice", "wiki.ice"];

/** The Flash animation of a page: a little snow forecast, or a placeholder with a play button. */
export function flashHtml(host: string, blocked: boolean, L: (ru: string, en: string) => string) {
  const title = host === "penguin.ice" ? L("Пингвин танцует!", "Dancing penguin!") : host === "home.ice" ? L("Погода на льдине", "Floe weather") : L("Прогноз снегопада", "Snowfall forecast");
  const body = blocked
    ? `<button class="cm-swf-play" type="button" aria-label="${L("Запустить Flash", "Play Flash")}">${CM.play}<span>Flash</span></button>`
    : `<span class="cm-swf-run">${swfBody(host, L)}</span>`;
  return `<div class="cm-swf" data-host="${host}" title="${title}">${body}</div>`;
}
export function swfBody(host: string, L: (ru: string, en: string) => string) {
  const t = host === "penguin.ice" ? L("Пингвин танцует!", "Dancing penguin!") : host === "home.ice" ? L("На льдине −12°, ветер слабый", "On the floe: −12°, light wind") : L("Ночью снег, к утру сугробы", "Snow tonight, drifts by morning");
  return `<i class="cm-snow"></i><i class="cm-peng"></i><b>${t}</b>`;
}
