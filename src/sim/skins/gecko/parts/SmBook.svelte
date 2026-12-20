<!-- The address book: personal cards and the addresses collected from sent mail. -->
<script lang="ts">
  import type { Suite, SWin } from "../sm.svelte";
  import { SM } from "../sm-icons";
  import SmWin from "./SmWin.svelte";
  let { suite, w }: { suite: Suite; w: SWin } = $props();
  const T = (ru: string, en: string) => suite.gk.t(ru, en);
  let book = $state<"personal" | "collected">("personal"), sel = $state<string | null>(null), q = $state(""), form = $state<{ was: string | null; name: string; mail: string } | null>(null), note = $state("");
  const BOOKS = $derived([["personal", T("Личная адресная книга", "Personal Address Book")], ["collected", T("Собранные адреса", "Collected Addresses")]] as const);
  const list = $derived(suite.cards.filter((c) => c.book === book && (c.name + " " + c.mail).toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)));
  const cur = $derived(list.find((c) => c.mail === sel));
  function save(e: SubmitEvent) {
    e.preventDefault(); const f = form!; const mail = f.mail.trim();
    if (!/^\S+@\S+\.\S+$/.test(mail)) { note = T("Нужен адрес вида имя@сайт", "An address looks like name@site"); return; }
    const old = suite.cards.find((c) => c.mail === f.was), name = f.name.trim() || mail.split("@")[0];
    if (suite.cards.some((c) => c.mail === mail && c !== old)) { note = T("Такая карточка уже есть", "There is already a card for that address"); return; }
    if (old) { old.name = name; old.mail = mail; } else suite.cards.push({ name, mail, book });
    suite.saveCards(); sel = mail; form = null; note = "";
  }
</script>

<SmWin {suite} {w} title={T("Адресная книга", "Address Book")} status={note || T(`Карточек: ${list.length}`, `Cards: ${list.length}`)}>
  <div class="row"><div class="tbs sp">
    <button class="tb" onclick={() => (form = { was: null, name: "", mail: "" })}>{@html SM.card}<span>{T("Новая карточка", "New Card")}</span></button>
    <button class="tb" disabled={!cur} onclick={() => cur && (form = { was: cur.mail, name: cur.name, mail: cur.mail })}>{@html SM.compose}<span>{T("Свойства", "Properties")}</span></button>
    <button class="tb" disabled={!cur} onclick={() => cur && suite.compose({ to: cur.mail })}>{@html SM.c_mail}<span>{T("Написать", "Compose")}</span></button>
    <button class="tb" disabled={!cur} onclick={() => { suite.cards = suite.cards.filter((c) => c.mail !== sel); suite.saveCards(); sel = null; }}>{@html SM.del}<span>{T("Удалить", "Delete")}</span></button>
  </div></div>
  <div class="row s"><input class="tf" bind:value={q} placeholder={T("Имя или адрес", "Name or Email")} aria-label={T("Поиск", "Search")} /></div>
  <div class="pn">
    <div class="lst bk">{#each BOOKS as [k, l] (k)}<button class="it" class:sel={book === k} onclick={() => { book = k; sel = null; form = null; }}>{@html SM.c_book}<span>{l}</span></button>{/each}</div>
    <div class="lst cs">{#each list as c (c.mail)}<button class="it" class:sel={sel === c.mail} onclick={() => { sel = c.mail; form = null; }} ondblclick={() => suite.compose({ to: c.mail })}>{@html SM.card}<span>{c.name}</span><span>{c.mail}</span></button>{:else}<p>{T("Карточек нет.", "No cards.")}</p>{/each}
      {#if form}<form onsubmit={save}><label>{T("Имя", "Name")} <input class="tf" bind:value={form.name} /></label><label>{T("Почта", "Email")} <input class="tf" bind:value={form.mail} spellcheck="false" autocapitalize="off" /></label><span><button class="pb def">OK</button> <button class="pb" type="button" onclick={() => { form = null; note = ""; }}>{T("Отмена", "Cancel")}</button></span></form>{/if}
    </div>
  </div>
</SmWin>

<style>
  .s { padding: 4px 8px; } .s input { flex: 1; } .pn { flex: 1; min-height: 0; display: flex; gap: 4px; background: var(--sm-st); } .bk { flex: 0 0 34%; border-width: 0 1px 0 0; padding-top: 4px; } .cs { flex: 1; border-width: 0 0 0 1px; padding-top: 4px; } .cs p { margin: 12px; color: #6a6a6a; }
  form { display: grid; gap: 8px; margin: 12px; padding: 12px; border: 1px solid #c4c4c4; background: #f7f7f7; } form label { display: grid; gap: 3px; }
  :global(.sm.compact) .pn { flex-direction: column; } :global(.sm.compact) .bk { flex: none; }
</style>
