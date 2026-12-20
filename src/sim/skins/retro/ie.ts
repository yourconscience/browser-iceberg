// Settings of the Internet Explorer 6 skin, kept between visits, and the tips of the day.
import type { Enc } from "./pageutil";

export interface IeOpt {
  home: string; std: boolean; addr: boolean; links: boolean; status: boolean; locked: boolean;
  labels: "right" | "all" | "none"; big: boolean; goBtn: boolean; friendly: boolean; smooth: boolean; complete: boolean; pics: boolean;
  underline: "always" | "hover" | "never"; font: string; ownColors: boolean; cText: string; cBg: string; cLink: string; page: "" | "ru" | "en";
  level: number; privacy: number; days: number; dial: "never" | "always"; defCheck: boolean; enc: Enc;
}
export const IE_DEF: IeOpt = {
  home: "home.ice/", std: true, addr: true, links: false, status: true, locked: true, labels: "right", big: true, goBtn: true, friendly: false, smooth: false, complete: true, pics: true,
  underline: "always", font: "", ownColors: false, cText: "#000000", cBg: "#ffffff", cLink: "#0000ff", page: "", level: 1, privacy: 2, days: 20, dial: "always", defCheck: true, enc: "auto",
};
export const TIPS: [string, string][] = [
  ["Нажмите Ctrl+D, чтобы добавить текущую страницу в «Избранное».", "Press Ctrl+D to add the current page to your Favorites."],
  ["Нажмите F11, чтобы развернуть страницу на весь экран, и ещё раз, чтобы вернуться.", "Press F11 to see the page in full screen, and press it again to come back."],
  ["Клавиша Backspace возвращает к предыдущей странице.", "The Backspace key takes you back to the previous page."],
  ["В адресной строке можно набрать слова вместо адреса: поиск откроется сам.", "You can type words instead of an address in the Address bar: the search opens by itself."],
  ["Команда «Вид», «В виде HTML» открывает исходный текст страницы в Блокноте.", "View, Source opens the text of the page in Notepad."],
];
