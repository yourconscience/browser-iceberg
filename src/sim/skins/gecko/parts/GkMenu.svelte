<!-- The context menu in gk.menu: native-looking per OS, nested submenus, clamped to the window. -->
<script lang="ts">
  import type { Gk, Item } from "../gecko.svelte";
  import { groupColor } from "../gecko.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  let { gk, cls = "" }: { gk: Gk; cls?: string } = $props();

  let el = $state<HTMLDivElement>();
  let pos = $state({ x: 0, y: 0 });
  let open = $state(-1);
  let sub2 = $state<HTMLDivElement>();
  let subLeft = $state(false);

  $effect(() => {
    const m = gk.menu;
    if (!m || !el) return;
    open = -1;
    const root = gk.root!;
    const w = el.offsetWidth, h = el.offsetHeight, W = root.offsetWidth, H = root.offsetHeight;
    const x = Math.max(4, Math.min(m.x, W - w - 4)); // not read back from pos: that would rerun this effect
    pos = { x, y: m.y + h > H - 4 ? Math.max(4, m.y - h) : m.y };
    subLeft = x + w * 2 > W;
  });
  $effect(() => {
    if (!gk.menu) return;
    const away = (e: PointerEvent) => { if (el && !el.contains(e.target as Node)) gk.menu = null; };
    const t = setTimeout(() => document.addEventListener("pointerdown", away, true), 0);
    return () => { clearTimeout(t); document.removeEventListener("pointerdown", away, true); };
  });
  function run(it: Item, i: number) {
    if (it.disabled) return;
    if (it.sub) { open = open === i ? -1 : i; return; }
    gk.menu = null;
    it.act?.();
  }
</script>

{#snippet row(it: Item, i: number, top: boolean)}
  {#if it.sep}
    <div class="gk-psep" role="separator"></div>
  {:else if it.header}
    <div class="gk-ptext" style="font-size:11px;padding:4px 8px">{it.header}</div>
  {:else}
    <div class="rowwrap">
      <button class="gk-pi" class:hi={top && open === i} disabled={it.disabled} role="menuitem" aria-haspopup={it.sub ? "menu" : undefined}
        onpointerenter={() => { if (top) open = it.sub ? i : -1; }} onclick={() => (top ? run(it, i) : (gk.menu = null, it.disabled || it.act?.()))}>
        {#if it.color}<span class="dot" style:background={groupColor(it.color)}></span>
        {:else if it.icon?.startsWith("fav:")}<GkFav {gk} url={it.icon.slice(4)} />
        {:else if it.checked !== undefined}<span class="ck">{#if it.checked}<GkIcon n="check" size="14px" />{/if}</span>
        {:else if it.icon}<GkIcon n={it.icon} size="14px" />
        {:else}<span class="ck"></span>{/if}
        <span class="lbl">{it.label}</span>
        {#if it.sub}<GkIcon n="caret-right" size="12px" class="arr" />{:else if it.key}<span class="key">{it.key}</span>{/if}
      </button>
      {#if top && it.sub && open === i}
        <div class="gk-cm sub {cls}" class:left={subLeft} role="menu" bind:this={sub2}>
          {#each it.sub as s, k (k)}{@render row(s, k, false)}{/each}
        </div>
      {/if}
    </div>
  {/if}
{/snippet}

{#if gk.menu}
  <div class="gk-cm {cls}" role="menu" bind:this={el} style:left="{pos.x}px" style:top="{pos.y}px" oncontextmenu={(e) => e.preventDefault()}>
    {#each gk.menu.items as it, i (i)}{@render row(it, i, true)}{/each}
  </div>
{/if}

<style>
  .dot { width: 12px; height: 12px; border-radius: 50%; flex: none; margin: 0 1px; }
  .ck { width: 14px; flex: none; display: grid; place-items: center; }
  .gk-cm.sub.left { left: auto; right: calc(100% - 4px); }
</style>
