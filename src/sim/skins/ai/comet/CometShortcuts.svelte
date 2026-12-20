<!-- The shortcuts page of Comet: built-in ones, your own, and the form that makes them. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { AiBase } from "../shared/base.svelte";
  import type { Shortcut } from "./shortcuts";
  interface Props { base: AiBase; builtins: Shortcut[]; own: Shortcut[]; draft: Shortcut | null; onrun: (s: Shortcut) => void }
  let { base, builtins, own = $bindable(), draft = $bindable(), onrun }: Props = $props();
  // svelte-ignore state_referenced_locally
  const t = base.t;
  const modes = $derived<[Shortcut["mode"], string, string][]>([["read", t("Читать вкладку", "Read the tab"), "article"], ["all", t("Читать все вкладки", "Read all tabs"), "browsers"], ["do", t("Управлять браузером", "Take control"), "cursor-click"]]);
  const clean = (s: string) => s.toLowerCase().trim().replace(/[^\p{L}\d]+/gu, "-").replace(/^-|-$/g, "").slice(0, 24);
  const ok = $derived(!!draft && !!clean(draft.name) && draft.text.trim().length > 2 && ![...builtins, ...own].some((s) => s.id !== draft!.id && s.name === clean(draft!.name)));
  export const fresh = (): Shortcut => ({ id: "c" + Date.now().toString(36), name: "", text: "", mode: "read", own: true, icon: "lightning" });
  function save() { if (!draft || !ok) return; const s = { ...$state.snapshot(draft), name: clean(draft.name), text: draft.text.trim() }; own = own.some((x) => x.id === s.id) ? own.map((x) => (x.id === s.id ? s : x)) : [...own, s]; draft = null; base.say(t(`Шорткат /${s.name} готов`, `Shortcut /${s.name} is ready`)); }
</script>

<div class="p"><div class="in">
  <header><div><h1>{t("Шорткаты", "Shortcuts")}</h1><p>{t("Запрос, который вы повторяете, одним словом после «/».", "A prompt you repeat, as one word after “/”.")}</p></div><button class="pri" onclick={() => (draft = fresh())}><Icon name="plus" />{t("Создать шорткат", "Create shortcut")}</button></header>
  {#if draft}
    <form onsubmit={(e) => { e.preventDefault(); save(); }}>
      <label><span>{t("Шорткат", "Shortcut")}</span><input bind:value={draft.name} placeholder={t("например, движок", "for example, engine")} /></label>
      <label><span>{t("Инструкция", "Instructions")}</span><textarea rows="3" bind:value={draft.text} placeholder={t("Какой движок у этого браузера и кто его сделал?", "Which engine does this browser use and who made it?")}></textarea></label>
      <div class="seg">{#each modes as [v, l, ic] (v)}<button type="button" class:on={draft.mode === v} aria-pressed={draft.mode === v} onclick={() => (draft!.mode = v)}><Icon name={ic} />{l}</button>{/each}</div>
      <div class="seg end"><button type="button" onclick={() => (draft = null)}>{t("Отмена", "Cancel")}</button><button class="pri" disabled={!ok}>{t("Сохранить", "Save")}</button></div>
    </form>
  {/if}
  <table><tbody>{#each [...own, ...builtins] as s (s.id)}
    <tr><td class="nm"><Icon name={s.icon ?? "lightning"} />/{s.name}</td><td class="tx">{s.text}<small>{modes.find((m) => m[0] === s.mode)?.[1]}</small></td>
      <td class="ac">{#if s.own}<button onclick={() => (draft = { ...s })} aria-label={t(`Изменить /${s.name}`, `Edit /${s.name}`)}><Icon name="pencil-simple" /></button><button onclick={() => (own = own.filter((x) => x.id !== s.id))} aria-label={t(`Удалить /${s.name}`, `Delete /${s.name}`)}><Icon name="trash" /></button>{/if}<button class="run" onclick={() => onrun(s)}>{t("Запустить", "Run")}</button></td></tr>
  {/each}</tbody></table>
</div></div>

<style>
  .p { height: 100%; overflow: auto; background: var(--ai-page); color: var(--ai-ink); container-type: inline-size; } .in { max-width: 780px; margin: 0 auto; padding: 44px 24px 60px; }
  header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px; margin-bottom: 22px; } h1 { margin: 0; font-size: 30px; font-weight: 450; letter-spacing: -.02em; } p { margin: 5px 0 0; color: var(--ai-muted); font-size: 14px; }
  button { font: inherit; color: inherit; cursor: pointer; } .pri { display: inline-flex; align-items: center; gap: 7px; min-height: 38px; padding: 0 16px !important; border: 0; border-radius: 9px; background: var(--ai-acc) !important; color: var(--ai-acc-ink) !important; font-weight: 600; } .pri:disabled { opacity: .4; cursor: default; }
  form { display: grid; gap: 13px; padding: 18px; margin-bottom: 20px; border: 1px solid var(--ai-acc); border-radius: 12px; background: var(--ai-pop); } label { display: grid; gap: 6px; } label span { font-weight: 600; } input, textarea { border: 1px solid var(--ai-line); border-radius: 9px; padding: 10px 12px; background: var(--ai-page); color: inherit; font: inherit; outline: 0; resize: vertical; } input:focus, textarea:focus { border-color: var(--ai-acc); }
  .seg { display: flex; flex-wrap: wrap; gap: 7px; } .seg button { display: inline-flex; align-items: center; gap: 7px; min-height: 38px; padding: 0 13px; border: 1px solid var(--ai-line); border-radius: 9px; background: none; } .seg .on { border-color: var(--ai-acc); color: var(--ai-acc); background: var(--ai-card); } .end { justify-content: flex-end; }
  table { width: 100%; border-collapse: collapse; } td { padding: 13px 8px; border-top: 1px solid var(--ai-line); vertical-align: middle; } .nm { white-space: nowrap; font-weight: 600; } .nm :global(svg) { color: var(--ai-acc); margin-right: 9px; } .tx { width: 100%; line-height: 1.4; } .tx small { display: block; color: var(--ai-muted); margin-top: 2px; } .ac { white-space: nowrap; text-align: right; } .ac button { min-width: 34px; min-height: 34px; border: 0; border-radius: 8px; background: none; } .ac button:hover { background: var(--ai-hov); } .ac .run { padding: 0 13px; background: var(--ai-card); }
  @container (max-width: 560px) { tr { display: grid; padding: 12px 0; border-top: 1px solid var(--ai-line); } td { border: 0; padding: 3px 2px; text-align: left !important; } .ac button { min-height: 42px; min-width: 42px; } }
</style>
