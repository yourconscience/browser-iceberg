<!--
  Netscape Mail (Navigator 3.0): folders on the left, the message list on the right, the message
  below. Two letters from the .ice world wait in the Inbox; Get Mail brings one more; To: Mail and
  Re: Mail write letters that land in Sent; Delete moves to Trash. Links in letters open in the
  browser window.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { printPage } from "$sim/parts/menus";
  import { letters, newLetter, parts, type Letter } from "../mail";
  import { NS_ICONS } from "../icons-ns";
  import { simDate } from "../pageutil";

  interface Props { sim: Sim; b: Browser; compose?: { to: string; subject: string; body: string } | null; onopen: (url: string) => void; onunread?: (n: number) => void }
  let { sim, b, compose = $bindable(null), onopen, onunread }: Props = $props();
  const en = (ru: string, e: string) => sim.t(ru, e);

  type Box = { inbox: Letter[]; sent: Letter[]; trash: Letter[] };
  // svelte-ignore state_referenced_locally
  let box = $state<Box>(sim.getState("mail", null) ?? { inbox: letters(sim.lang, b.sim.year), sent: [], trash: [] });
  let folder = $state<keyof Box>("inbox");
  let sel = $state(0);
  let note = $state("");
  const save = () => sim.setState("mail", $state.snapshot(box));
  const list = $derived(box[folder]);
  const cur = $derived(list[sel]);
  const unread = $derived(box.inbox.filter((l) => !l.read).length);
  $effect(() => { if (cur && !cur.read && !compose) { cur.read = true; save(); } });
  $effect(() => { onunread?.(unread); });

  function getMail() {
    if (box.inbox.some((l) => l.id === "gazette") || box.trash.some((l) => l.id === "gazette")) { note = en("На сервере нет новых писем.", "No new messages on server."); return; }
    box.inbox = [newLetter(sim.lang, b.sim.year), ...box.inbox];
    folder = "inbox"; sel = 0; save();
    note = en("Получено 1 новое письмо.", "1 new message received.");
  }
  function del() {
    if (!cur) return;
    const [l] = box[folder].splice(sel, 1);
    if (folder !== "trash") box.trash = [l, ...box.trash];
    sel = Math.max(0, Math.min(sel, box[folder].length - 1));
    save();
  }
  function reply(fwd = false) {
    if (!cur) return;
    const quoted = cur.body.split("\n").map((s) => "> " + s).join("\n");
    compose = fwd
      ? { to: "", subject: "[Fwd: " + cur.subject + "]", body: `-------- Forwarded Message --------\nFrom: ${cur.from} <${cur.addr}>\nSubject: ${cur.subject}\n\n${cur.body}` }
      : { to: cur.addr, subject: "Re: " + cur.subject.replace(/^Re: /, ""), body: `${cur.from} wrote:\n${quoted}\n\n` };
  }
  function send() {
    if (!compose || !compose.to.trim()) { note = en("Укажите адресата.", "Please specify a recipient."); return; }
    const me = sim.lang === "ru" ? "Вы" : "You";
    box.sent = [{ id: "s" + Date.now(), from: me, addr: compose.to.trim(), subject: compose.subject || "(no subject)", date: simDate(b.sim.year, sim.lang).split(" ")[0], body: compose.body, read: true }, ...box.sent];
    save();
    compose = null;
    folder = "sent"; sel = 0;
    note = en("Письмо отправлено.", "Message sent.");
  }
  const FOLDERS: [keyof Box, string, string][] = [["inbox", "Inbox", "Входящие"], ["sent", "Sent", "Отправленные"], ["trash", "Trash", "Корзина"]];
  const tb = (k: string) => NS_ICONS[k];
</script>

<div class="nm w95">
  <div class="tb">
    <button class="tbtn" onclick={getMail}>{@html tb("getmail")}<span>Get Mail</span></button>
    <button class="tbtn" onclick={() => (compose = { to: "", subject: "", body: "" })}>{@html tb("tomail")}<span>To: Mail</span></button>
    <button class="tbtn" disabled={!cur || !!compose} onclick={() => reply()}>{@html tb("remail")}<span>Re: Mail</span></button>
    <button class="tbtn" disabled={!cur || !!compose} onclick={() => reply(true)}>{@html tb("forward")}<span>Forward</span></button>
    <button class="tbtn" disabled={sel <= 0 || !!compose} onclick={() => sel--}>{@html tb("prev")}<span>Previous</span></button>
    <button class="tbtn" disabled={sel >= list.length - 1 || !!compose} onclick={() => sel++}>{@html tb("next")}<span>Next</span></button>
    <button class="tbtn" disabled={!cur || !!compose} onclick={() => printPage(sim)}>{@html tb("print")}<span>Print</span></button>
    <button class="tbtn" disabled={!cur || !!compose} onclick={del}>{@html tb("del")}<span>Delete</span></button>
  </div>
  <div class="panes">
    <div class="folders w95-sunken" role="listbox" aria-label="Folders">
      <div class="fh">Mail Folder</div>
      {#each FOLDERS as [k, e, r] (k)}
        <button role="option" aria-selected={folder === k} class:on={folder === k} onclick={() => { folder = k; sel = 0; compose = null; }}>
          <svg viewBox="0 0 16 14" aria-hidden="true"><path d="M1 3h5l1 1h8v9H1z" fill="#f2cf54" stroke="#000"/></svg>
          <span>{en(r, e)}</span>{#if k === "inbox" && unread}<b>{unread}</b>{/if}
        </button>
      {/each}
    </div>
    <div class="right">
      <div class="msgs w95-sunken" role="listbox" aria-label="Messages">
        <div class="mh"><span>Subject</span><span>Sender</span><span>Date</span></div>
        {#each list as l, i (l.id)}
          <button role="option" aria-selected={sel === i} class:on={sel === i && !compose} class:unread={!l.read} onclick={() => { sel = i; compose = null; }}>
            <span>{l.subject}</span><span>{l.from}</span><span>{l.date}</span>
          </button>
        {:else}
          <p class="empty">{en("Папка пуста.", "This folder is empty.")}</p>
        {/each}
      </div>
      <div class="view w95-sunken w95-sb">
        {#if compose}
          <form class="cmp" onsubmit={(e) => { e.preventDefault(); send(); }}>
            <label>To: <input class="w95-field" bind:value={compose.to} spellcheck="false" placeholder="penguin@penguin.ice" /></label>
            <label>Subject: <input class="w95-field" bind:value={compose.subject} spellcheck="false" /></label>
            <textarea class="w95-field" bind:value={compose.body}></textarea>
            <div class="cb"><button class="w95-btn def" type="submit">{@html tb("send")}Send</button><button class="w95-btn" type="button" onclick={() => (compose = null)}>{en("Отмена", "Cancel")}</button></div>
          </form>
        {:else if cur}
          <div class="hdr"><b>Subject:</b> {cur.subject}<br /><b>Date:</b> {cur.date}<br /><b>From:</b> {cur.from} &lt;{cur.addr}&gt;</div>
          <p class="body">{#each parts(cur.body) as p, k (k)}{#if p.url}<button class="lnk" onclick={() => onopen(p.url!)}>{p.t}</button>{:else}{p.t}{/if}{/each}</p>
        {/if}
      </div>
    </div>
  </div>
  <div class="st"><span class="w95-well">{note || (folder === "inbox" ? en(`Писем: ${box.inbox.length}, непрочитанных: ${unread}`, `${box.inbox.length} messages, ${unread} unread`) : en(`Писем: ${list.length}`, `${list.length} messages`))}</span></div>
</div>

<style>
  .nm { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 2px; }
  .tb { display: flex; gap: 0; padding: 2px; flex: none; border-bottom: 1px solid #808080; box-shadow: 0 1px #fff; overflow: hidden; }
  .tbtn { min-width: 50px; display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 2px 4px; border: 0; background: transparent; font: inherit; cursor: default; color: #000; }
  .tbtn:hover:not(:disabled) { box-shadow: inset -1px -1px #808080, inset 1px 1px #fff; }
  .tbtn:active:not(:disabled) { box-shadow: inset 1px 1px #808080, inset -1px -1px #fff; }
  .tbtn:disabled { color: #808080; text-shadow: 1px 1px #fff; }
  .tbtn:disabled :global(svg) { filter: grayscale(1) opacity(.45); }
  .tbtn :global(svg) { width: 24px; height: 22px; }
  .panes { flex: 1; min-height: 0; display: flex; gap: 3px; }
  .folders { width: 130px; flex: none; background: #fff; display: flex; flex-direction: column; padding: 2px; }
  .fh, .mh { background: #c0c0c0; box-shadow: inset -1px -1px #808080, inset 1px 1px #fff; padding: 1px 4px; }
  .folders button { display: flex; align-items: center; gap: 4px; border: 0; background: none; font: inherit; padding: 2px 4px; text-align: left; cursor: default; color: #000; }
  .folders svg { width: 16px; height: 14px; flex: none; }
  .folders b { margin-left: auto; }
  .folders button.on span { background: #000080; color: #fff; }
  .right { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .msgs { height: 112px; flex: none; background: #fff; overflow: auto; padding: 2px; display: flex; flex-direction: column; }
  .mh, .msgs button { display: grid; grid-template-columns: 1fr 90px 80px; gap: 6px; }
  .msgs button { border: 0; background: none; font: inherit; padding: 1px 4px; text-align: left; cursor: default; color: #000; }
  .msgs button span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .msgs button.unread { font-weight: 700; }
  .msgs button.on { background: #000080; color: #fff; }
  .empty { margin: 8px; color: #808080; }
  .view { flex: 1; min-height: 0; overflow: auto; background: #fff; padding: 8px; }
  .hdr { padding-bottom: 6px; margin-bottom: 8px; border-bottom: 1px solid #808080; }
  .body { margin: 0; white-space: pre-wrap; font: 13px/1.45 "Courier New", Courier, monospace; }
  .lnk { border: 0; padding: 0; background: none; font: inherit; color: #0000ee; text-decoration: underline; cursor: pointer; }
  .cmp { display: flex; flex-direction: column; gap: 4px; height: 100%; }
  .cmp label { display: flex; align-items: center; gap: 6px; }
  .cmp label input { flex: 1; min-width: 0; }
  .cmp textarea { flex: 1; min-height: 70px; resize: none; font: 13px/1.4 "Courier New", Courier, monospace; }
  .cb { display: flex; gap: 6px; }
  .cb :global(svg) { width: 16px; height: 14px; vertical-align: -3px; margin-right: 4px; }
  .st { flex: none; display: flex; }
  .st span { flex: 1; padding: 1px 4px; }
  @media (max-width: 600px) {
    .folders { display: none; }
    .tbtn span { display: none; }
    .tbtn { min-width: 40px; min-height: 40px; justify-content: center; }
  }
</style>
