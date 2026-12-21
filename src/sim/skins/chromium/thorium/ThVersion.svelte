<!--
  thorium://version: Thorium's own version page (the mascot over the table, a THORIUM_VERSION.txt
  link) plus the build variants of the Windows release. Each x86 build is compiled for an
  instruction set; the simulated processor has AVX but no AVX2, so the AVX2 build fails to start,
  as docs/ABOUT_RELEASES.md says a build for an unsupported SIMD profile does.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import type { Cr } from "../kit.svelte";
  import { VARIANTS, CPU, missing } from "./flags";

  interface Props { cr: Cr; build: string; compact?: boolean; oninstall: (v: string) => void }
  let { cr, build, compact = false, oninstall }: Props = $props();
  const t = (ru: string, en: string) => cr.t(ru, en);
  let txt = $state(false);
  const cmd = $derived(["thorium", ...Object.entries(cr.flags).map(([k, v]) => `--${k}${v === "Enabled" ? "" : "=" + v}`)].join(" "));
</script>

<div class="tv" class:compact>
  <div class="in">
    <div class="head">
      <span class="lg" title={t("Талисман Thorium", "Thorium Mascot")}>{@html mark(cr.sim.b)}</span>
      <div>
        <h1>Thorium</h1>
        <p>{t("Сборка на основе проекта Chromium с открытым исходным кодом", "Made possible by the Chromium open source project")}</p>
        <p class="links"><button class="lk" onclick={() => (txt = !txt)} aria-expanded={txt}>THORIUM_VERSION.txt</button></p>
      </div>
    </div>
    {#if txt}
      <pre class="txt">Thorium {build} build
Platform: Windows x64 ({build})
Compiler: clang, ThinLTO, PGO, LLVM loop optimizations
Patches: docs/PATCHES.md</pre>
    {/if}
    <table>
      <tbody>
        <tr><th>Thorium</th><td>{t(`Официальная сборка (64-бит), вариант ${build}`, `Official Build (64-bit), ${build} variant`)}</td></tr>
        <tr><th>{t("ОС", "OS")}</th><td>Windows 11</td></tr>
        <tr><th>JavaScript</th><td>V8</td></tr>
        <tr><th>{t("Командная строка", "Command Line")}</th><td><code>{cmd}</code></td></tr>
        <tr><th>{t("Исполняемый файл", "Executable Path")}</th><td><code>C:\Users\User\AppData\Local\Thorium\Application\thorium.exe</code></td></tr>
        <tr><th>{t("Профиль", "Profile Path")}</th><td><code>C:\Users\User\AppData\Local\Thorium\User Data\Default</code></td></tr>
      </tbody>
    </table>

    <h2>{t("Варианты сборки", "Build variants")}</h2>
    <p class="mut">{t("Каждая сборка для x86 собрана под свой набор инструкций. Сборка для набора, которого нет у процессора, падает ещё до запуска браузера.", "Each x86 build is compiled for one instruction set. A build for a set the processor lacks fails before the browser starts.")}</p>
    <div class="cpu"><Icon name="cpu" size="20px" /><div><b>{t("Процессор этой симуляции", "This simulation's processor")}</b><small>{CPU.join(" · ")}</small><small>{t("Нет: AVX2, FMA, F16C, AVX-512", "Missing: AVX2, FMA, F16C, AVX-512")}</small></div></div>
    <div class="vars">
      {#each VARIANTS as v (v.id)}
        {@const miss = missing(v.id)}
        <div class="var" class:cur={v.id === build}>
          <div class="vn"><b>{v.id}</b>{#if v.id === build}<span class="tag">{t("Установлена", "Installed")}</span>{/if}</div>
          <small>{t("Нужно", "Needs")}: {v.needs.join(", ")}</small>
          <small class:bad={miss.length} class:ok={!miss.length}>{miss.length ? t(`Не запустится: нет ${miss.join(", ")}`, `Will not start: no ${miss.join(", ")}`) : t("Запустится на этом процессоре", "Runs on this processor")}</small>
          {#if v.id !== build}<button class="btn" onclick={() => oninstall(v.id)}>thorium_{v.id}_mini_installer.exe</button>{/if}
        </div>
      {/each}
    </div>
    <p class="mut small">{t("Сборки взяты из последнего выпуска Thorium для Windows с файлами (M138, февраль 2026). Набор инструкций процессора здесь выдуман для симуляции.", "Builds from the latest Thorium for Windows release with files (M138, February 2026). The processor's instruction set is made up for this simulation.")}</p>
  </div>
</div>

<style>
  .tv { position: absolute; inset: 0; overflow: auto; background: var(--ip-bg, #f8fafd); color: var(--ip-ink, #1f1f1f); font: 13px/1.45 var(--cr-font, system-ui); }
  .in { max-width: 760px; margin: 0 auto; padding: 24px 24px 48px; box-sizing: border-box; }
  .head { display: flex; align-items: center; gap: 18px; margin-bottom: 14px; }
  .lg :global(.mk) { --s: 72px; }
  h1 { margin: 0; font: 400 26px/1.2 var(--cr-font, system-ui); }
  h2 { margin: 26px 0 6px; font: 500 16px/1.3 var(--cr-font, system-ui); }
  .head p { margin: 2px 0 0; color: var(--ip-muted, #5e5e5e); }
  .lk { border: 0; padding: 0; background: none; color: var(--ip-accent, #0b57d0); font: inherit; text-decoration: underline; cursor: pointer; min-height: 24px; }
  .txt { margin: 0 0 14px; padding: 10px 14px; border-radius: 8px; background: var(--ip-card, #fff); box-shadow: 0 0 0 1px var(--ip-line, #e3e3e3); font: 12px/1.5 ui-monospace, Menlo, Consolas, monospace; white-space: pre-wrap; }
  table { border-collapse: collapse; width: 100%; }
  th { text-align: left; vertical-align: top; padding: 6px 16px 6px 0; white-space: nowrap; font-weight: 600; width: 1%; }
  td { padding: 6px 0; word-break: break-all; }
  code { font: 12px/1.4 ui-monospace, Menlo, Consolas, monospace; }
  .mut { color: var(--ip-muted, #5e5e5e); margin: 0 0 12px; }
  .small { font-size: 12px; margin-top: 14px; }
  .cpu { display: flex; gap: 12px; align-items: flex-start; padding: 12px 14px; border-radius: 12px; background: var(--ip-card, #fff); box-shadow: 0 0 0 1px var(--ip-line, #e3e3e3); }
  .cpu div, .var { display: grid; gap: 2px; }
  .cpu small, .var small { color: var(--ip-muted, #5e5e5e); }
  .vars { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; margin-top: 10px; }
  .var { padding: 12px 14px; border-radius: 12px; background: var(--ip-card, #fff); box-shadow: 0 0 0 1px var(--ip-line, #e3e3e3); align-content: start; }
  .var.cur { box-shadow: 0 0 0 2px var(--ip-accent, #0b57d0); }
  .vn { display: flex; align-items: center; gap: 8px; font-size: 15px; }
  .tag { font-size: 11px; padding: 2px 8px; border-radius: 10px; background: var(--ip-nav-hi, #d3e3fd); color: var(--ip-nav-ink, #041e49); }
  .var small.bad { color: #c5221f; } .var small.ok { color: #188038; }
  :global(.dark) .var small.bad { color: #f28b82; } :global(.dark) .var small.ok { color: #81c995; }
  .btn { margin-top: 8px; min-height: 32px; padding: 0 10px; border: 0; border-radius: 16px; background: var(--ip-accent, #0b57d0); color: var(--ip-on-accent, #fff); font: 500 11.5px/1.2 var(--cr-font, system-ui); cursor: default; word-break: break-all; }
  .compact .in { padding: 16px 12px 40px; }
  .compact .head { gap: 12px; } .compact .lg :global(.mk) { --s: 52px; }
  @media (pointer: coarse) { .btn { min-height: 40px; } .lk { min-height: 40px; } }
</style>
