<!-- SeaMonkey Mail & Newsgroups: folders and the Gazette feed, the message list with stars and read
     marks, quick search, the message pane. Everything moves real letters between real folders. -->
<script lang="ts">
  import type { Suite, SWin, Folder, Msg } from "../sm.svelte";
  import { SM } from "../sm-icons";
  import SmWin from "./SmWin.svelte";
  import SmText from "./SmText.svelte";
  let { suite, w }: { suite: Suite; w: SWin } = $props();
  const T = (ru: string, en: string) => suite.gk.t(ru, en);
  let folder = $state<Folder>("inbox"), sel = $state<string | null>(null), view = $state("all"), q = $state(""), note = $state(""), reading = $state(false);
  const NAME = $derived({ inbox: T("Входящие", "Inbox"), drafts: T("Черновики", "Drafts"), sent: T("Отправленные", "Sent"), junk: T("Спам", "Junk"), trash: T("Корзина", "Trash"), feed: T("Ледовые ведомости", "The Ice Gazette") } as Record<Folder, string>);
  const ICON: Record<Folder, string> = { inbox: "c_mail", drafts: "compose", sent: "send", junk: "junk", trash: "junk", feed: "folder" };
  const list = $derived(suite.mail[folder].filter((m) => (view === "all" || (view === "unread" ? !m.read : m.star)) && (m.subject + " " + m.from + " " + m.addr).toLowerCase().includes(q.trim().toLowerCase())));
  const cur = $derived(list.find((m) => m.id === sel) ?? null);
  const unread = $derived(suite.mail[folder].filter((m) => !m.read).length);
  function pick(m: Msg) { sel = m.id; reading = true; note = ""; if (folder === "drafts") { suite.compose({ to: m.to, subject: m.subject, body: m.body, files: m.files ?? [] }); suite.move("drafts", m.id, "trash"); return; } if (!m.read) { m.read = true; suite.save(); } }
  function go(f: Folder) { folder = f; sel = null; reading = false; note = ""; view = "all"; }
  function get() { const n = suite.getMail(); go("inbox"); note = n ? T("Получено 1 новое письмо", "Received 1 new message") : T("На сервере нет новых писем", "There are no new messages on the server"); }
  function next() { for (const f of ["inbox", "feed", "junk"] as Folder[]) { const m = suite.mail[f].find((x) => !x.read); if (m) { go(f); pick(m); return; } } note = T("Непрочитанных писем нет", "No unread messages"); }
  const quoted = (m: Msg) => `${m.from} ${T("пишет", "wrote")}:\n${m.body.split("\n").map((s) => "> " + s).join("\n")}\n\n`;
  function away(to: Folder) { if (!cur) return; const i = list.indexOf(cur), id = cur.id, after = list[i + 1] ?? list[i - 1]; suite.move(folder, id, to); sel = after?.id ?? null; reading = false; }
  function flags(e: MouseEvent) {
    if (!cur) return; const m = cur;
    suite.gk.openMenu(e, [
      { label: m.read ? T("Непрочитанное", "As Unread") : T("Прочитанное", "As Read"), act: () => { m.read = !m.read; suite.save(); } },
      { label: T("Всю папку как прочитанную", "All Read"), disabled: !unread, act: () => { for (const x of suite.mail[folder]) x.read = true; suite.save(); } },
      { label: T("Пометить звездой", "Star"), checked: !!m.star, act: () => { m.star = !m.star; suite.save(); } },
    ]);
  }
  const TREE = $derived([["you@floe.ice", ["inbox", "drafts", "sent", "junk", "trash"]], [T("Блоги и ленты", "Blogs & News Feeds"), ["feed"]]] as [string, Folder[]][]);
</script>

<SmWin {suite} {w} title="{cur ? cur.subject : NAME[folder]} - SeaMonkey" status={note} cells={[T("Непрочитано: ", "Unread: ") + unread, T("Всего: ", "Total: ") + suite.mail[folder].length]}>
  <div class="row"><div class="tbs sp">
    <button class="tb" onclick={get}>{@html SM.getmsg}<span>{T("Получить", "Get Msgs")}</span></button>
    <button class="tb" onclick={() => suite.compose()}>{@html SM.compose}<span>{T("Написать", "Compose")}</span></button><i class="vs"></i>
    <button class="tb" disabled={!cur} onclick={() => cur && suite.compose({ to: cur.addr, subject: "Re: " + cur.subject.replace(/^Re: /, ""), body: quoted(cur) })}>{@html SM.reply}<span>{T("Ответить", "Reply")}</span></button>
    <button class="tb" disabled={!cur} onclick={() => cur && suite.compose({ subject: "Fwd: " + cur.subject, body: "\n\n" + quoted(cur), files: $state.snapshot(cur.files) ?? [] })}>{@html SM.forward}<span>{T("Переслать", "Forward")}</span></button><i class="vs"></i>
    <button class="tb" onclick={next}>{@html SM.next}<span>{T("Далее", "Next")}</span></button>
    <button class="tb" disabled={!cur || folder === "sent" || folder === "feed"} onclick={() => away(folder === "junk" ? "inbox" : "junk")}>{@html SM.junk}<span>{folder === "junk" ? T("Не спам", "Not Junk") : T("Спам", "Junk")}</span></button>
    <button class="tb" disabled={!cur} onclick={() => away("trash")}>{@html SM.del}<span>{T("Удалить", "Delete")}</span></button>
    <button class="tb" disabled={!cur} onclick={flags}>{@html SM.flag}<span>{T("Пометить", "Mark")}</span></button>
  </div></div>
  <div class="row flt"><label>{T("Вид:", "View:")} <select class="tf" bind:value={view}><option value="all">{T("Все", "All")}</option><option value="unread">{T("Непрочитанные", "Unread")}</option><option value="star">{T("Со звездой", "Starred")}</option></select></label><input class="tf" bind:value={q} placeholder={T("Поиск по теме и адресу", "Search Subject or Address")} aria-label={T("Поиск", "Search")} /></div>
  <div class="pn" class:reading>
    <div class="lst fd" role="tree">{#each TREE as [acc, fs] (acc)}<b>{acc}</b>{#each fs as f (f)}{@const n = suite.mail[f].filter((m) => !m.read).length}<button class="it" class:sel={folder === f} class:un={n} role="treeitem" aria-selected={folder === f} onclick={() => go(f)}>{@html SM[ICON[f]]}<span>{NAME[f]}{n ? ` (${n})` : ""}</span></button>{/each}{/each}</div>
    <div class="rt">
      <div class="lst ms" role="listbox" aria-label={NAME[folder]}>
        <div class="hd"><span>{T("Тема", "Subject")}</span><span>{folder === "sent" || folder === "drafts" ? T("Кому", "To") : T("От", "From")}</span><span>{T("Дата", "Date")}</span></div>
        {#each list as m (m.id)}<div class="ln" class:un={!m.read} class:sel={m.id === sel}><button class="st" class:on={m.star} aria-label={T("Звезда", "Star")} aria-pressed={!!m.star} onclick={() => { m.star = !m.star; suite.save(); }}>★</button><button class="mi" role="option" aria-selected={m.id === sel} onclick={() => pick(m)}><span>{m.subject}</span><span>{folder === "sent" || folder === "drafts" ? m.to : m.from}</span><span>{m.date}</span></button></div>
        {:else}<p>{q || view !== "all" ? T("Ничего не найдено.", "No matching messages.") : T("Папка пуста.", "This folder is empty.")}</p>{/each}
      </div>
      <div class="vw">
        {#if cur}
          <button class="pb bk" onclick={() => (reading = false)}>{T("К списку", "Back to list")}</button>
          <dl><dt>{T("Тема:", "Subject:")}</dt><dd><b>{cur.subject}</b></dd><dt>{T("От:", "From:")}</dt><dd><button class="lnk" onclick={() => suite.compose({ to: cur.addr })}>{cur.from} &lt;{cur.addr}&gt;</button></dd>{#if cur.to}<dt>{T("Кому:", "To:")}</dt><dd>{cur.to}</dd>{/if}<dt>{T("Дата:", "Date:")}</dt><dd>{cur.date}</dd>{#each cur.files ?? [] as f (f.url)}<dt>{T("Вложение:", "Attachment:")}</dt><dd><button class="lnk" onclick={() => suite.visit(f.url)}>{f.title}</button></dd>{/each}</dl>
          <p class="bd"><SmText {suite} text={cur.body} /></p>
        {:else}<p class="nil">{NAME[folder]}</p>{/if}
      </div>
    </div>
  </div>
</SmWin>

<style>
  .flt { align-items: center; gap: 14px; padding: 4px 10px; } .flt input { flex: 1; } .flt label { display: flex; align-items: center; gap: 6px; }
  .pn { flex: 1; min-height: 0; display: flex; gap: 4px; background: var(--sm-st); } .fd { width: 178px; flex: none; padding: 4px 0; border-width: 0 1px 0 0; } .fd b { display: block; padding: 3px 8px; } .fd .it { padding-left: 20px; } .un { font-weight: 700; }
  .rt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; } .ms { flex: 0 0 38%; border-width: 0 0 1px 1px; } .hd, .mi { display: grid; grid-template-columns: 1fr 28% 84px; gap: 8px; } .hd { position: sticky; top: 0; padding: 4px 8px 4px 30px; background: #fff; border-bottom: 1px solid #d8d8d8; } .ln { display: flex; } .ln.sel { background: var(--sm-sel); } .ln:hover:not(.sel) { background: #eaf4fd; } .st { flex: none; width: 24px; padding: 0; border: 0; background: none; color: #c9c9c9; } .st.on { color: #e0a100; } .mi { flex: 1; min-width: 0; min-height: 21px; align-items: center; padding: 1px 8px 1px 4px; border: 0; background: none; text-align: left; font-weight: inherit; } .mi span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ms p, .nil { margin: 12px; color: #6a6a6a; }
  .vw { flex: 1; min-height: 0; overflow: auto; background: #fff; border-top: 1px solid #a0a0a0; } dl { margin: 0; padding: 6px 10px; display: grid; grid-template-columns: auto 1fr; gap: 3px 10px; background: #f0f0f0; border-bottom: 1px solid #a0a0a0; } dt { font-weight: 700; text-align: right; } dd { margin: 0; min-width: 0; overflow-wrap: anywhere; } .bd { margin: 12px; white-space: pre-wrap; font: 15px/1.45 "Times New Roman", "Liberation Serif", serif; user-select: text; -webkit-user-select: text; overflow-wrap: anywhere; } .bk { display: none; }
  :global(.sm.compact) .pn { flex-direction: column; } :global(.sm.compact) .fd { width: auto; display: flex; overflow-x: auto; padding: 0; } :global(.sm.compact) .fd b { display: none; } :global(.sm.compact) .fd .it { width: auto; flex: none; padding: 0 12px; } :global(.sm.compact) .ms { flex: 1; } :global(.sm.compact) .vw { display: none; } :global(.sm.compact) .reading .ms, :global(.sm.compact) .reading .fd { display: none; } :global(.sm.compact) .reading .vw { display: block; } :global(.sm.compact) .bk { display: block; margin: 6px; } :global(.sm.compact) .mi { min-height: 44px; } :global(.sm.compact) .st { width: 42px; font-size: 18px; } :global(.sm.compact) .hd { padding-left: 46px; } :global(.sm.compact) .lnk { min-height: 32px; }
</style>
