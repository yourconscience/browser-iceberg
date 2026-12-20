<!--
  Google Chrome (2026, Material 3 refresh) and the plain Chromium forks that share its window:
  ungoogled-chromium (no Google services, project flags, .crx drop-in) and Supermium (Chromium on
  Windows 7 with Aero glass and its own tab options). Per-fork differences live in forks.ts.
-->
<script lang="ts">
  import "./cr.css";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { Cr, FONT_WIN, FONT_GNOME, FONT_MAC } from "./kit.svelte";
  import { FORKS } from "./forks";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrNtp from "./CrNtp.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const id = b.id in FORKS ? b.id : "chrome";
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";
  // svelte-ignore state_referenced_locally
  const cr = new Cr(sim, FORKS[id]);
  (window as any).__cr = cr;
  // svelte-ignore state_referenced_locally
  const desk = b.sim.desk;
  const frame = desk === "win7" ? "win7" : desk === "linux" ? "gnome" : desk === "macos" ? "mac" : "win11";
  const font = frame === "gnome" ? FONT_GNOME : frame === "mac" ? FONT_MAC : FONT_WIN;
  const os = id === "supermium" ? "Windows 7 Service Pack 1 (Build 7601)" : id === "ungoogled" ? "Linux" : "Windows 11";

  // Supermium's tab options and its forced dark UI.
  const tabOpt = $derived(cr.flags["supermium-tab-options"] ?? "Default");
  const shape = $derived(
    id !== "supermium" ? "chrome"
      : cr.flags["transparent-tabs"] === "Enabled" ? "trans"
      : cr.flags["override-tab-outline-default"] === "Enabled" ? "outline"
      : tabOpt === "v60 Tabs" ? "trap" : tabOpt === "Rectangular Tabs" ? "flat" : "chrome",
  );
  const dark = $derived(id === "supermium" ? cr.flags["force-dark-mode"] === "Enabled" || cr.dark : cr.dark);
  const gdi = $derived(cr.flags["force-gdi"] === "Enabled");
  const compactUi = $derived(cr.flags["compact-ui"] === "Enabled");
  const t = (ru: string, en: string) => cr.t(ru, en);

  function menu() {
    return cr.appMenu({
      extra: [],
      help: [
        { label: t(`О браузере ${cr.cfg.product}`, `About ${cr.cfg.product}`), act: () => cr.open("help") },
        ...(id !== "chrome" ? [{ label: "chrome://version", act: () => cr.open("version") }] : []),
        { label: t("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/" + b.id) },
        { label: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
      ],
    });
  }
</script>

<div class="chr f-{id}" class:dark class:gdi class:cui={compactUi} class:v109={id === "supermium" && tabOpt === "Default"} style:--cr-font={gdi ? `Tahoma, "Segoe UI", ${font}` : font}>
  {#if compact}
    <CrPhone {cr} menu={undefined} home={cr.set.homeBtn} os={os} aboutNote={id === "ungoogled" ? "ungoogled-chromium" : undefined}>
      {#snippet ntp()}<CrNtp {cr} search={id !== "ungoogled"} customize={false} />{/snippet}
    </CrPhone>
  {:else}
    <CrWindow {cr} {frame} {shape} {menu} tabSearch={id === "supermium" ? "right" : "left"} avatar={true} {os}
      aboutNote={id === "ungoogled" ? "ungoogled-chromium" : id === "supermium" ? t("Работает на Windows XP, Vista, 7 и новее", "Runs on Windows XP, Vista, 7 and newer") : undefined}>
      {#snippet ntp()}<CrNtp {cr} search={id !== "ungoogled"} />{/snippet}
    </CrWindow>
  {/if}
</div>

<style>
  .chr { position: relative; width: 100%; height: 100%;
    --cr-frame: #e2e6eb; --cr-frame-ink: #1f1f1f; --cr-tool: #fff; --cr-ink: #1f1f1f; --cr-icon: #474747; --cr-muted: #5e5e5e;
    --cr-omni: #e9eef6; --cr-omni-hover: #dfe5ee; --cr-omni-focus: #fff; --cr-accent: #0b57d0; --cr-on-accent: #fff;
    --cr-sep: #aeb4bc; --cr-sep-soft: #dfe1e5; --cr-hover: rgba(31, 31, 31, .08); --cr-tab-hover: rgba(255, 255, 255, .6); --cr-frame-hover: rgba(31, 31, 31, .08);
    --cr-menu-bg: #fff; --cr-menu-ink: #1f1f1f; --cr-menu-hi: rgba(31, 31, 31, .08); --cr-menu-sep: #e3e3e3; --cr-menu-muted: #5e5e5e;
    --cr-cap-hover: rgba(0, 0, 0, .06); --cr-chip: rgba(31, 31, 31, .06); --cr-status-bg: #fff;
    --ip-bg: #f8fafd; --ip-card: #fff; --ip-ink: #1f1f1f; --ip-muted: #5e5e5e; --ip-line: #e3e3e3; --ip-field: #e9eef6; --ip-accent: #0b57d0; --ip-nav-hi: #d3e3fd; --ip-nav-ink: #041e49; --ip-hover: rgba(31, 31, 31, .06);
    --strip-h: 41px; --tab-h: 34px; --tool-h: 46px; }
  .chr.dark { --cr-frame: #202124; --cr-frame-ink: #e3e3e3; --cr-tool: #35363a; --cr-ink: #e3e3e3; --cr-icon: #c4c7c5; --cr-muted: #9aa0a6;
    --cr-omni: #202124; --cr-omni-hover: #292a2d; --cr-omni-focus: #202124; --cr-accent: #a8c7fa; --cr-on-accent: #062e6f;
    --cr-sep: #5f6368; --cr-sep-soft: #3c4043; --cr-hover: rgba(255, 255, 255, .1); --cr-tab-hover: rgba(255, 255, 255, .07); --cr-frame-hover: rgba(255, 255, 255, .1);
    --cr-menu-bg: #292a2d; --cr-menu-ink: #e3e3e3; --cr-menu-hi: rgba(255, 255, 255, .1); --cr-menu-sep: #3c4043; --cr-menu-muted: #9aa0a6;
    --cr-cap-hover: rgba(255, 255, 255, .08); --cr-chip: rgba(255, 255, 255, .08); --cr-status-bg: #35363a; --cr-status-ink: #e3e3e3; --cr-spin: #a8c7fa;
    --ip-bg: #202124; --ip-card: #292a2d; --ip-ink: #e3e3e3; --ip-muted: #9aa0a6; --ip-line: #3c4043; --ip-field: #303134; --ip-accent: #a8c7fa; --ip-on-accent: #062e6f;
    --ip-nav-hi: #004a77; --ip-nav-ink: #c2e7ff; --ip-hover: rgba(255, 255, 255, .06); --ip-tg-off: transparent; --ip-tg-ring: #8e918f; --ip-ok: #6dd58c;
    --ntp-tile: #303134; --ntp-box: #303134; --cr-note-bg: #e3e3e3; --cr-note-ink: #1f1f1f; }

  /* ungoogled-chromium on GNOME: the same window with GNOME's window buttons */
  .f-ungoogled { --strip-h: 42px; }
  .f-ungoogled :global(.caps.gnome) { --cr-cap-bg: rgba(0, 0, 0, .07); }
  .f-ungoogled.dark :global(.caps.gnome) { --cr-cap-bg: rgba(255, 255, 255, .1); }

  /* Supermium on Windows 7: Aero glass frame, v109 (2018-2022) look by default */
  .f-supermium { --cr-frame: linear-gradient(180deg, #b8d0ec 0%, #a5c2e6 40%, #b5cdea 100%); --cr-frame-ink: #1b1b1b; --cr-omni: #f1f3f4; --cr-omni-hover: #e8eaed;
    --cr-icon: #5f6368; --cr-ink: #202124; --cr-accent: #1a73e8; --cr-tab-hover: rgba(255, 255, 255, .45); --cr-sep: rgba(60, 80, 110, .45); --cr-tab-off: rgba(220, 232, 247, .7);
    --cr-tab-off-in: rgba(225, 236, 250, .8); --cr-tab-line: rgba(40, 60, 90, .45); --strip-h: 36px; --tab-h: 30px; --tool-h: 40px; --omni-h: 30px; --omni-r: 15px; --ip-accent: #1a73e8; }
  .f-supermium.dark { --cr-frame: linear-gradient(180deg, #2b3e57 0%, #22344b 100%); --cr-frame-ink: #e8eaed; --cr-tab-off: rgba(60, 64, 67, .7); --cr-tab-off-in: rgba(53, 54, 58, .8); --cr-tab-line: rgba(0, 0, 0, .5); --cr-accent: #8ab4f8; }
  .f-supermium :global(.crw) { background: var(--cr-frame); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .6); }
  .f-supermium :global(.top) { position: relative; }
  .f-supermium :global(.top)::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(105deg, transparent 0 18%, rgba(255, 255, 255, .22) 19% 21%, transparent 22% 48%, rgba(255, 255, 255, .16) 49% 52%, transparent 53%); }
  .f-supermium.v109 :global(.shape-chrome .tab .bg) { border-radius: 8px 8px 0 0; }
  .f-supermium.v109 :global(.shape-chrome .tab.on .bg::before) { left: -8px; width: 8px; height: 8px; background: radial-gradient(circle at 0 0, transparent 7.5px, var(--cr-tool) 8px); }
  .f-supermium.v109 :global(.shape-chrome .tab.on .bg::after) { right: -8px; width: 8px; height: 8px; background: radial-gradient(circle at 100% 0, transparent 7.5px, var(--cr-tool) 8px); }
  .f-supermium.v109 :global(.shape-chrome .tab:not(.on):hover .bg) { inset: 0; border-radius: 8px 8px 0 0; }
  .f-supermium :global(.omni.focus) { --omni-ring: 0 0 0 2px var(--cr-accent); }
  .cui { --strip-h: 32px; --tab-h: 26px; --tool-h: 34px; --omni-h: 26px; --bar-h: 26px; }
  .gdi { -webkit-font-smoothing: none; font-smooth: never; }
</style>
