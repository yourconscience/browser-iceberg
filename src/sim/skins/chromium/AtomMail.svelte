<!-- Atom's quick mail panel: a small inbox with letters from the .ice web. Read, unread, delete, reply. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "./kit.svelte";
  let { cr, onclose }: { cr: Cr; onclose: () => void } = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  interface L { id: string; from: [string, string]; c: string; s: [string, string]; text: [string, string]; go?: [string, string, string]; at: string }
  const LETTERS: L[] = [
    { id: "a", from: ["Команда Atom", "The Atom team"], c: "#0077ff", at: "13.09", s: ["Atom прощается", "Atom says goodbye"], text: ["Здравствуйте! С 13 сентября 2024 года Atom нельзя скачать, и обновлений больше не будет. Установленный браузер продолжает открываться, но без обновлений он со временем становится небезопасным. Спасибо, что были с нами.", "Hello! As of 13 September 2024 Atom can no longer be downloaded and there will be no more updates. Your installed copy still opens, but without updates it becomes less safe with time. Thank you for being with us."], go: ["wiki.ice/atom", "История Atom", "The story of Atom"] },
    { id: "b", from: ["Ледовые ведомости", "The Ice Gazette"], c: "#8a3b12", at: "09:12", s: ["Свежий номер уже на льдине", "The new issue is on the floe"], text: ["В номере: хроника браузеров, кто вышел, кто ушёл и кто переехал на другой движок.", "Inside: the browser chronicle, who arrived, who left and who moved to another engine."], go: ["news.ice/", "Читать номер", "Read the issue"] },
    { id: "c", from: ["Пингвин", "Penguin"], c: "#1b1b8f", at: "08:40", s: ["Гостевая книга скучает", "The guestbook is lonely"], text: ["Привет! Давно не заходил. Я поставил новый счётчик и поправил таблицу. Распишись, пожалуйста!", "Hi! Long time no see. I have put in a new counter and fixed the table. Please sign the guestbook!"], go: ["penguin.ice/", "Зайти к Пингвину", "Visit Penguin"] },
    { id: "d", from: ["Морж", "Walrus"], c: "#5b7083", at: "07:55", s: ["Сверим тесты?", "Compare test results?"], text: ["Прогнал тест рендеринга в семи браузерах. Прогони у себя и напиши, что получилось.", "I ran the rendering test in seven browsers. Run it yourself and tell me what you got."], go: ["test.ice/", "Открыть тест", "Open the test"] },
  ];
  // Read letters are kept by id, deleted ones with a minus.
  const marks = $derived<string[]>(cr.set.x.mailRead ?? []);
  const read = (id: string) => marks.includes(id);
  const list = $derived(LETTERS.filter((l) => !marks.includes("-" + l.id)));
  let open = $state<string | null>(null);
  let answer = $state("");
  // svelte-ignore state_referenced_locally
  let sent = $state<Record<string, string>>(cr.sim.getState("atom.sent", {}));
  const cur = $derived(list.find((l) => l.id === open));
  function show(l: L) { open = l.id; answer = ""; if (!read(l.id)) cr.saveX("mailRead", [...marks, l.id]); }
  function reply(e: Event) { e.preventDefault(); if (!answer.trim() || !cur) return; sent[cur.id] = answer.trim(); sim.setState("atom.sent", $state.snapshot(sent)); answer = ""; cr.flash(t("Письмо отправлено", "Letter sent")); }
</script>

<aside class="ml" aria-label={t("Почта", "Mail")}>
  <header>{#if cur}<button onclick={() => (open = null)} aria-label={t("К списку писем", "Back to the inbox")}><Icon name="arrow-left" size="18px" /></button>{:else}<i>@</i>{/if}<b>{cur ? cr.tt(cur.from) : t("Почта", "Mail")}</b>
    {#if cur}<button onclick={() => { cr.saveX("mailRead", [...marks, "-" + cur!.id]); open = null; }} aria-label={t("Удалить письмо", "Delete letter")} title={t("Удалить", "Delete")}><Icon name="trash" size="18px" /></button>{/if}<button onclick={onclose} aria-label={t("Закрыть почту", "Close mail")}><Icon name="x" size="18px" /></button></header>
  {#if cur}
    <div class="lt"><h3>{cr.tt(cur.s)}</h3><small>{cur.at}</small><p>{cr.tt(cur.text)}</p>{#if cur.go}<button class="go" onclick={() => sim.go(cur!.go![0])}>{cr.ru ? cur.go[1] : cur.go[2]}</button>{/if}
      {#if sent[cur.id]}<blockquote><small>{t("Ваш ответ", "Your reply")}</small>{sent[cur.id]}</blockquote>{/if}</div>
    <form onsubmit={reply}><textarea bind:value={answer} rows="2" placeholder={t("Ответить", "Reply")} aria-label={t("Ответить", "Reply")}></textarea><button class="go" disabled={!answer.trim()}>{t("Отправить", "Send")}</button></form>
  {:else}
    <ul>{#each list as l (l.id)}<li><button class:un={!read(l.id)} onclick={() => show(l)}><i style:background={l.c}>{cr.tt(l.from).slice(0, 1)}</i><span><b>{cr.tt(l.from)}</b><em>{cr.tt(l.s)}</em></span><small>{l.at}</small></button></li>{:else}<li class="em"><Icon name="envelope" size="44px" /><p>{t("Во входящих пусто", "Your inbox is empty")}</p><button class="go" onclick={() => cr.saveX("mailRead", marks.filter((m) => !m.startsWith("-")))}>{t("Вернуть удалённые", "Restore deleted")}</button></li>{/each}</ul>
  {/if}
</aside>

<style>
  .ml { width: var(--side-w, 320px); flex: none; min-height: 0; display: flex; flex-direction: column; background: var(--ip-card); color: var(--ip-ink); border-left: 1px solid var(--cr-sep-soft); font: 14px/1.4 var(--cr-font); }
  header { display: flex; align-items: center; gap: 8px; height: 50px; padding: 0 8px 0 14px; border-bottom: 1px solid var(--ip-line); flex: none; } header b { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } header i { width: 26px; height: 26px; border-radius: 8px; display: grid; place-items: center; background: #005ff9; color: #fff; font: 700 15px/1 var(--cr-font); } header button { width: 34px; height: 34px; padding: 0; border: 0; border-radius: 9px; display: grid; place-items: center; background: transparent; color: var(--ip-muted); cursor: default; } header button:hover { background: var(--cr-hover); }
  ul { list-style: none; margin: 0; padding: 6px; overflow: auto; } li > button:not(.go) { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 60px; padding: 6px 10px; border: 0; border-radius: 12px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; } li > button:not(.go):hover { background: var(--cr-hover); } li i { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; color: #fff; font: 700 16px/1 var(--cr-font); flex: none; } li span { flex: 1; min-width: 0; display: grid; } li b { font-weight: 500; } li em { font-style: normal; color: var(--ip-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } small { color: var(--ip-muted); font-size: 12px; } .un b, .un em { font-weight: 700; color: var(--ip-ink); } .un small { color: var(--ip-accent); font-weight: 700; }
  .em { display: grid; justify-items: center; gap: 8px; padding: 50px 10px; color: var(--ip-muted); } .em p { margin: 0; } .lt { flex: 1; min-height: 0; overflow: auto; padding: 18px; user-select: text; } h3 { margin: 0; font: 600 19px/1.25 var(--cr-font); } .lt p { margin: 14px 0 18px; } blockquote { display: grid; margin: 20px 0 0; padding: 8px 12px; border-left: 3px solid var(--ip-accent); background: var(--ip-field); border-radius: 0 8px 8px 0; }
  .go { min-height: 36px; padding: 0 18px; border: 0; border-radius: 10px; background: var(--ip-accent); color: var(--ip-on-accent, #fff); font: 500 14px/1 var(--cr-font); cursor: default; } .go:disabled { opacity: .45; } form { display: grid; gap: 8px; padding: 12px; border-top: 1px solid var(--ip-line); flex: none; } textarea { padding: 9px 12px; border: 1px solid var(--ip-line); border-radius: 10px; outline: 0; resize: none; background: var(--ip-bg); color: inherit; font: inherit; } textarea:focus { border-color: var(--ip-accent); }
  @media (pointer: coarse) { header button { width: 42px; height: 42px; } .go { min-height: 42px; } }
</style>
