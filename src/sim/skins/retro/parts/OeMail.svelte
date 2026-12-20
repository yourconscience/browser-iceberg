<!--
  The mail window the Mail button of Internet Explorer opens: folders, the message list, the
  preview, and a message form. Letters of the .ice world; sent and deleted ones keep their folders.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { letters, newLetter, parts, type Letter } from "../mail";
  import { simDate } from "../pageutil";
  import { IE_ICONS } from "../icons-ie";

  export interface Compose { to: string; subject: string; body: string }
  let { sim, compose = $bindable(null), onopen }: { sim: Sim; compose?: Compose | null; onopen: (u: string) => void } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  type Box = { inbox: Letter[]; sent: Letter[]; trash: Letter[] };
  // svelte-ignore state_referenced_locally
  let box = $state<Box>(sim.getState("oe", null) ?? { inbox: letters(sim.lang, sim.year), sent: [], trash: [] });
  let folder = $state<keyof Box>("inbox");
  let sel = $state(0);
  let note = $state("");
  const save = () => sim.setState("oe", $state.snapshot(box));
  const list = $derived(box[folder]);
  const cur = $derived(list[sel]);
  const NAMES = $derived<Record<keyof Box, string>>({ inbox: t("Входящие", "Inbox"), sent: t("Отправленные", "Sent Items"), trash: t("Удалённые", "Deleted Items") });
  $effect(() => { if (cur && !cur.read && !compose) { cur.read = true; save(); } });
  function check() {
    if ([...box.inbox, ...box.trash].some((l) => l.id === "gazette")) { note = t("Новых сообщений нет.", "No new messages."); return; }
    box.inbox = [newLetter(sim.lang, sim.year), ...box.inbox]; folder = "inbox"; sel = 0; save(); note = t("Получено сообщений: 1", "1 new message received");
  }
  function del() { if (!cur) return; const [l] = box[folder].splice(sel, 1); if (folder !== "trash") box.trash.unshift(l); sel = Math.max(0, sel - 1); save(); }
  function reply() { if (cur) compose = { to: cur.addr, subject: cur.subject.startsWith("Re:") ? cur.subject : "Re: " + cur.subject, body: "\n\n" + cur.body.split("\n").map((l) => "> " + l).join("\n") }; }
  function send(e: SubmitEvent) {
    e.preventDefault();
    if (!compose) return;
    box.sent.unshift({ id: "s" + Date.now(), from: t("Вы", "You"), addr: compose.to || "?", subject: compose.subject || t("(без темы)", "(no subject)"), date: simDate(sim.year, sim.lang), body: compose.body, read: true });
    compose = null; folder = "sent"; sel = 0; save(); note = t("Сообщение отправлено.", "Message sent.");
  }
</script>

<div class="oe">
  <div class="tb">
    <button onclick={() => (compose = { to: "", subject: "", body: "" })}>{@html IE_ICONS.mail}<span>{t("Создать", "Create Mail")}</span></button>
    <button onclick={reply} disabled={!cur || !!compose}>{@html IE_ICONS.edit}<span>{t("Ответить", "Reply")}</span></button>
    <button onclick={del} disabled={!cur || !!compose}>{@html IE_ICONS.stop}<span>{t("Удалить", "Delete")}</span></button>
    <button onclick={check}>{@html IE_ICONS.reload}<span>{t("Доставить", "Send/Recv")}</span></button>
  </div>
  {#if compose}
    <form class="form" onsubmit={send}>
      <label>{t("Кому", "To")}: <input class="xp-field" bind:value={compose.to} /></label><label>{t("Тема", "Subject")}: <input class="xp-field" bind:value={compose.subject} /></label>
      <textarea class="xp-field" bind:value={compose.body} aria-label={t("Текст письма", "Message")}></textarea>
      <div class="row"><button class="xp-btn def" type="submit">{t("Отправить", "Send")}</button><button class="xp-btn" type="button" onclick={() => (compose = null)}>{t("Отмена", "Cancel")}</button></div>
    </form>
  {:else}
    <div class="mid">
      <div class="fold">{#each Object.keys(NAMES) as k (k)}<button class:on={folder === k} onclick={() => { folder = k as keyof Box; sel = 0; }}>{NAMES[k as keyof Box]}{box[k as keyof Box].some((l) => !l.read) ? ` (${box[k as keyof Box].filter((l) => !l.read).length})` : ""}</button>{/each}</div>
      <div class="right">
        <div class="list xp-sb"><div class="hd"><span>{t("От", "From")}</span><span>{t("Тема", "Subject")}</span><span>{t("Получено", "Received")}</span></div>
          {#each list as l, i (l.id)}<button class:on={sel === i} class:un={!l.read} onclick={() => (sel = i)}><span>{l.from}</span><span>{l.subject}</span><span>{l.date}</span></button>{:else}<p>{t("В этой папке нет сообщений.", "There are no items in this view.")}</p>{/each}</div>
        {#if cur}<div class="hdr"><b>{t("От", "From")}:</b> {cur.from} &lt;{cur.addr}&gt;<br /><b>{t("Тема", "Subject")}:</b> {cur.subject}</div>
          <div class="body xp-sb">{#each parts(cur.body) as p, k (k)}{#if p.url}<button class="lnk" onclick={() => onopen(p.url!)}>{p.t}</button>{:else}{p.t}{/if}{/each}</div>{/if}
      </div>
    </div>
  {/if}
  <div class="st">{note || `${t("Сообщений", "Messages")}: ${list.length}`}</div>
</div>

<style>
  .oe { flex: 1; min-height: 0; display: flex; flex-direction: column; font: 11px/1.300 Tahoma, Verdana, sans-serif; }
  .tb { display: flex; gap: 2px; padding: 3px 6px; border-bottom: 1px solid #d0ccba; } .tb button { display: flex; flex-direction: column; align-items: center; min-width: 62px; border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; padding: 3px 5px; cursor: default; } .tb button:hover:not(:disabled) { border-color: #cecbb9; background: #f7f6f0; } .tb button:disabled { color: #a1a192; } .tb button:disabled :global(svg) { filter: grayscale(1); opacity: .5; }
  .mid { flex: 1; min-height: 0; display: flex; gap: 3px; } .fold { width: 130px; flex: none; background: #fff; border: 1px solid #7f9db9; padding: 4px; display: flex; flex-direction: column; } .fold button { border: 0; background: none; font: inherit; text-align: left; padding: 3px 6px; cursor: default; } .fold .on, .list .on { background: #316ac5; color: #fff; }
  .right { flex: 1; min-width: 0; display: flex; flex-direction: column; } .list { height: 36%; overflow: auto; background: #fff; border: 1px solid #7f9db9; } .hd, .list button { display: grid; grid-template-columns: 1fr 1.600fr 92px; gap: 8px; padding: 2px 6px; width: 100%; box-sizing: border-box; } .hd { background: linear-gradient(#fefefb, #e3e0d0); border-bottom: 1px solid #c9c5b3; } .list button { border: 0; background: none; font: inherit; text-align: left; cursor: default; } .list button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .un { font-weight: 700 !important; } .list p { text-align: center; color: #777; }
  .hdr { background: #dfe8f6; padding: 5px 8px; } .body { flex: 1; min-height: 0; overflow: auto; background: #fff; border: 1px solid #7f9db9; padding: 8px; font-size: 12px; line-height: 1.500; white-space: pre-wrap; } .lnk { border: 0; padding: 0; background: none; font: inherit; color: #00f; text-decoration: underline; cursor: pointer; }
  .form { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 6px; padding: 8px; margin: 0; } .form label { display: grid; grid-template-columns: 50px 1fr; align-items: center; } .form textarea { flex: 1; resize: none; font-size: 12px; } .row { display: flex; gap: 6px; } .st { padding: 3px 6px; border-top: 1px solid #d0ccba; }
  :global(.compact) .fold button, :global(.compact) .list button { min-height: 40px; align-items: center; } :global(.compact) .mid { flex-direction: column; } :global(.compact) .fold { width: auto; flex-direction: row; } :global(.compact) .hd, :global(.compact) .list button { grid-template-columns: 1fr 1.600fr; } :global(.compact) .hd span:last-child, :global(.compact) .list button span:last-child { display: none; }
</style>
