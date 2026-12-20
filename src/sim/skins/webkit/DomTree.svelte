<!--
  The DOM tree of the page on screen, read from the live page area: the inspectors of Ladybird and
  Konqueror's DOM Tree Viewer. Arrow keys walk it, a click selects, hovering reports the element.
  Colours come from --dt-* variables of the host.
-->
<script lang="ts">
  import { untrack } from "svelte";
  interface Props {
    /** The element that stands for <body>. */
    root: Element | null;
    title: string;
    /** Bump to re-read the tree after the page changed. */
    version: number;
    sel: Element | null;
    onsel: (el: Element) => void;
    onhover?: (el: Element | null) => void;
    label: string;
    /** Only show branches that contain this text. */
    filter?: string;
  }
  let { root, title, version, sel, onsel, onhover, label, filter = "" }: Props = $props();
  const VOID = new Set(["IMG", "BR", "HR", "INPUT", "META", "LINK"]);
  let open = new WeakMap<Element, boolean>();
  let tick = $state(0);
  let box = $state<HTMLDivElement>();

  interface Row { k: "open" | "close" | "text" | "line" | "note"; el?: Element; d: number; text?: string; kids?: boolean; tail?: string }
  const skip = (n: Node) => n.nodeType === 8 || (n.nodeType === 3 && !n.textContent!.trim());
  const isOpen = (el: Element, d: number) => open.get(el) ?? d < 3;
  const rows = $derived.by(() => {
    version; tick;
    const out: Row[] = [{ k: "note", d: 0, text: "<!DOCTYPE html>" }];
    if (!root) return out;
    const q = filter.trim().toLowerCase();
    const hit = (el: Element) => !q || el.outerHTML.toLowerCase().includes(q);
    const walk = (el: Element, d: number) => {
      const kids = [...el.childNodes].filter((n) => !skip(n)), only = kids.length === 1 && kids[0].nodeType === 3 && kids[0].textContent!.trim().length < 60;
      if (VOID.has(el.tagName) || !kids.length) { out.push({ k: "line", el, d }); return; }
      if (only) { out.push({ k: "line", el, d, text: kids[0].textContent!.trim() }); return; }
      const o = q ? true : isOpen(el, d);
      out.push({ k: "open", el, d, kids: true, tail: o ? undefined : "…" });
      if (!o) return;
      for (const n of kids) {
        if (out.length > 900) break;
        if (n.nodeType === 3) { const t = n.textContent!.trim().replace(/\s+/g, " "); if (!q || t.toLowerCase().includes(q)) out.push({ k: "text", d: d + 1, text: t }); }
        else if (n.nodeType === 1 && hit(n as Element)) walk(n as Element, d + 1);
      }
      out.push({ k: "close", el, d });
    };
    out.push({ k: "note", d: 0, text: "<html>" }, { k: "note", d: 1, text: `<head><title>${title}</title></head>` });
    walk(root, 1);
    out.push({ k: "note", d: 0, text: "</html>" });
    return out;
  });
  const tag = (el: Element) => (el === root ? "body" : el.tagName.toLowerCase());
  const attrs = (el: Element) => (el === root ? [] : [...el.attributes].filter((a) => !/^(data-lb|style)$/.test(a.name) || a.value).map((a) => [a.name, a.value.length > 46 ? a.value.slice(0, 44) + "…" : a.value]));
  function toggle(el: Element, d: number) { open.set(el, !isOpen(el, d)); tick++; }
  /** Opens every branch above the selected element, e.g. after picking it on the page. */
  $effect(() => {
    const s = sel;
    if (!s || !root?.contains(s)) return;
    untrack(() => { for (let p = s.parentElement; p && p !== root.parentElement; p = p.parentElement) open.set(p, true); tick++; });
    queueMicrotask(() => requestAnimationFrame(() => box?.querySelector(".sel")?.scrollIntoView({ block: "nearest" })));
  });
  function key(e: KeyboardEvent) {
    const list = rows.filter((r) => r.el && r.k !== "close"), i = list.findIndex((r) => r.el === sel);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); const n = list[Math.min(list.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))]; if (n?.el) onsel(n.el); }
    else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && sel) { e.preventDefault(); e.stopPropagation(); open.set(sel, e.key === "ArrowRight"); tick++; }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div class="dt" role="tree" aria-label={label} tabindex="0" bind:this={box} onkeydown={key} onpointerleave={() => onhover?.(null)}>
  {#each rows as r, i (i)}
    {#if r.k === "note"}<div class="r nt" style:padding-left="{18 + r.d * 14}px">{r.text}</div>
    {:else if r.k === "text"}<div class="r tx" style:padding-left="{18 + r.d * 14}px">"{r.text}"</div>
    {:else if r.k === "close"}<div class="r" style:padding-left="{18 + r.d * 14}px"><span class="p">&lt;/</span><span class="t">{tag(r.el!)}</span><span class="p">&gt;</span></div>
    {:else}
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <div class="r el" class:sel={sel === r.el} style:padding-left="{18 + r.d * 14}px" role="treeitem" tabindex="-1" aria-selected={sel === r.el} onclick={() => onsel(r.el!)} ondblclick={() => r.kids && toggle(r.el!, r.d)} onpointerenter={() => onhover?.(r.el!)}>
        {#if r.kids}<button class="ar" class:o={!r.tail} style:left="{3 + r.d * 14}px" onclick={(e) => { e.stopPropagation(); toggle(r.el!, r.d); }} aria-label={tag(r.el!)}></button>{/if}<span class="p">&lt;</span><span class="t">{tag(r.el!)}</span>{#each attrs(r.el!) as [n, v], j (j)}&nbsp;<span class="a">{n}</span><span class="p">="</span><span class="v">{v}</span><span class="p">"</span>{/each}<span class="p">&gt;</span>{#if r.text}<span class="x">{r.text}</span>{/if}{#if r.tail}<span class="p">…</span>{/if}{#if r.k === "line" && !VOID.has(r.el!.tagName) || r.tail}<span class="p">&lt;/</span><span class="t">{tag(r.el!)}</span><span class="p">&gt;</span>{/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .dt { height: 100%; overflow: auto; padding: 6px 0; outline: 0; background: var(--dt-bg, #fff); color: var(--dt-ink, #222); font: 12px/1.6 "DejaVu Sans Mono", ui-monospace, Menlo, "JetBrains Mono", monospace; user-select: text; }
  .r { position: relative; white-space: pre-wrap; overflow-wrap: anywhere; padding-right: 8px; }
  .el { cursor: default; } .el:hover { background: var(--dt-hover, rgba(127, 127, 127, .12)); }
  .el.sel { background: var(--dt-sel, #cfe3fb); }
  .nt { color: var(--dt-dim, #999); } .tx, .x { color: var(--dt-ink, #222); }
  .p { color: var(--dt-dim, #999); } .t { color: var(--dt-tag, #a1247b); } .a { color: var(--dt-attr, #8a5a00); } .v { color: var(--dt-val, #1a5fb4); }
  .ar { position: absolute; top: 2px; width: 15px; height: 15px; padding: 0; border: 0; background: none; cursor: pointer; }
  .ar::after { content: ""; position: absolute; left: 5px; top: 4px; border: 4px solid transparent; border-left-color: var(--dt-dim, #888); border-right: 0; transition: transform .1s; }
  .ar.o::after { transform: rotate(90deg); }
  @media (pointer: coarse) { .r { line-height: 2.2; } .ar { width: 26px; height: 26px; } }
</style>
