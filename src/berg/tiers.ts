// Who sits how deep. The top is what nearly everyone uses; lower down come the less known, then the
// old. Order inside a tier is the order on the ice, the best known first.
import { byId, type Browser, type Form } from "$lib/catalog";

export interface Tier { depth: number; ids: string[]; ru: { n: string; d: string }; en: { n: string; d: string } }

const DESKTOP: Tier[] = [
  { depth: 0, ids: ["chrome", "safari", "firefox", "edge", "opera", "ie"],
    ru: { n: "Над водой", d: "Одним из них пользовался почти каждый." }, en: { n: "Above the water", d: "Nearly everyone has used one of these." } },
  { depth: -10, ids: ["yandex", "brave", "netscape", "arc", "tor", "duckduckgo", "vivaldi", "operagx"],
    ru: { n: "Поверхность", d: "О них слышали почти все." },
    en: { n: "The surface", d: "Names most people have heard." } },
  { depth: -60, ids: ["comet", "atlas", "ladybird", "operaneon", "aside", "orion", "strawberry", "amigo", "atom", "qqbrowser", "se360", "coccoc", "whale"],
    ru: { n: "Под водой", d: "ИИ-браузеры, местные гиганты и те, что ставились сами." },
    en: { n: "Below the waterline", d: "AI browsers, local giants, and a few that installed themselves." } },
  { depth: -100, ids: ["zen", "dia", "ardia", "yab", "dew", "bark", "ora", "nook", "crest", "cra"],
    ru: { n: "Наследники Arc", d: "Arc закрылся 22 декабря 2026 года. Его код закрыт, поэтому его собирают заново." },
    en: { n: "Arc's heirs", d: "Arc shut down on 22 December 2026. Its code is closed, so people are building it again." } },
  { depth: -200, ids: ["presto", "palemoon", "seamonkey", "flock", "camino", "librewolf", "waterfox", "helium", "egolite", "browseros", "ungoogled", "thorium", "floorp", "sigmaos", "mullvad", "konqueror", "qutebrowser", "epiphany", "supermium", "basilisk", "beaker", "mighty", "servo", "netsurf", "icab", "flow"],
    ru: { n: "Глубина", d: "Форки, свои движки и любимцы гиков." },
    en: { n: "The deep", d: "Forks, home-grown engines and geek favourites." } },
  { depth: -1000, ids: ["mosaic", "lynx", "links"],
    ru: { n: "Бездна", d: "Девяностые: первые картинки в вебе и браузеры для терминала." },
    en: { n: "The abyss", d: "The nineties: the first pictures on the web, and browsers for the terminal." } },
  { depth: -3800, ids: ["www", "linemode", "erwise"],
    ru: { n: "Дно", d: "1990-1992, начало веба. На такой глубине лежит «Титаник»." },
    en: { n: "The seabed", d: "1990 to 1992, the start of the web. The Titanic lies at this depth." } },
];

const MOBILE: Tier[] = [
  { depth: 0, ids: ["safari-ios", "chrome-android", "samsung", "chrome-ios", "opera-android"],
    ru: { n: "Над водой", d: "Один из них наверняка есть в вашем телефоне." }, en: { n: "Above the water", d: "One of these is probably on your phone." } },
  { depth: -10, ids: ["operamini", "ucbrowser", "yandex-mobile", "brave-mobile", "firefox-android", "duckduckgo-mobile", "edge-mobile"],
    ru: { n: "Поверхность", d: "Их ставят сами." }, en: { n: "The surface", d: "The ones people install themselves." } },
  { depth: -60, ids: ["arc-search", "focus", "dolphin", "puffin", "skyfire", "kiwi", "kaios", "coast", "cromite", "lens"],
    ru: { n: "Под водой", d: "Жесты, облака, расширения и одна большая кнопка «Стереть»." },
    en: { n: "Below the waterline", d: "Gestures, clouds, extensions and one big Erase button." } },
  { depth: -200, ids: ["safari-2007", "android-browser", "iemobile"],
    ru: { n: "Глубина", d: "Первый iPhone, первый Android и Windows Phone." },
    en: { n: "The deep", d: "The first iPhone, the first Android and Windows Phone." } },
  { depth: -1000, ids: ["blackberry", "s60browser", "opera-mobile", "pocketie"],
    ru: { n: "Бездна", d: "Кнопки, стилусы и трекболы." },
    en: { n: "The abyss", d: "Keys, styluses and trackballs." } },
  { depth: -3800, ids: ["netfront", "upbrowser"],
    ru: { n: "Дно", d: "1996 год: первые страницы на телефонах, по несколько строк на экран." },
    en: { n: "The seabed", d: "1996: the first pages on phones, a few lines to a screen." } },
];

export const tiersOf = (form: Form) => (form === "mobile" ? MOBILE : DESKTOP);
/** Every browser of one iceberg, from the top to the seabed. */
export const orderOf = (form: Form): Browser[] => tiersOf(form).flatMap((t) => t.ids.map((id) => byId[id]));
export const tierOf = (b: Browser): Tier => tiersOf(b.form).find((t) => t.ids.includes(b.id))!;
