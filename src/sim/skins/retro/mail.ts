// Letters from the .ice world, for the mail windows of the retro desktops and browsers
// (Netscape Mail, CDE Mailer). Fictional people of the fictional network; no browser facts.
export interface Letter { id: string; from: string; addr: string; subject: string; date: string; body: string; read?: boolean }

const dt = (year: number, m: number, d: number, lang: string) =>
  lang === "ru" ? `${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}.${year}` : new Date(year, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function letters(lang: string, year: number): Letter[] {
  const ru = lang === "ru";
  return [
    {
      id: "penguin", from: ru ? "Пингвин" : "Penguin", addr: "penguin@penguin.ice", date: dt(year, 2, 14, lang),
      subject: ru ? "Моя страничка готова!!!" : "My home page is up!!!",
      body: ru
        ? "Привет!\n\nЯ наконец сделал свою домашнюю страничку. Там есть гостевая книга и счётчик посетителей, а картинки я рисовал сам.\n\nЗапишись в гостевую, пожалуйста: http://penguin.ice/\n\nТолько не снимай трубку, пока она грузится.\n\n-- \nПингвин, льдина без номера"
        : "Hi!\n\nI finally made my home page. It has a guestbook and a visitor counter, and I drew the pictures myself.\n\nPlease sign the guestbook: http://penguin.ice/\n\nJust don't pick up the phone while it loads.\n\n-- \nPenguin, floe with no number",
    },
    {
      id: "walrus", from: ru ? "Морж" : "Walrus", addr: "walrus@floe7.ice", date: dt(year, 2, 28, lang),
      subject: ru ? "Re: какой браузер?" : "Re: which browser?",
      body: ru
        ? "> Чем ты смотришь веб?\n\nКузен Тюлень до сих пор читает всё в текстовом режиме и говорит, что картинки это баловство. А я весь день держу открытыми Ледовые ведомости: http://news.ice/\n\nТам ещё есть целое древо браузеров, кто от кого произошёл: http://wiki.ice/tree\n\n-- \nМорж, льдина номер 7"
        : "> What do you browse the web with?\n\nMy cousin Seal still reads everything in text mode and says pictures are a fad. I keep the Ice Gazette open all day: http://news.ice/\n\nThere is also a whole family tree of browsers, who descends from whom: http://wiki.ice/tree\n\n-- \nWalrus, floe no. 7",
    },
  ];
}

/** The letter that arrives when you check for new mail. */
export function newLetter(lang: string, year: number): Letter {
  const ru = lang === "ru";
  return {
    id: "gazette", from: ru ? "Ледовые ведомости" : "The Ice Gazette", addr: "editor@news.ice", date: dt(year, 3, 3, lang),
    subject: ru ? "Свежий номер и тест для вашего браузера" : "A fresh issue, and a test for your browser",
    body: ru
      ? "Уважаемый читатель!\n\nВышел свежий номер: http://news.ice/\n\nА на странице http://test.ice/ можно проверить, что умеет ваш браузер: картинки, таблицы, формы и мигающий текст.\n\nРедакция"
      : "Dear reader,\n\nA fresh issue is out: http://news.ice/\n\nAnd at http://test.ice/ you can see what your browser can do: images, tables, forms and blinking text.\n\nThe Editors",
  };
}

/** Split a letter body into text and links to .ice pages. */
export function parts(body: string): { t: string; url?: string }[] {
  const out: { t: string; url?: string }[] = [];
  const re = /http:\/\/([a-z0-9-]+\.ice[^\s)]*)/g;
  let last = 0;
  for (const m of body.matchAll(re)) {
    if (m.index! > last) out.push({ t: body.slice(last, m.index) });
    out.push({ t: m[0], url: m[1] });
    last = m.index! + m[0].length;
  }
  if (last < body.length) out.push({ t: body.slice(last) });
  return out;
}
