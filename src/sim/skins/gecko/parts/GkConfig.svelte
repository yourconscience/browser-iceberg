<!--
  about:config. Modern Firefox: the warning page, search, toggles, edit, reset, add. Pale Moon and
  Basilisk: the old tree with Preference Name, Status, Type and Value columns and a context menu.
  Every pref listed is read by the simulation (see prefDefaults and the readers of gk.pref).
-->
<script lang="ts">
  import type { Gk, PV } from "../gecko.svelte";
  import GkIcon from "./GkIcon.svelte";
  let { gk }: { gk: Gk } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  // svelte-ignore state_referenced_locally
  const classic = gk.brand.kind === "palemoon" || gk.brand.kind === "basilisk";

  let ask = $state(true);
  let q = $state("");
  let onlyMod = $state(false);
  let edit = $state<{ k: string; v: string } | null>(null);
  let addType = $state<"boolean" | "number" | "string">("boolean");
  let sel = $state<string | null>(null);
  let sort = $state<{ by: "k" | "s" | "t" | "v"; d: 1 | -1 }>({ by: "k", d: 1 });

  const isMod = (k: string) => !(k in gk.defaults) || gk.prefs[k] !== gk.defaults[k];
  const typeOf = (v: PV) => (typeof v === "boolean" ? T("логическое", "boolean") : typeof v === "number" ? T("целое", "integer") : T("строка", "string"));
  const rows = $derived.by(() => {
    const s = q.trim().toLowerCase();
    const list = Object.keys(gk.prefs).filter((k) => (!s || k.toLowerCase().includes(s) || (classic && String(gk.prefs[k]).toLowerCase().includes(s))) && (!onlyMod || isMod(k)));
    const val = (k: string) => (sort.by === "k" ? k : sort.by === "s" ? (isMod(k) ? "1" : "0") : sort.by === "t" ? typeof gk.prefs[k] : String(gk.prefs[k]));
    return list.sort((a, b) => sort.d * val(a).localeCompare(val(b)) || a.localeCompare(b));
  });
  const fresh = $derived(q.trim() && !/\s/.test(q.trim()) && !(q.trim() in gk.prefs) ? q.trim() : "");

  function enter() { if (!ask) { gk.configWarn = false; sim.setState("gk.configWarn", false); } shown = true; }
  // svelte-ignore state_referenced_locally
  let shown = $state(!gk.configWarn);
  function change(k: string) {
    const v = gk.prefs[k];
    if (typeof v === "boolean") { gk.setPref(k, !v); return; }
    if (classic) {
      sim.prompt(k, String(v), (s) => save(k, s), { title: typeof v === "number" ? T("Введите целое значение", "Enter integer value") : T("Введите строковое значение", "Enter string value") });
      return;
    }
    edit = { k, v: String(v) };
  }
  function save(k: string, s: string) {
    const was = gk.prefs[k];
    if (typeof was === "number") { const n = Number(s); if (Number.isFinite(n)) gk.setPref(k, Math.trunc(n)); } else gk.setPref(k, s);
    edit = null;
  }
  function add() {
    if (!fresh) return;
    const k = fresh;
    gk.setPref(k, addType === "boolean" ? true : addType === "number" ? 0 : "");
    if (addType !== "boolean") edit = { k, v: String(gk.prefs[k]) };
  }
  function rowMenu(e: MouseEvent, k: string) {
    sel = k;
    gk.openMenu(e, [
      { label: T("Копировать", "Copy"), act: () => copy(`${k};${gk.prefs[k]}`) },
      { label: T("Копировать имя", "Copy Name"), act: () => copy(k) },
      { label: T("Копировать значение", "Copy Value"), act: () => copy(String(gk.prefs[k])) },
      { sep: true },
      { label: typeof gk.prefs[k] === "boolean" ? T("Переключить", "Toggle") : T("Изменить", "Modify"), act: () => change(k) },
      { label: T("Сбросить", "Reset"), disabled: !isMod(k), act: () => gk.resetPref(k) },
    ]);
  }
  function copy(s: string) { navigator.clipboard?.writeText(s).catch(() => {}); gk.say(T("Скопировано: ", "Copied: ") + s); }
  function by(c: typeof sort.by) { sort = { by: c, d: sort.by === c ? (-sort.d as 1 | -1) : 1 }; }
</script>

{#if !shown}
  <div class="gk-ic cf-warn" class:old={classic}>
    <div class="cw">
      <span class="wi"><GkIcon n="warning" size="64px" /></span>
      <div>
        <h1>{classic ? (gk.brand.kind === "palemoon" ? T("Здесь водятся драконы!", "Here be dragons!") : T("Будьте осторожны, а то лишитесь гарантии!", "This might void your warranty!")) : T("Продолжайте с осторожностью", "Proceed with Caution")}</h1>
        <p>{classic ? T(`Изменение этих дополнительных настроек может ухудшить стабильность, безопасность и быстродействие. Продолжайте, только если понимаете, что делаете.`, "Changing these advanced settings can be harmful to the stability, security, and performance of this application. You should only continue if you are sure of what you are doing.") : T(`Изменение расширенных настроек может повлиять на быстродействие или безопасность ${gk.brand.name}.`, `Changing advanced configuration preferences can impact ${gk.brand.name} performance or security.`)}</p>
        <label><input type="checkbox" bind:checked={ask} /> {classic ? T("Показывать это предупреждение в следующий раз", "Show this warning next time") : T("Предупреждать меня при попытке открыть эти настройки", "Warn me when I attempt to access these preferences")}</label>
        <button class="ic-btn primary" onclick={enter}>{classic ? T("Я обещаю быть осторожным!", "I promise to be careful!") : T("Принять риск и продолжить", "Accept the Risk and Continue")}</button>
      </div>
    </div>
  </div>
{:else if classic}
  <div class="gk-ic old-cf">
    <label class="of"><span>{T("Поиск:", "Search:")}</span><input bind:value={q} spellcheck="false" aria-label={T("Поиск", "Search")} /></label>
    <div class="tree" role="grid">
      <div class="tr hd" role="row">
        <button onclick={() => by("k")}>{T("Имя настройки", "Preference Name")}{sort.by === "k" ? (sort.d > 0 ? " ▴" : " ▾") : ""}</button>
        <button onclick={() => by("s")}>{T("Состояние", "Status")}{sort.by === "s" ? (sort.d > 0 ? " ▴" : " ▾") : ""}</button>
        <button onclick={() => by("t")}>{T("Тип", "Type")}{sort.by === "t" ? (sort.d > 0 ? " ▴" : " ▾") : ""}</button>
        <button onclick={() => by("v")}>{T("Значение", "Value")}{sort.by === "v" ? (sort.d > 0 ? " ▴" : " ▾") : ""}</button>
      </div>
      <div class="tb">
        {#each rows as k (k)}
          <div class="tr" class:mod={isMod(k)} class:sel={sel === k} role="row" tabindex="0" onclick={() => (sel = k)} ondblclick={() => change(k)} oncontextmenu={(e) => { e.stopPropagation(); rowMenu(e, k); }} onkeydown={(e) => { if (e.key === "Enter") change(k); }}>
            <span>{k}</span><span>{isMod(k) ? T("изменено", "user set") : T("по умолчанию", "default")}</span><span>{typeOf(gk.prefs[k])}</span><span>{String(gk.prefs[k])}</span>
          </div>
        {/each}
      </div>
    </div>
    <div class="obar">
      <span>{sel ?? T("Двойной щелчок по строке меняет значение.", "Double-click a row to change its value.")}</span>
      <button class="ic-btn small" disabled={!sel} onclick={() => sel && change(sel)}>{sel && typeof gk.prefs[sel] === "boolean" ? T("Переключить", "Toggle") : T("Изменить", "Modify")}</button>
      <button class="ic-btn small" disabled={!sel || !isMod(sel)} onclick={() => sel && gk.resetPref(sel)}>{T("Сбросить", "Reset")}</button>
    </div>
  </div>
{:else}
  <div class="gk-ic cf">
    <div class="cf-top">
      <!-- svelte-ignore a11y_autofocus -->
      <label class="cf-q"><GkIcon n="magnifying-glass" /><input bind:value={q} autofocus={!gk.compact} spellcheck="false" placeholder={T("Искать настройку по имени", "Search preference name")} aria-label={T("Искать настройку по имени", "Search preference name")} /></label>
      <label class="cf-m"><input type="checkbox" bind:checked={onlyMod} /> {T("Показывать только изменённые", "Show only modified preferences")}</label>
    </div>
    <table>
      <tbody>
        {#each rows as k (k)}
          {@const v = gk.prefs[k]}
          <tr class:mod={isMod(k)}>
            <th scope="row">{k}</th>
            <td>
              {#if edit?.k === k}
                <form onsubmit={(e) => { e.preventDefault(); save(k, edit!.v); }}>
                  <!-- svelte-ignore a11y_autofocus -->
                  <input class="ic-field" autofocus type={typeof v === "number" ? "number" : "text"} bind:value={() => edit!.v, (x) => (edit!.v = String(x))} aria-label={k} onkeydown={(e) => { if (e.key === "Escape") { e.stopPropagation(); edit = null; } }} />
                </form>
              {:else}<span ondblclick={() => change(k)} role="presentation">{String(v)}</span>{/if}
            </td>
            <td class="ac">
              {#if edit?.k === k}
                <button class="cb" onclick={() => save(k, edit!.v)} title={T("Сохранить", "Save")} aria-label={T("Сохранить", "Save")}><GkIcon n="check" /></button>
              {:else if typeof v === "boolean"}
                <button class="cb" onclick={() => change(k)} title={T("Переключить", "Toggle")} aria-label={T("Переключить", "Toggle") + " " + k}><GkIcon n="arrows-clockwise" /></button>
              {:else}
                <button class="cb" onclick={() => change(k)} title={T("Изменить", "Edit")} aria-label={T("Изменить", "Edit") + " " + k}><GkIcon n="pencil-simple" /></button>
              {/if}
            </td>
            <td class="ac">
              {#if isMod(k)}<button class="cb" onclick={() => gk.resetPref(k)} title={k in gk.defaults ? T("Сбросить", "Reset") : T("Удалить", "Delete")} aria-label={(k in gk.defaults ? T("Сбросить", "Reset") : T("Удалить", "Delete")) + " " + k}><GkIcon n={k in gk.defaults ? "arrow-u-up-left" : "trash"} /></button>{/if}
            </td>
          </tr>
        {/each}
        {#if fresh}
          <tr class="new">
            <th scope="row">{fresh}</th>
            <td>
              {#each [["boolean", T("Логическое", "Boolean")], ["number", T("Число", "Number")], ["string", T("Строка", "String")]] as [k, l] (k)}
                <label><input type="radio" name="cf-t" checked={addType === k} onchange={() => (addType = k as typeof addType)} /> {l}</label>
              {/each}
            </td>
            <td class="ac"><button class="cb" onclick={add} title={T("Добавить", "Add")} aria-label={T("Добавить", "Add")}><GkIcon n="plus" /></button></td><td></td>
          </tr>
        {/if}
      </tbody>
    </table>
  </div>
{/if}

<style>
  .cf-warn { display: grid; place-items: center; padding: 24px; }
  .cw { display: flex; gap: 28px; max-width: 720px; align-items: flex-start; }
  .wi { color: #ffbd4f; flex: none; }
  .cw h1 { font: 300 28px/1.2 var(--gk-font); margin: 6px 0 10px; }
  .cw p { margin: 0 0 14px; }
  .cw label { display: flex; align-items: center; gap: 8px; margin-bottom: 18px; font-size: 14px; }
  .cw button { float: right; }
  .old { background: #f1f1f1; color: #333; font-size: 14px; }
  .cf { padding: 24px 32px 60px; font-size: 13px; }
  .cf-top { display: flex; align-items: center; gap: 16px; margin-bottom: 18px; flex-wrap: wrap; }
  .cf-q { flex: 1; min-width: 220px; display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; border: 1px solid var(--ic-line); border-radius: 4px; background: var(--ic-card); }
  .cf-q input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font-size: 15px; }
  .cf-q:focus-within { outline: 2px solid var(--ic-acc); outline-offset: -1px; }
  .cf-m { display: flex; align-items: center; gap: 8px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; background: var(--ic-card); border: 1px solid var(--ic-line); }
  tr:nth-child(odd) { background: color-mix(in srgb, var(--ic-ink) 4%, transparent); }
  tr:hover { background: color-mix(in srgb, var(--ic-acc) 12%, transparent); }
  th { width: 50%; text-align: left; font-weight: 400; padding: 5px 12px; overflow-wrap: anywhere; }
  td { padding: 5px 8px; overflow-wrap: anywhere; }
  td form { display: flex; } td .ic-field { width: 100%; height: 28px; }
  td label { display: inline-flex; align-items: center; gap: 6px; margin-right: 14px; }
  .ac { width: 44px; padding: 2px 4px; }
  .mod th, .mod td { font-weight: 700; }
  .cb { width: 32px; height: 32px; border: 0; border-radius: 4px; background: transparent; color: inherit; display: grid; place-items: center; }
  .cb:hover { background: var(--ic-hover); }
  .old-cf { display: flex; flex-direction: column; background: #f0f0f0; color: #000; font: 12px/1.3 "Segoe UI", "GkSelawik", Tahoma, sans-serif; padding: 8px; gap: 8px; }
  .of { display: flex; align-items: center; gap: 6px; }
  .of input { flex: 1; height: 24px; border: 1px solid #abadb3; padding: 0 5px; background: #fff; color: #000; }
  .tree { flex: 1; min-height: 0; display: flex; flex-direction: column; border: 1px solid #828790; background: #fff; overflow: hidden; }
  .tb { flex: 1; overflow: auto; }
  .tr { display: grid; grid-template-columns: 2.4fr .9fr .7fr 1.6fr; cursor: default; outline: 0; }
  .tr > span { padding: 2px 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .hd { border-bottom: 1px solid #d5d5d5; background: linear-gradient(#fff, #f2f3f5); padding-right: 15px; }
  .hd button { border: 0; border-right: 1px solid #dfdfdf; background: transparent; text-align: left; padding: 4px 6px; color: #1e395b; cursor: default; }
  .hd button:hover { background: #e2f2fd; }
  .tr.mod { font-weight: 700; }
  .tr.sel { background: #3399ff; color: #fff; }
  .obar { display: flex; align-items: center; gap: 8px; }
  .obar span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #444; }
  .obar .ic-btn { background: #e1e1e1; color: #000; border: 1px solid #adadad; border-radius: 2px; font-weight: 400; }
  @container (max-width: 620px) { .cf { padding: 12px 10px 40px; } .cw { flex-direction: column; gap: 10px; } th { width: 46%; padding: 8px; } .ac { width: 40px; } .tr { grid-template-columns: 2.2fr 1fr 1.2fr; } .tr > :nth-child(3) { display: none; } .tb .tr > span { padding: 9px 6px; } }
</style>
