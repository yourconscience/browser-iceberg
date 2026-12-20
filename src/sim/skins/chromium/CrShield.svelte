<!-- The ad and tracker shield of a fork: a counter in the toolbar and a switch for the open site. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { trackersFor } from "../webkit/wk.svelte";
  import type { Cr } from "./kit.svelte";
  let { cr, name, align = "right" }: { cr: Cr; name: string; align?: "left" | "right" } = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  const host = $derived(sim.url.split(/[/?]/)[0]);
  const ok = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  const off = $derived<string[]>(cr.set.x.shieldOff ?? []);
  const on = $derived(!off.includes(host));
  const hits = $derived(ok && on ? trackersFor(sim.url) : []);
  function flip() { cr.saveX("shieldOff", on ? [...off, host] : off.filter((h) => h !== host)); sim.reload(); }
</script>

<div class="pw">
  <button class="sh" class:off={ok && !on} data-popkeep onclick={() => cr.toggle("shield")} aria-label={name} title={name}><Icon name={ok && !on ? "shield-slash" : "shield-check"} size="18px" />{#if hits.length}<b>{hits.length}</b>{/if}</button>
  {#if cr.pop === "shield"}
    <div class="sp" class:al={align === "left"} data-popkeep role="dialog" aria-label={name}>
      <b>{name}</b>
      <label><span>{ok ? host : t("Откройте сайт, чтобы настроить защиту", "Open a site to set its protection")}</span><input type="checkbox" checked={on} disabled={!ok} onchange={flip} aria-label={t("Защита на этом сайте", "Protection on this site")} /></label>
      <p>{!ok ? t("Реклама и счётчики блокируются на всех сайтах.", "Ads and counters are blocked on every site.") : !on ? t("На этом сайте защита выключена.", "Protection is off on this site.") : hits.length ? t(`Заблокировано: ${hits.length}`, `Blocked: ${hits.length}`) : t("Блокировать нечего: сайт чистый.", "Nothing to block: the site is clean.")}</p>
      {#if hits.length}<ul>{#each hits as [d, n] (d)}<li><span>{n}</span><small>{d}</small></li>{/each}</ul>{/if}
    </div>
  {/if}
</div>

<style>
  .pw { position: relative; display: flex; align-items: center; }
  .sh { position: relative; width: 34px; height: 34px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--cr-accent, #0b57d0); cursor: default; } .sh:hover { background: var(--cr-hover, rgba(0, 0, 0, .08)); } .sh.off { color: var(--cr-muted, #777); } .sh b { position: absolute; right: 0; bottom: 1px; min-width: 14px; padding: 2px 3px; border-radius: 7px; box-sizing: border-box; background: #5f6368; color: #fff; font: 700 9px/1 var(--cr-font, system-ui); }
  .sp { position: absolute; z-index: 66; right: 0; top: calc(100% + 6px); width: 300px; padding: 14px 18px; box-sizing: border-box; border-radius: 12px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f); box-shadow: var(--cr-menu-shadow, 0 2px 10px rgba(0, 0, 0, .3)); font: 13px/1.4 var(--cr-font, system-ui); } .sp.al { right: auto; left: 0; } .sp > b { font-size: 15px; }
  label { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; } p { margin: 0; color: var(--cr-muted, #777); } ul { margin: 8px 0 0; padding: 0; list-style: none; max-height: 150px; overflow: auto; } li { display: flex; justify-content: space-between; gap: 10px; padding: 4px 0; border-top: 1px solid var(--cr-menu-sep, #eee); } small { color: var(--cr-muted, #777); }
  input { appearance: none; -webkit-appearance: none; flex: none; width: 38px; height: 22px; margin: 0; border-radius: 11px; background: var(--cr-sep, #bbb); position: relative; transition: background .15s; } input::after { content: ""; position: absolute; left: 3px; top: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: left .15s; } input:checked { background: var(--cr-accent, #0b57d0); } input:checked::after { left: 19px; } input:disabled { opacity: .45; }
</style>
