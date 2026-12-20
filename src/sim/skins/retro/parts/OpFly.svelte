<!-- Opera Dragonfly: the document tree of the page (hover lights the element up in the page), its attributes and size, and the requests of this session. -->
<script lang="ts">
  import type { Op } from "../opera.svelte";
  import { display } from "$lib/sim.svelte";

  let { op, page }: { op: Op; page: () => HTMLElement | null } = $props();
  const sim = $derived(op.sim);
  const t = (ru: string, en: string) => op.sim.t(ru, en);
  interface N { el: Element; tag: string; attrs: [string, string][]; text: string; kids: N[]; id: number }
  let tab = $state<"dom" | "net">("dom");
  let open = $state<Record<number, boolean>>({});
  let sel = $state<N | null>(null);
  let n = 0;
  function build(el: Element, depth: number): N {
    const id = n++;
    const kids = [...el.children].slice(0, 60).map((c) => build(c, depth + 1));
    return { el, id, tag: el.tagName.toLowerCase(), attrs: [...el.attributes].map((a) => [a.name, a.value] as [string, string]).filter(([k]) => !/^svelte|^style$/.test(k)).map(([k, v]) => [k, v.length > 42 ? v.slice(0, 42) + ".." : v] as [string, string]), text: kids.length ? "" : (el.textContent ?? "").trim().slice(0, 70), kids };
  }
  let tree = $state.raw<N | null>(null);
  $effect(() => { sim.page; sim.tab?.busy; const r = page(); n = 0; tree = r ? build(r, 0) : null; open = { 0: true, 1: true }; sel = null; });
  let lit: HTMLElement | null = null;
  function light(el: Element | null) { if (lit) lit.style.outline = ""; lit = el as HTMLElement | null; if (lit) lit.style.outline = "2px solid #cf2030"; }
  $effect(() => () => light(null));
  const box = $derived.by(() => { if (!sel) return ""; const r = (sel.el as HTMLElement); return `${r.offsetWidth ?? 0} x ${r.offsetHeight ?? 0}`; });
</script>

{#snippet node(x: N, d: number)}
  <div class="ln" class:sel={sel?.id === x.id} style:padding-left="{d * 14 + 4}px"><button class="tg" aria-label={x.tag} disabled={!x.kids.length} onclick={() => (open[x.id] = !open[x.id])}>{x.kids.length ? (open[x.id] ? "▾" : "▸") : ""}</button><button class="el" onpointerenter={() => light(x.el)} onpointerleave={() => light(sel?.el ?? null)} onclick={() => { sel = x; light(x.el); x.el.scrollIntoView({ block: "nearest" }); }}>&lt;<b>{x.tag}</b>{#each x.attrs as [k, v] (k)}&nbsp;<i>{k}</i>="<u>{v}</u>"{/each}&gt;{x.text}</button></div>
  {#if open[x.id]}{#each x.kids as k (k.id)}{@render node(k, d + 1)}{/each}{/if}
{/snippet}

<section class="fly" aria-label="Opera Dragonfly">
  <header><b>Opera Dragonfly</b><button class:on={tab === "dom"} onclick={() => (tab = "dom")}>{t("Документ", "Documents")}</button><button class:on={tab === "net"} onclick={() => (tab = "net")}>{t("Сеть", "Network")}</button><span></span><button aria-label={t("Закрыть", "Close")} onclick={() => (op.fly = false)}>✕</button></header>
  {#if tab === "dom"}
    <div class="cols"><div class="tree">{#if tree && sim.url !== "newtab"}{@render node(tree, 0)}{:else}<p>{t("Откройте страницу, чтобы увидеть её документ.", "Open a page to see its document.")}</p>{/if}</div>
      <div class="side">{#if sel}<b>&lt;{sel.tag}&gt;</b><dl><dt>{t("Размер", "Size")}</dt><dd>{box} px</dd>{#each sel.attrs as [k, v] (k)}<dt>{k}</dt><dd>{v}</dd>{/each}<dt>{t("Вложенных", "Children")}</dt><dd>{sel.kids.length}</dd></dl>{:else}<p>{t("Выберите элемент.", "Select an element.")}</p>{/if}</div></div>
  {:else}<div class="net"><div class="h"><span>{t("Адрес", "URL")}</span><span>{t("Состояние", "Status")}</span><span>{t("Время", "Time")}</span></div>{#each [...sim.visits].reverse() as v (v.url)}<button onclick={() => sim.go(v.url)}><span>{display(v.url, false)}</span><span>200 OK</span><span>{new Date(v.at).toLocaleTimeString("ru-RU")}</span></button>{/each}</div>{/if}
</section>

<style>
  .fly { height: 230px; flex: none; display: flex; flex-direction: column; background: #fff; border-top: 2px solid #8a97a8; font: 12px/1.45 "Segoe UI", system-ui, sans-serif; color: #222; } header { display: flex; align-items: center; gap: 4px; padding: 3px 8px; background: linear-gradient(#f4f6f9, #d9dfe7); border-bottom: 1px solid #b3bdca; } header b { margin-right: 10px; } header span { flex: 1; } header button { border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; padding: 2px 9px; cursor: default; color: #222; } header button:hover, header .on { background: #fff; border-color: #a9b5c4; }
  .cols { flex: 1; min-height: 0; display: flex; } .tree { flex: 1; overflow: auto; padding: 4px 0; font: 12px/1.55 Consolas, "Courier New", monospace; } .side { width: 240px; overflow: auto; border-left: 1px solid #ccd3dc; padding: 8px 10px; } .ln { display: flex; white-space: nowrap; } .ln.sel { background: #d5e7fb; } .ln button { border: 0; background: none; font: inherit; padding: 0; cursor: default; color: #222; text-align: left; } .tg { width: 14px; flex: none; } .el b { color: #8a0f1a; font-weight: 400; } .el i { color: #9a5a00; font-style: normal; } .el u { color: #1a4fa0; text-decoration: none; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 3px 10px; margin: 8px 0; } dt { color: #667; } dd { margin: 0; overflow-wrap: anywhere; } p { margin: 10px; color: #667; } .net { flex: 1; overflow: auto; } .net .h, .net button { display: grid; grid-template-columns: 1fr 90px 80px; gap: 10px; padding: 3px 10px; width: 100%; box-sizing: border-box; } .net .h { background: #eef1f5; border-bottom: 1px solid #ccd3dc; } .net button { border: 0; background: none; font: inherit; text-align: left; cursor: pointer; color: #222; } .net button:hover { background: #eaf2fc; } .net span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.compact) .fly { height: 45%; } :global(.compact) .side { display: none; } :global(.compact) header button { min-height: 36px; } :global(.compact) .ln { min-height: 26px; }
</style>
