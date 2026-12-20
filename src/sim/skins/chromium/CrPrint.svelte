<!--
  Chrome's print preview: the page laid out on paper, destination, layout, colour, headers and
  footers. "Save as PDF" adds the file to Downloads; printing sends it to the printer.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "./kit.svelte";
  import { simDate } from "./kit.svelte";

  let { cr, printer }: { cr: Cr; printer?: string } = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  let dest = $state("pdf");
  let land = $state(false);
  let bw = $state(false);
  let hf = $state(true);
  let more = $state(false);
  let paper = $state<"a4" | "letter">("a4");
  let sheet = $state<HTMLDivElement>();
  let sheets = $state(1);

  const caps = $derived(sim.caps);
  const classes = $derived(["pr", "ua-modern", ...Object.keys(caps).filter((k) => caps[k] && k !== "dark").map((k) => "f-" + k)].join(" "));
  const W = $derived(land ? (paper === "a4" ? 1123 : 1056) : paper === "a4" ? 794 : 816);
  const H = $derived(land ? (paper === "a4" ? 794 : 816) : paper === "a4" ? 1123 : 1056);
  const S = $derived(Math.min(320 / W, 440 / H));
  $effect(() => {
    W; H; hf;
    queueMicrotask(() => { const c = sheet?.querySelector<HTMLElement>(".pv"); if (c) sheets = Math.max(1, Math.ceil(c.scrollHeight / (H - (hf ? 80 : 40)))); });
  });
  const when = $derived(simDate(Date.now(), sim.year).toLocaleString(cr.ru ? "ru-RU" : "en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }));
  function go() {
    cr.printing = false;
    if (dest === "pdf") cr.savePdf();
    else cr.flash(t(`Отправлено на принтер: ${sheets} стр.`, `Sent to the printer: ${sheets} ${sheets === 1 ? "page" : "pages"}`));
  }
</script>

<div class="scrim" role="dialog" aria-modal="true" aria-label={t("Печать", "Print")}>
  <div class="pp" class:bw>
    <div class="prev">
      {#each Array(Math.min(sheets, 3)) as _, k (k)}
        <div class="paper" style:width="{W * S}px" style:height="{H * S}px">
          <div class="inner" bind:this={sheet} style:width="{W}px" style:height="{H}px" style:transform="scale({S})">
            {#if hf}<div class="hd"><span>{when}</span><span>{sim.tab?.title}</span></div>{/if}
            <div class="pv" style:top="{-(k * (H - (hf ? 80 : 40)))}px"><div class={classes}>{@html sim.page?.html ?? ""}</div></div>
            {#if hf}<div class="ft"><span>http://{sim.url}</span><span>{k + 1}/{sheets}</span></div>{/if}
          </div>
        </div>
      {/each}
    </div>
    <div class="side">
      <div class="head"><h2>{t("Печать", "Print")}</h2><span>{t(`Листов бумаги: ${sheets}`, `${sheets} ${sheets === 1 ? "sheet" : "sheets"} of paper`)}</span></div>
      <label class="row"><span>{t("Принтер", "Destination")}</span>
        <select bind:value={dest}><option value="pdf">{t("Сохранить как PDF", "Save as PDF")}</option><option value="hp">{printer ?? t("Принтер в кабинете", "Office printer")}</option></select></label>
      <label class="row"><span>{t("Страницы", "Pages")}</span><select><option>{t("Все", "All")}</option></select></label>
      <label class="row"><span>{t("Макет", "Layout")}</span>
        <select value={land ? "l" : "p"} onchange={(e) => (land = (e.target as HTMLSelectElement).value === "l")}><option value="p">{t("Книжная", "Portrait")}</option><option value="l">{t("Альбомная", "Landscape")}</option></select></label>
      {#if dest !== "pdf"}
        <label class="row"><span>{t("Цвет", "Colour")}</span>
          <select value={bw ? "bw" : "c"} onchange={(e) => (bw = (e.target as HTMLSelectElement).value === "bw")}><option value="c">{t("Цветная", "Colour")}</option><option value="bw">{t("Чёрно-белая", "Black and white")}</option></select></label>
      {/if}
      <button class="more" onclick={() => (more = !more)} aria-expanded={more}>{t("Другие настройки", "More settings")}<Icon name={more ? "caret-up" : "caret-down"} size="16px" /></button>
      {#if more}
        <label class="row"><span>{t("Размер бумаги", "Paper size")}</span>
          <select bind:value={paper}><option value="a4">A4</option><option value="letter">Letter</option></select></label>
        <label class="ck"><input type="checkbox" bind:checked={hf} />{t("Верхние и нижние колонтитулы", "Headers and footers")}</label>
      {/if}
      <div class="foot">
        <button class="pri" onclick={go}>{dest === "pdf" ? t("Сохранить", "Save") : t("Печать", "Print")}</button>
        <button class="sec" onclick={() => (cr.printing = false)}>{t("Отмена", "Cancel")}</button>
      </div>
    </div>
  </div>
</div>

<style>
  .scrim { position: absolute; inset: 0; z-index: 80; display: grid; place-items: center; background: rgba(0, 0, 0, .45); padding: 16px; }
  .pp { width: min(980px, 100%); height: min(640px, 100%); display: flex; border-radius: 12px; overflow: hidden; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f); box-shadow: 0 24px 60px -12px rgba(0, 0, 0, .5); font: 13px/1.3 var(--cr-font, system-ui); }
  .prev { flex: 1; min-width: 0; overflow: auto; background: #525659; display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 24px; }
  .paper { flex: none; background: #fff; box-shadow: 0 2px 8px rgba(0, 0, 0, .5); overflow: hidden; position: relative; }
  .inner { position: absolute; left: 0; top: 0; transform-origin: 0 0; overflow: hidden; background: #fff; color: #000; }
  .pv { position: absolute; left: 40px; right: 40px; }
  .hd, .ft { position: absolute; left: 24px; right: 24px; display: flex; justify-content: space-between; font: 11px/1 Arial, sans-serif; color: #333; z-index: 2; background: #fff; padding: 12px 0; }
  .hd { top: 0; } .ft { bottom: 0; }
  .hd ~ .pv { margin-top: 40px; }
  .pv :global(.pr) { background: #fff !important; color: #000; min-height: 0; }
  .bw .paper { filter: grayscale(1); }
  .side { width: 300px; flex: none; display: flex; flex-direction: column; border-left: 1px solid var(--cr-menu-sep, #e3e3e3); }
  .head { padding: 18px 20px 12px; display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  h2 { margin: 0; font: 400 20px/1.2 var(--cr-font, system-ui); }
  .head span { color: var(--cr-muted, #5e5e5e); }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 20px; }
  select { width: 160px; height: 32px; border: 1px solid var(--cr-sep-soft, #c4c7c5); border-radius: 6px; background: var(--cr-menu-bg, #fff); color: inherit; font: inherit; padding: 0 6px; }
  .more { display: flex; align-items: center; justify-content: space-between; margin: 8px 12px; padding: 8px; border: 0; background: transparent; color: inherit; font: 500 13px/1 var(--cr-font, system-ui); border-top: 1px solid var(--cr-menu-sep, #e3e3e3); cursor: default; }
  .ck { display: flex; align-items: center; gap: 10px; padding: 8px 20px; }
  .ck input { accent-color: var(--cr-accent, #0b57d0); }
  .foot { margin-top: auto; display: flex; justify-content: flex-end; gap: 8px; padding: 16px 20px; flex-direction: row-reverse; }
  .foot button { height: 34px; padding: 0 18px; border-radius: 17px; font: 500 13px/1 var(--cr-font, system-ui); cursor: default; }
  .pri { border: 0; background: var(--cr-accent, #0b57d0); color: #fff; }
  .sec { border: 1px solid var(--cr-sep-soft, #c4c7c5); background: transparent; color: var(--cr-accent, #0b57d0); }
  @container (max-width: 640px) { .pp { flex-direction: column; } .side { width: auto; border-left: 0; } .prev { min-height: 200px; } }
  @media (max-width: 700px) { .pp { flex-direction: column; } .side { width: auto; border-left: 0; overflow: auto; } .prev { max-height: 42%; } }
</style>
