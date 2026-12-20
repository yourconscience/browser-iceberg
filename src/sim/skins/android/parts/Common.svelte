<!-- The overlays every Android skin shares: lists, share sheet, long-press menu, dialogs, snackbar. -->
<script lang="ts">
  import Dialog from "$sim/parts/Dialog.svelte";
  import type { Mob } from "./mob.svelte";
  import Lists from "./Lists.svelte";
  import Share from "./Share.svelte";
  import Ctx from "./Ctx.svelte";
  interface Props { m: Mob<any>; /** Distance of the snackbar from the bottom: the height of the toolbar there. */ lift?: number; groups?: boolean; priv?: string; titles?: Partial<Record<string, string>>; onclear?: () => void }
  let { m, lift = 12, groups = true, priv, titles = {}, onclear }: Props = $props();
  const KINDS = ["history", "bookmarks", "downloads", "reading", "recent"] as const;
  const kind = $derived(KINDS.find((k) => k === m.view));
</script>

{#if kind}{#key kind}<Lists {m} {kind} title={titles[kind]} {onclear} />{/key}{/if}
{#if m.sheet === "share"}<Share {m} />{/if}
{#if m.ctx}<Ctx {m} {groups} {priv} />{/if}
<Dialog sim={m.ui} />
{#if m.snack}
  <div class="sn" role="status" style:bottom="calc(var(--nb) + {lift}px)"><span>{m.snack.text}</span>{#if m.snack.label}<button onclick={() => { const a = m.snack?.act; m.snack = null; a?.(); }}>{m.snack.label}</button>{/if}</div>
{/if}

<style>
  .sn { position: absolute; z-index: 80; left: 12px; right: 12px; min-height: 50px; padding: 4px 6px 4px 18px; display: flex; align-items: center; gap: 8px; border-radius: var(--a-sn-r, 10px); background: var(--a-sn, #303134); color: var(--a-sn-ink, #f1f3f4); font-size: 14.5px; box-shadow: 0 6px 24px -6px rgba(0, 0, 0, .5); animation: an-up .22s; }
  .sn span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .sn button { flex: none; min-height: 44px; padding: 0 12px; border: 0; background: transparent; color: var(--a-sn-acc, #a8c7fa); font-weight: 500; max-width: 45%; }
</style>
