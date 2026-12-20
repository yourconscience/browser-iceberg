// Cốc Cốc's built-in dictionary and tone marks: a small local word list (English with
// pronunciation, Vietnamese, Russian) and phrases typed without diacritics.
export interface Word { en: string; ipa: string; vi: string; ru: string }
const RAW = `browser|ˈbraʊzə|trình duyệt|браузер
engine|ˈendʒɪn|động cơ|движок
page|peɪdʒ|trang|страница
network|ˈnetwɜːk|mạng|сеть
history|ˈhɪstri|lịch sử|история
tree|triː|cây|дерево, древо
family|ˈfæməli|gia đình|семья
company|ˈkʌmpəni|công ty|компания
version|ˈvɜːʃn|phiên bản|версия
code|kəʊd|mã|код
window|ˈwɪndəʊ|cửa sổ|окно
home|həʊm|nhà|дом
news|njuːz|tin tức|новости
test|test|kiểm tra|тест, проверка
first|fɜːst|đầu tiên|первый
world|wɜːld|thế giới|мир
web|web|mạng|веб, паутина
search|sɜːtʃ|tìm kiếm|поиск
year|jɪə|năm|год
open|ˈəʊpən|mở|открытый, открывать
source|sɔːs|nguồn|источник
free|friː|miễn phí, tự do|бесплатный, свободный
fork|fɔːk|rẽ nhánh|форк, ответвление
user|ˈjuːzə|người dùng|пользователь
image|ˈɪmɪdʒ|hình ảnh|изображение
picture|ˈpɪktʃə|bức tranh|картинка
text|tekst|văn bản|текст
table|ˈteɪbl|bảng|таблица
link|lɪŋk|liên kết|ссылка
colour|ˈkʌlə|màu sắc|цвет
font|fɒnt|phông chữ|шрифт
ice|aɪs|băng|лёд
floe|fləʊ|tảng băng trôi|льдина
penguin|ˈpeŋɡwɪn|chim cánh cụt|пингвин
mail|meɪl|thư|почта
tab|tæb|thẻ|вкладка
speed|spiːd|tốc độ|скорость
security|sɪˈkjʊərəti|bảo mật|безопасность
privacy|ˈprɪvəsi|quyền riêng tư|приватность
computer|kəmˈpjuːtə|máy tính|компьютер
number|ˈnʌmbə|số|число, номер
support|səˈpɔːt|hỗ trợ|поддержка
release|rɪˈliːs|phát hành|выпуск
project|ˈprɒdʒekt|dự án|проект
developer|dɪˈveləpə|nhà phát triển|разработчик
fast|fɑːst|nhanh|быстрый
small|smɔːl|nhỏ|маленький
internet|ˈɪntənet|mạng internet|интернет
encyclopedia|ɪnˌsaɪkləˈpiːdiə|bách khoa toàn thư|энциклопедия
gazette|ɡəˈzet|công báo|ведомости
rendering|ˈrendərɪŋ|kết xuất|отрисовка
name|neɪm|tên|имя
language|ˈlæŋɡwɪdʒ|ngôn ngữ|язык
market|ˈmɑːkɪt|thị trường|рынок
phone|fəʊn|điện thoại|телефон
message|ˈmesɪdʒ|tin nhắn|сообщение
start|stɑːt|bắt đầu|начало
star|stɑː|ngôi sao|звезда
friend|frend|bạn bè|друг
old|əʊld|cũ|старый
new|njuː|mới|новый`;
export const WORDS: Word[] = RAW.split("\n").map((l) => { const [en, ipa, vi, ru] = l.split("|"); return { en, ipa, vi, ru }; });

export function lookup(raw: string): Word | null {
  const s = raw.trim().toLowerCase().replace(/[^\p{L}-]/gu, "");
  if (!s) return null;
  if (/[а-яё]/.test(s)) {
    const k = s.replace(/ё/g, "е");
    return WORDS.find((w) => w.ru.replace(/ё/g, "е").split(", ").some((r) => r === k || (r.length > 4 && k.length > 4 && k.startsWith(r.slice(0, Math.max(4, r.length - 2)))))) ?? null;
  }
  const forms = [s, s.replace(/s$/, ""), s.replace(/es$/, ""), s.replace(/ies$/, "y"), s.replace(/(ed|ing)$/, ""), s.replace(/d$/, "")];
  return WORDS.find((w) => forms.includes(w.en) || (s === "color" && w.en === "colour")) ?? null;
}

/** Typed without tone marks, the same phrase with them, and where it leads on the .ice web. */
export const TONES: { plain: string; toned: string; ru: string; en: string; go: string }[] = [
  { plain: "trinh duyet", toned: "trình duyệt", ru: "браузер", en: "browser", go: "wiki.ice/" },
  { plain: "tin tuc", toned: "tin tức", ru: "новости", en: "news", go: "news.ice/" },
  { plain: "lich su", toned: "lịch sử", ru: "история", en: "history", go: "news.ice/" },
  { plain: "chim canh cut", toned: "chim cánh cụt", ru: "пингвин", en: "penguin", go: "penguin.ice/" },
  { plain: "bach khoa", toned: "bách khoa", ru: "энциклопедия", en: "encyclopedia", go: "wiki.ice/" },
  { plain: "tim kiem", toned: "tìm kiếm", ru: "поиск", en: "search", go: "search.ice/" },
  { plain: "trang chu", toned: "trang chủ", ru: "главная страница", en: "home page", go: "home.ice/" },
  { plain: "kiem tra", toned: "kiểm tra", ru: "проверка", en: "test", go: "test.ice/" },
  { plain: "cay gia pha", toned: "cây gia phả", ru: "родословное древо", en: "family tree", go: "wiki.ice/tree" },
  { plain: "viet nam", toned: "Việt Nam", ru: "Вьетнам", en: "Vietnam", go: "wiki.ice/coccoc" },
  { plain: "coc coc", toned: "Cốc Cốc", ru: "тук-тук", en: "knock knock", go: "wiki.ice/coccoc" },
];
export const tonesFor = (q: string) => { const s = q.trim().toLowerCase(); return s.length < 3 ? [] : TONES.filter((x) => x.plain.startsWith(s)).slice(0, 3); };
