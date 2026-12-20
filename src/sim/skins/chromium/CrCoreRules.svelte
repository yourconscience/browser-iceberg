<!-- Settings: which engine opens which site. Rules can be added, flipped, removed, exported and imported. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "./kit.svelte";
  import { IE_VERSIONS, DEFAULT_RULES, type Cores, type Rule } from "./core.svelte";
  let { cr, core, query = "" }: { cr: Cr; core: Cores; query?: string } = $props();
  const t = (ru: string, en: string) => cr.t(ru, en);
  let host = $state("");
  let kind = $state<"ie" | "blink">("ie");
  const show = $derived(!query || "движок ядро совместимость engine core kernel compatibility ie".includes(query.toLowerCase()));
  function add() {
    const h = host.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split("/")[0];
    if (!h) return;
    core.setRules([...core.rules.filter((r) => r.host !== h), { host: h, core: kind }]);
    host = "";
  }
  function exportRules() {
    const text = core.rules.map((r) => `${r.host} = ${r.core}`).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = "engine-rules.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    cr.addDownload({ name: "engine-rules.txt", url: "about:settings", size: `${text.length} B`, kind: "html" });
    cr.flash(t("Правила сохранены в файл", "Rules saved to a file"));
  }
  function importRules() {
    cr.sim.prompt(t("Правила через запятую, например: news.ice = ie", "Rules separated by commas, e.g. news.ice = ie"), core.rules.map((r) => `${r.host} = ${r.core}`).join(", "), (v) => {
      const list = v.split(/[,\n]/).map((x) => x.split("=").map((y) => y.trim().toLowerCase())).filter((x) => x[0] && (x[1] === "ie" || x[1] === "blink")).map(([h, c]) => ({ host: h, core: c }) as Rule);
      core.setRules(list);
      cr.flash(t(`Правил загружено: ${list.length}`, `Rules loaded: ${list.length}`));
    }, { title: t("Импорт правил", "Import rules") });
  }
</script>

{#if show}
  <section id="crs-cores">
    <h2>{t("Движки", "Engines")}</h2>
    <div class="cd">
      <label class="rw"><span><b>{t("Выбирать движок автоматически", "Pick the engine automatically")}</b><small>{t("Старые сайты сами откроются в режиме совместимости", "Old sites open in compatibility mode by themselves")}</small></span><input type="checkbox" class="sw" checked={core.auto} onchange={() => core.setAuto(!core.auto)} /></label>
      <label class="rw"><span><b>{t("Версия IE в режиме совместимости", "IE version in compatibility mode")}</b></span><select value={String(core.ie)} onchange={(e) => core.setIe(+(e.target as HTMLSelectElement).value)}>{#each IE_VERSIONS as v (v)}<option value={String(v)}>IE {v}</option>{/each}</select></label>
      <div class="tb"><table><thead><tr><th>{t("Сайт", "Site")}</th><th>{t("Движок", "Engine")}</th><th></th></tr></thead><tbody>
        {#each core.rules as r (r.host)}<tr><td>{r.host}{#if DEFAULT_RULES.some((d) => d.host === r.host)}<small>{t("встроенное", "built-in")}</small>{/if}</td><td><select value={r.core} aria-label={t(`Движок для ${r.host}`, `Engine for ${r.host}`)} onchange={(e) => core.setRules(core.rules.map((x) => (x.host === r.host ? { ...x, core: (e.target as HTMLSelectElement).value as "ie" | "blink" } : x)))}><option value="blink">Blink</option><option value="ie">IE</option></select></td><td><button onclick={() => core.setRules(core.rules.filter((x) => x.host !== r.host))} aria-label={t(`Удалить правило ${r.host}`, `Delete rule ${r.host}`)}><Icon name="trash" size="16px" /></button></td></tr>
        {:else}<tr><td colspan="3" class="no">{t("Правил нет: всё открывается в Blink", "No rules: everything opens in Blink")}</td></tr>{/each}
      </tbody></table></div>
      <form class="rw" onsubmit={(e) => { e.preventDefault(); add(); }}><input class="tx" bind:value={host} placeholder="news.ice" aria-label={t("Сайт", "Site")} spellcheck="false" /><select bind:value={kind} aria-label={t("Движок", "Engine")}><option value="ie">IE</option><option value="blink">Blink</option></select><button class="pri" disabled={!host.trim()}>{t("Добавить", "Add")}</button></form>
      <div class="rw"><button class="pl" onclick={importRules}><Icon name="upload-simple" size="16px" />{t("Импорт", "Import")}</button><button class="pl" onclick={exportRules}><Icon name="download-simple" size="16px" />{t("Экспорт", "Export")}</button><button class="pl" onclick={() => { core.setRules(DEFAULT_RULES); cr.flash(t("Встроенные правила восстановлены", "Built-in rules restored")); }}><Icon name="arrow-counter-clockwise" size="16px" />{t("По умолчанию", "Restore defaults")}</button></div>
    </div>
  </section>
{/if}

<style>
  section { margin: 0 0 22px; } h2 { margin: 14px 0 10px; font: 400 16px/1.3 var(--cr-font, system-ui); }
  .cd { border-radius: 12px; background: var(--ip-card, #fff); box-shadow: var(--ip-shadow, 0 1px 3px rgba(0, 0, 0, .15)); } .rw { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 8px 20px; border-top: 1px solid var(--ip-line, #eee); flex-wrap: wrap; } .cd > :first-child { border-top: 0; } .rw span { flex: 1; display: grid; gap: 2px; } .rw b { font-weight: 500; font-size: 14px; } small { color: var(--ip-muted, #777); margin-left: 0; } td small { margin-left: 8px; }
  .tb { padding: 4px 20px 10px; border-top: 1px solid var(--ip-line, #eee); } table { width: 100%; border-collapse: collapse; } th { padding: 8px 0; text-align: left; font-weight: 500; color: var(--ip-muted, #777); } td { padding: 5px 0; border-top: 1px solid var(--ip-line, #eee); } td:last-child { text-align: right; width: 40px; } .no { color: var(--ip-muted, #777); text-align: center !important; padding: 14px; }
  select, .tx { height: 32px; padding: 0 8px; border: 1px solid var(--ip-line, #ccc); border-radius: 8px; background: var(--ip-card, #fff); color: inherit; font: inherit; } .tx { flex: 1; min-width: 120px; outline: 0; } .tx:focus { border-color: var(--ip-accent, #1e6fff); }
  button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 32px; height: 32px; padding: 0 8px; border: 0; border-radius: 8px; background: transparent; color: inherit; font: inherit; cursor: default; } button:hover:not(:disabled) { background: var(--ip-hover, rgba(0, 0, 0, .06)); } .pri { padding: 0 18px; background: var(--ip-accent, #1e6fff) !important; color: var(--ip-on-accent, #fff); } .pri:disabled { opacity: .45; } .pl { padding: 0 12px; color: var(--ip-accent, #1e6fff); }
  .sw { appearance: none; -webkit-appearance: none; width: 38px; height: 22px; margin: 0; border-radius: 11px; background: var(--cr-sep, #bbb); position: relative; transition: background .15s; } .sw::after { content: ""; position: absolute; left: 3px; top: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: left .15s; } .sw:checked { background: var(--ip-accent, #1e6fff); } .sw:checked::after { left: 19px; }
</style>
