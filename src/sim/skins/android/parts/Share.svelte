<!-- The Android share sheet: preview, copy, QR code, friends of the .ice web, page tools. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { floeContacts } from "$sim/skins/distinct/kit";
  import { printPage } from "$sim/parts/menus";
  import { qr } from "./qr";
  import type { Mob } from "./mob.svelte";
  import Sheet from "./Sheet.svelte";
  import Fav from "./Fav.svelte";
  let { m }: { m: Mob<any> } = $props();
  let code = $state(false);
  let sent = $state<string[]>([]);
  const url = $derived(m.link());
  const bits = $derived(qr(url));
</script>

<Sheet {m} title={code ? m.t("QR-код", "QR code") : m.t("Поделиться", "Share")}>
  {#if code}
    <div class="qr"><svg viewBox="-4 -4 {bits.length + 8} {bits.length + 8}" role="img" aria-label={m.t("QR-код страницы", "QR code of the page")}><rect x="-4" y="-4" width="100%" height="100%" fill="#fff" /><path fill="#111" d={bits.flatMap((r, y) => r.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : ""))).join("")} /></svg><b>{m.title()}</b><small>{m.addr()}</small>
      <button class="btn" onclick={() => (code = false)}>{m.t("Назад", "Back")}</button></div>
  {:else}
    <div class="pv"><Fav {m} url={m.url} size={36} /><span><b>{m.title()}</b><small>{m.addr()}</small></span><button class="ib" onclick={() => m.copy(url)} aria-label={m.t("Копировать ссылку", "Copy link")}><Icon name="copy" /></button></div>
    <div class="ppl">
      {#each floeContacts(m.ui) as c (c.id)}
        <button onclick={() => { sent = [...sent, c.id]; m.say(m.t(`Ссылка отправлена: ${c.name}`, `Link sent to ${c.name}`)); }}><i style:background={c.color}>{c.name[0]}{#if sent.includes(c.id)}<em><Icon name="check" /></em>{/if}</i><span>{c.name}</span></button>
      {/each}
    </div>
    <button class="row" onclick={() => (code = true)}><span class="ri"><Icon name="qr-code" /></span><span class="rt"><span>{m.t("QR-код", "QR code")}</span></span></button>
    <button class="row" onclick={() => { m.sheet = null; m.copy(`${m.title()}\n${url}`, m.t("Название и ссылка скопированы", "Title and link copied")); }}><span class="ri"><Icon name="link" /></span><span class="rt"><span>{m.t("Копировать с названием", "Copy with title")}</span></span></button>
    <button class="row" onclick={() => { m.sheet = null; printPage(m.ui, m.ru); }}><span class="ri"><Icon name="printer" /></span><span class="rt"><span>{m.t("Печать", "Print")}</span></span></button>
  {/if}
</Sheet>

<style>
  .pv { display: flex; align-items: center; gap: 12px; padding: 12px 6px 12px 14px; border-radius: 16px; background: var(--a-surf); }
  .pv span { flex: 1; min-width: 0; display: grid; } .pv b, .pv small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; } .pv small { color: var(--a-mut); font-weight: 400; }
  .ppl { display: flex; justify-content: space-around; padding: 16px 0 10px; }
  .ppl button { border: 0; background: transparent; display: grid; justify-items: center; gap: 6px; font-size: 13px; min-width: 72px; }
  .ppl i { position: relative; width: 54px; height: 54px; border-radius: 50%; display: grid; place-items: center; color: #fff; font: 600 22px/1 var(--a-font); }
  .ppl em { position: absolute; right: -3px; bottom: -3px; width: 20px; height: 20px; border-radius: 50%; background: #1e8e3e; display: grid; place-items: center; font-size: 13px; box-shadow: 0 0 0 2px var(--a-pop); }
  .row { padding-left: 14px; min-height: 54px; }
  .qr { display: grid; justify-items: center; gap: 6px; padding: 4px 0 8px; text-align: center; } .qr svg { width: 220px; height: 220px; border-radius: 20px; margin-bottom: 8px; } .qr small { color: var(--a-mut); margin-bottom: 8px; }
</style>
