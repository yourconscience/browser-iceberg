// Who sits how deep. The top is what nearly everyone uses; lower down come the less known, then the
// old. Order inside a tier is the order on the ice, the best known first.
import { byId, type Browser, type Form } from "$lib/catalog";

export interface Tier { depth: number; ids: string[]; ru: { n: string; d: string }; en: { n: string; d: string } }

const DESKTOP: Tier[] = [
  { depth: 0, ids: ["chrome", "safari", "firefox", "edge", "opera", "ie"],
    ru: { n: "Над водой", d: "Хотя бы одним из них пользовался почти каждый." }, en: { n: "Above the water", d: "Nearly everyone has used at least one of these." } },
  { depth: -10, ids: ["yandex", "brave", "netscape", "arc", "tor", "duckduckgo", "vivaldi", "operagx"],
    ru: { n: "Поверхность", d: "Знакомые имена: о них слышали все, многие пробовали." },
    en: { n: "The surface", d: "Familiar names: everyone has heard of them, many have tried them." } },
  { depth: -60, ids: ["comet", "atlas", "ladybird", "operaneon", "aside", "orion", "radian", "strawberry", "amigo", "atom", "qqbrowser", "se360", "coccoc", "whale"],
    ru: { n: "Под водой", d: "Для тех, кто выбирает браузер сам, и для тех, кому его подсунули. Здесь же ИИ-браузеры и местные гиганты." },
    en: { n: "Below the waterline", d: "For people who pick their own browser, and for people who got one by accident. AI browsers and local giants live here too." } },
  { depth: -100, ids: ["zen", "dia", "ardia", "yab", "dew", "ora", "nook", "crest", "zephium", "cra"],
    ru: { n: "Наследники Arc", d: "Последний день Arc: 22 декабря 2026 года. Код закрыт, форкнуть нечего, поэтому его собирают заново." },
    en: { n: "Arc's heirs", d: "Arc's last day is 22 December 2026. Its code is closed and cannot be forked, so people are building it again." } },
  { depth: -200, ids: ["presto", "palemoon", "seamonkey", "flock", "camino", "librewolf", "waterfox", "helium", "egolite", "browseros", "ungoogled", "thorium", "floorp", "sigmaos", "mullvad", "konqueror", "qutebrowser", "epiphany", "supermium", "basilisk", "beaker", "mighty", "servo", "netsurf", "icab", "flow"],
    ru: { n: "Глубина", d: "Форки, альтернативы, свои движки и любимцы гиков." },
    en: { n: "The deep", d: "Forks, alternatives, home-grown engines and geek favourites." } },
  { depth: -1000, ids: ["mosaic", "lynx", "links"],
    ru: { n: "Бездна", d: "Девяностые: первый веб с картинками и браузеры, которым хватает терминала." },
    en: { n: "The abyss", d: "The nineties: the first web with pictures, and browsers that are happy in a terminal." } },
  { depth: -3800, ids: ["www", "linemode"],
    ru: { n: "Дно", d: "С этого всё началось: 1990 и 1991 годы. Глубина как у «Титаника»." },
    en: { n: "The seabed", d: "Where it all began: 1990 and 1991. As deep as the Titanic lies." } },
];

const MOBILE: Tier[] = [
  { depth: 0, ids: ["safari-ios", "chrome-android", "samsung", "chrome-ios", "opera-android"],
    ru: { n: "Над водой", d: "Скорее всего, один из них уже в вашем телефоне." }, en: { n: "Above the water", d: "One of these is probably on your phone already." } },
  { depth: -10, ids: ["operamini", "ucbrowser", "yandex-mobile", "brave-mobile", "firefox-android", "duckduckgo-mobile", "edge-mobile"],
    ru: { n: "Поверхность", d: "Знакомые имена, которые ставят сами." }, en: { n: "The surface", d: "Familiar names that people install themselves." } },
  { depth: -60, ids: ["arc-search", "focus", "dolphin", "puffin", "skyfire", "kiwi", "kaios", "coast", "cromite", "lens"],
    ru: { n: "Под водой", d: "Жесты, облака, расширения и одна большая кнопка «Стереть»: браузеры со своей идеей." },
    en: { n: "Below the waterline", d: "Gestures, clouds, extensions and one big Erase button: browsers with an idea of their own." } },
  { depth: -200, ids: ["safari-2007", "android-browser", "iemobile"],
    ru: { n: "Глубина", d: "Начало смартфонов: первый iPhone, первый Android и Windows Phone." },
    en: { n: "The deep", d: "The dawn of smartphones: the first iPhone, the first Android and Windows Phone." } },
  { depth: -1000, ids: ["blackberry", "s60browser", "opera-mobile", "pocketie"],
    ru: { n: "Бездна", d: "Кнопки, стилусы и трекболы: так ходили в сеть до сенсорных телефонов." },
    en: { n: "The abyss", d: "Keys, styluses and trackballs: how people got online before touch phones." } },
  { depth: -3800, ids: ["netfront", "upbrowser"],
    ru: { n: "Дно", d: "1996 год: первые страницы на телефонах, по несколько строк на экран." },
    en: { n: "The seabed", d: "1996: the first pages on phones, a few lines to a screen." } },
];

export const tiersOf = (form: Form) => (form === "mobile" ? MOBILE : DESKTOP);
/** Every browser of one iceberg, from the top to the seabed. */
export const orderOf = (form: Form): Browser[] => tiersOf(form).flatMap((t) => t.ids.map((id) => byId[id]));
export const tierOf = (b: Browser): Tier => tiersOf(b.form).find((t) => t.ids.includes(b.id))!;
