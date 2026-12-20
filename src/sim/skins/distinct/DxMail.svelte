<!-- The mail client: folders, list, reading pane, compose. Lays itself out by its own width. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { fmtTime, pageName } from "./kit";
  import { tx, type Mail, type Folder, type Msg } from "./office.svelte";

  interface Props { sim: Sim; mail: Mail; title: string; folder?: Folder; onclose?: () => void; class?: string }
  let { sim, mail, title, folder = $bindable("inbox"), onclose, class: cls = "" }: Props = $props();
  let w = $state(0);
  let open = $state<number | null>(null);
  let draft = $state<{ id: number | null; who: string; subj: string; body: string } | null>(null);
  let q = $state("");
  const wide = $derived(w > 640);
  const list = $derived(mail.list(folder).filter((m) => !q || (tx(sim, m.subj) + tx(sim, m.body) + mail.person(m.who).name).toLowerCase().includes(q.toLowerCase())));
  const cur = $derived(mail.box.v.find((m) => m.id === open) ?? null);
  const F = $derived<[Folder, string, string][]>([
    ["inbox", "tray", sim.t("Входящие", "Inbox")], ["starred", "star", sim.t("Помеченные", "Flagged")], ["drafts", "pencil-simple", sim.t("Черновики", "Drafts")],
    ["sent", "arrow-bend-up-right", sim.t("Отправленные", "Sent")], ["trash", "trash", sim.t("Корзина", "Trash")],
  ]);
  const when = (t: number) => (new Date(t).toDateString() === new Date().toDateString() ? fmtTime(t, sim.lang) : new Date(t).toLocaleDateString(sim.lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "short" }));
  function show(m: Msg) {
    if (m.folder === "drafts") { draft = { id: m.id, who: m.who, subj: tx(sim, m.subj), body: tx(sim, m.body) }; return; }
    open = m.id;
    if (!m.read) mail.patch(m.id, { read: true });
  }
  function compose(who = "walrus", subj = "", body = "") { draft = { id: null, who, subj, body }; }
  function done(send: boolean) {
    const d = draft!;
    if (d.id !== null) mail.box.v = mail.box.v.filter((m) => m.id !== d.id);
    if (send) { mail.send(d.who, d.subj.trim(), d.body); folder = "sent"; } else { mail.draft(d.who, d.subj, d.body); folder = "drafts"; }
    draft = null; open = null;
  }
</script>

<section class="ml {cls}" class:wide class:full={w > 900} bind:clientWidth={w} aria-label={title}>
  <header>
    <b>{title}</b>
    <button class="pri" onclick={() => compose()}><Icon name="pencil-simple" />{sim.t("Написать", "Compose")}</button>
    <button class="ib" class:spin={mail.checking} aria-label={sim.t("Проверить почту", "Check mail")} title={sim.t("Проверить почту", "Check mail")} onclick={() => mail.check()}><Icon name="arrows-clockwise" /></button>
    {#if onclose}<button class="ib" aria-label={sim.t("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}
  </header>
  <nav aria-label={sim.t("Папки", "Folders")}>
    {#each F as [k, ic, lab] (k)}
      {@const n = k === "inbox" ? mail.unread : k === "drafts" ? mail.list("drafts").length : 0}
      <button class:on={folder === k} title={lab} aria-label={lab} onclick={() => { folder = k; open = null; }}><Icon name={ic} /><span>{lab}</span>{#if n}<em>{n}</em>{/if}</button>
    {/each}
  </nav>
  <div class="cols">
    {#if wide || !cur}
      <div class="list">
        <label class="q"><Icon name="magnifying-glass" /><input bind:value={q} placeholder={sim.t("Поиск писем", "Search messages")} aria-label={sim.t("Поиск писем", "Search messages")} /></label>
        {#if mail.note}<p class="note">{mail.note}</p>{/if}
        {#each list as m (m.id)}
          {@const p = mail.person(m.who)}
          <button class="m" class:un={!m.read} class:on={m.id === open} onclick={() => show(m)}>
            <i style:background={p.color}>{p.name[0]}</i>
            <span class="mt"><span class="l1"><b>{m.folder === "sent" || m.folder === "drafts" ? sim.t("Кому: ", "To: ") + p.name : p.name}</b><time>{when(m.at)}</time></span><span class="sj">{tx(sim, m.subj)}</span><small>{tx(sim, m.body)}</small></span>
            {#if m.star}<span class="st"><Icon name="star" /></span>{/if}
          </button>
        {:else}<p class="empty">{q ? sim.t("Ничего не найдено.", "Nothing found.") : folder === "trash" ? sim.t("Корзина пуста.", "The trash is empty.") : sim.t("В этой папке нет писем.", "No messages in this folder.")}</p>{/each}
      </div>
    {/if}
    {#if wide || cur}
      <div class="read">
        {#if cur}
          {@const p = mail.person(cur.who)}
          <div class="act">
            {#if !wide}<button class="ib" aria-label={sim.t("К списку", "Back to list")} onclick={() => (open = null)}><Icon name="arrow-left" /></button>{/if}
            <button onclick={() => compose(cur.who, /^Re: /.test(tx(sim, cur.subj)) ? tx(sim, cur.subj) : "Re: " + tx(sim, cur.subj))}><Icon name="arrow-bend-up-left" />{sim.t("Ответить", "Reply")}</button>
            <button class="ib" class:onn={cur.star} aria-pressed={cur.star} aria-label={sim.t("Пометить", "Flag")} onclick={() => mail.patch(cur.id, { star: !cur.star })}><Icon name="star" /></button>
            <button class="ib" aria-label={sim.t("Отметить непрочитанным", "Mark as unread")} title={sim.t("Отметить непрочитанным", "Mark as unread")} onclick={() => { mail.patch(cur.id, { read: false }); open = null; }}><Icon name="envelope-simple" /></button>
            {#if cur.folder === "trash"}<button class="ib" aria-label={sim.t("Вернуть во входящие", "Move to Inbox")} title={sim.t("Вернуть во входящие", "Move to Inbox")} onclick={() => { mail.patch(cur.id, { folder: "inbox" }); open = null; }}><Icon name="tray" /></button>{/if}
            <button class="ib" aria-label={sim.t("Удалить", "Delete")} title={sim.t("Удалить", "Delete")} onclick={() => { mail.remove(cur.id); open = null; }}><Icon name="trash" /></button>
          </div>
          <h2>{tx(sim, cur.subj)}</h2>
          <div class="fr"><i style:background={p.color}>{p.name[0]}</i><span><b>{cur.folder === "sent" ? sim.t("Я", "Me") : p.name}</b><small>{cur.folder === "sent" ? sim.t("Кому: ", "To: ") + p.name : `${p.id}@home.ice`}</small></span><time>{when(cur.at)}</time></div>
          <p class="bd">{tx(sim, cur.body)}</p>
          {#if cur.link}<button class="lk" onclick={() => sim.newTab(cur.link!)}><Icon name="link-simple" />{pageName(sim, cur.link)}</button>{/if}
        {:else}<div class="none"><Icon name="envelope-simple" size="44px" /><p>{sim.t("Выберите письмо, чтобы прочитать его здесь.", "Select a message to read it here.")}</p></div>{/if}
      </div>
    {/if}
  </div>
  {#if draft}
    <form class="cmp" onsubmit={(e) => { e.preventDefault(); done(true); }}>
      <div class="ch"><b>{sim.t("Новое письмо", "New message")}</b><button type="button" class="ib" aria-label={sim.t("Отменить письмо", "Discard")} onclick={() => (draft = null)}><Icon name="x" /></button></div>
      <label>{sim.t("Кому", "To")}<select bind:value={draft.who}>{#each mail.people as p (p.id)}<option value={p.id}>{p.name} ({p.id}@home.ice)</option>{/each}</select></label>
      <label>{sim.t("Тема", "Subject")}<input bind:value={draft.subj} /></label>
      <textarea bind:value={draft.body} aria-label={sim.t("Текст письма", "Message")} placeholder={sim.t("Текст письма", "Write your message")}></textarea>
      <div class="cf"><button type="button" onclick={() => done(false)} disabled={!draft.body.trim() && !draft.subj.trim()}>{sim.t("В черновики", "Save draft")}</button><button class="pri" disabled={!draft.body.trim()}>{sim.t("Отправить", "Send")}</button></div>
    </form>
  {/if}
</section>

<style>
  .ml { position: relative; display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--k-bg); color: var(--k-ink); font-size: 13.5px; }
  header { display: flex; align-items: center; gap: 6px; min-height: 50px; padding: 6px 8px 6px 14px; }
  header b { flex: 1; font-size: 15px; }
  button { cursor: pointer; }
  .pri { display: inline-flex; align-items: center; gap: 7px; height: 32px; padding: 0 14px; border: 0; border-radius: var(--k-r, 8px); background: var(--k-acc); color: var(--k-acc-ink, #fff) !important; font-weight: 600; }
  .pri:disabled { opacity: .45; cursor: default; }
  .ib { width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: var(--k-r, 8px); background: transparent; font-size: 16px; }
  .ib:hover { background: var(--k-hi); } .ib.onn { color: #e8a200; } .spin :global(svg) { animation: dx-spin .8s linear infinite; }
  nav { display: flex; gap: 2px; padding: 0 8px 6px; border-bottom: 1px solid var(--k-line); }
  nav button { position: relative; flex: 1; display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 34px; border: 0; border-radius: var(--k-r, 8px); background: transparent; font-size: 16px; }
  nav span { display: none; font-size: 13.5px; } nav button:hover { background: var(--k-hi); } nav .on { background: var(--k-sel, var(--k-hi)); color: var(--k-acc); }
  em { font: 700 11px/18px system-ui; min-width: 18px; padding: 0 5px; border-radius: 9px; text-align: center; background: var(--k-acc); color: var(--k-acc-ink, #fff); }
  .full { display: grid; grid-template: auto 1fr / 200px 1fr; } .full header { grid-column: 1 / -1; border-bottom: 1px solid var(--k-line); }
  .full nav { flex-direction: column; justify-content: flex-start; padding: 10px 8px; border: 0; border-right: 1px solid var(--k-line); }
  .full nav button { flex: none; justify-content: flex-start; padding: 0 12px; } .full nav span { display: block; flex: 1; text-align: left; }
  .cols { flex: 1; min-height: 0; display: flex; }
  .list { flex: 1; min-width: 0; overflow: auto; padding: 6px; } .wide .list { flex: 0 0 300px; border-right: 1px solid var(--k-line); }
  .q { display: flex; align-items: center; gap: 8px; height: 34px; margin: 2px 4px 8px; padding: 0 10px; border-radius: var(--k-r, 8px); background: var(--k-field); border: 1px solid var(--k-line); color: var(--k-mut); }
  input, select, textarea { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--k-ink); font: inherit; }
  .note { margin: 0 4px 8px; padding: 8px 12px; border-radius: var(--k-r, 8px); background: color-mix(in srgb, var(--k-acc) 16%, transparent); }
  .m { width: 100%; display: flex; gap: 10px; padding: 10px 8px; border: 0; border-radius: 10px; background: transparent; text-align: left; position: relative; }
  .m:hover { background: var(--k-hi); } .m.on { background: var(--k-sel, var(--k-hi)); }
  i { flex: none; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; color: #fff; font: 700 14px/1 system-ui; }
  .mt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; } .l1 { display: flex; gap: 8px; justify-content: space-between; }
  .l1 b { font-weight: 500; } .un .l1 b, .un .sj { font-weight: 700; } .un::before { content: ""; position: absolute; left: 1px; top: 24px; width: 6px; height: 6px; border-radius: 50%; background: var(--k-acc); }
  .sj, small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } small, time { color: var(--k-mut); font-size: 12px; } time { flex: none; }
  .st { color: #e8a200; align-self: flex-end; }
  .read { flex: 1; min-width: 0; overflow: auto; padding: 10px 16px 30px; }
  .act { display: flex; align-items: center; gap: 4px; margin: 0 -6px 12px; } .act > button:not(.ib) { display: flex; align-items: center; gap: 7px; height: 32px; padding: 0 12px; border: 1px solid var(--k-line); border-radius: var(--k-r, 8px); background: transparent; margin-right: auto; }
  h2 { margin: 0 0 12px; font-size: 20px; line-height: 1.25; } .fr { display: flex; align-items: center; gap: 10px; } .fr span { flex: 1; display: flex; flex-direction: column; }
  .bd { white-space: pre-wrap; line-height: 1.6; font-size: 14.5px; margin: 18px 0; max-width: 640px; }
  .lk { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 14px; border: 1px solid var(--k-line); border-radius: 999px; background: transparent; color: var(--k-acc) !important; }
  .none, .empty { color: var(--k-mut); text-align: center; } .none { height: 100%; display: grid; place-content: center; justify-items: center; } .empty { padding: 24px 12px; }
  .cmp { position: absolute; right: 12px; left: 12px; bottom: 12px; z-index: 6; max-width: 480px; margin-left: auto; display: flex; flex-direction: column; gap: 8px; padding: 10px 14px 14px; border-radius: 14px; background: var(--k-pop, #fff); border: 1px solid var(--k-pop-line, var(--k-line)); box-shadow: 0 24px 60px -16px rgba(0, 0, 0, .55); animation: dx-up .18s; }
  .ch, .cf { display: flex; align-items: center; justify-content: space-between; } .cf { gap: 8px; justify-content: flex-end; } .cf button:not(.pri) { height: 32px; padding: 0 14px; border: 1px solid var(--k-line); border-radius: var(--k-r, 8px); background: transparent; } .cf button:disabled { opacity: .45; }
  .cmp label { display: flex; align-items: center; gap: 10px; height: 34px; border-bottom: 1px solid var(--k-line); color: var(--k-mut); } .cmp option { color: #111; } textarea { min-height: 130px; resize: vertical; line-height: 1.5; padding: 6px 0; }
  @media (pointer: coarse) { .ib { width: 42px; height: 42px; } nav button { min-height: 44px; } .pri { height: 40px; } }
</style>
