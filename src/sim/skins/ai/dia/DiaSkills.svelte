<!-- The skills page of Dia: what ships with it, and an editor for your own. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { AiBase } from "../shared/base.svelte";
  import type { DiaSkill } from "./skills";
  interface Props { base: AiBase; builtins: DiaSkill[]; own: DiaSkill[]; draft: DiaSkill | null; onrun: (s: DiaSkill) => void }
  let { base, builtins, own = $bindable(), draft = $bindable(), onrun }: Props = $props();
  // svelte-ignore state_referenced_locally
  const t = base.t;
  const ideas = $derived<[string, string][]>([["maker", t("Кто это сделал и когда?", "Who made this and when?")], ["engine", t("Какой тут движок и от кого он?", "What engine is this and where does it come from?")], ["family", t("Кто родители и потомки?", "Who are the parents and children?")]]);
  const clean = (s: string) => s.toLowerCase().trim().replace(/[^\p{L}\d]+/gu, "-").replace(/^-|-$/g, "").slice(0, 24);
  const taken = $derived(!!draft && [...builtins, ...own].some((s) => s.id !== draft!.id && s.name === clean(draft!.name)));
  const ok = $derived(!!draft && !!clean(draft.name) && draft.text.trim().length > 2 && !taken);
  const blank = (name = "", text = "", scope: "tab" | "all" = "tab"): DiaSkill => ({ id: "u" + Date.now().toString(36), name, text, scope, own: true, icon: "lightning" });
  function save() {
    if (!draft || !ok) return;
    const s = { ...$state.snapshot(draft), name: clean(draft.name), text: draft.text.trim() };
    own = own.some((x) => x.id === s.id) ? own.map((x) => (x.id === s.id ? s : x)) : [...own, s];
    draft = null;
    base.say(t(`Навык /${s.name} сохранён`, `Skill /${s.name} saved`));
  }
</script>

{#snippet card(s: DiaSkill)}
  <div class="c">
    <span class="i"><Icon name={s.icon ?? "lightning"} size="18px" /></span>
    <div><b>/{s.name}</b><p>{s.text}</p><small>{s.scope === "all" ? t("Все вкладки", "All tabs") : t("Эта вкладка", "This tab")}</small></div>
    <div class="a"><button onclick={() => onrun(s)}><Icon name="play" />{t("Запустить", "Run")}</button>
      {#if s.own}<button class="q" onclick={() => (draft = { ...s })} aria-label={t(`Изменить /${s.name}`, `Edit /${s.name}`)}><Icon name="pencil-simple" /></button><button class="q" onclick={() => (own = own.filter((x) => x.id !== s.id))} aria-label={t(`Удалить /${s.name}`, `Delete /${s.name}`)}><Icon name="trash" /></button>{/if}</div>
  </div>
{/snippet}

<div class="sk"><div class="in">
  <header><h1>{t("Навыки", "Skills")}</h1><button class="new" onclick={() => (draft = blank())}><Icon name="plus" />{t("Новый навык", "New skill")}</button></header>
  <p class="lead">{t("Навык: это сохранённый вопрос. Наберите / и его имя в чате или в новой вкладке.", "A skill is a saved question. Type / and its name in the chat or in a new tab.")}</p>
  {#if draft}
    <form onsubmit={(e) => { e.preventDefault(); save(); }}>
      <label>{t("Имя", "Name")}<span class="nm">/<input bind:value={draft.name} placeholder={t("например, кто-сделал", "for example, maker")} /></span></label>
      <label>{t("Что спросить", "What to ask")}<textarea rows="3" bind:value={draft.text} placeholder={t("Кто это сделал и когда?", "Who made this and when?")}></textarea></label>
      <div class="sc">{t("Читать:", "Read:")}
        {#each [["tab", t("эту вкладку", "this tab")], ["all", t("все вкладки", "all tabs")]] as [v, l] (v)}<button type="button" class:on={draft.scope === v} onclick={() => (draft!.scope = v as "tab" | "all")}>{l}</button>{/each}</div>
      {#if taken}<p class="er">{t("Такое имя уже есть.", "That name is taken.")}</p>{/if}
      <div class="sc"><button class="new" disabled={!ok}>{t("Сохранить", "Save")}</button><button type="button" onclick={() => (draft = null)}>{t("Отмена", "Cancel")}</button></div>
    </form>
  {/if}
  {#if own.length}<h2>{t("Ваши", "Yours")}</h2><div class="g">{#each own as s (s.id)}{@render card(s)}{/each}</div>{/if}
  <h2>{t("Встроенные", "Built in")}</h2><div class="g">{#each builtins as s (s.id)}{@render card(s)}{/each}</div>
  <h2>{t("Идеи для своих", "Ideas for your own")}</h2>
  <div class="ids">{#each ideas as [n, x] (n)}<button onclick={() => (draft = blank(n, x))}><b>/{n}</b>{x}<Icon name="plus" /></button>{/each}</div>
</div></div>

<style>
  .sk { height: 100%; overflow: auto; background: var(--ai-page); color: var(--ai-ink); }
  .in { max-width: 820px; margin: 0 auto; padding: 40px 24px 60px; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 12px; } h1 { margin: 0; font-size: 32px; font-weight: 650; letter-spacing: -.02em; }
  .lead { margin: 8px 0 22px; color: var(--ai-muted); font-size: 14.5px; } h2 { margin: 26px 0 10px; font-size: 13px; color: var(--ai-muted); font-weight: 600; }
  .g { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 10px; }
  .c { display: grid; grid-template-columns: 38px 1fr; gap: 4px 12px; padding: 15px; border-radius: 16px; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line), 0 8px 22px -18px rgba(0, 0, 0, .4); }
  .i { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 12px; background: var(--ai-user-bg); color: var(--ai-acc); }
  .c p { margin: 3px 0 5px; line-height: 1.4; } small { color: var(--ai-muted); }
  .a { grid-column: 2; display: flex; gap: 4px; margin-top: 4px; }
  button { font: inherit; color: inherit; cursor: pointer; }
  .a button, .sc button { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 12px; border: 0; border-radius: 10px; background: var(--ai-chip); } .a button:hover, .sc button:hover { background: var(--ai-user-bg); } .a .q { padding: 0 9px; background: none; color: var(--ai-muted); }
  .new { display: inline-flex; align-items: center; gap: 7px; min-height: 38px; padding: 0 16px !important; border: 0; border-radius: 12px !important; background: var(--ai-acc) !important; color: var(--ai-acc-ink) !important; font-weight: 600 !important; } .new:disabled { opacity: .4; cursor: default; }
  form { display: grid; gap: 14px; padding: 20px; border-radius: 18px; background: var(--ai-pop); box-shadow: 0 0 0 1.5px var(--ai-acc); } label { display: grid; gap: 6px; font-weight: 600; }
  .nm { display: flex; align-items: center; padding-left: 12px; } .nm, textarea { border-radius: 11px; background: var(--ai-chip); } .nm input, textarea { flex: 1; min-width: 0; border: 0; outline: 0; padding: 10px 12px 10px 3px; background: none; color: inherit; font: inherit; font-weight: 400; } textarea { padding: 10px 12px; background: var(--ai-chip); resize: vertical; }
  .sc { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; } .sc .on { background: var(--ai-user-bg); box-shadow: inset 0 0 0 1.5px var(--ai-acc); } .er { margin: 0; color: #c0392b; }
  .ids { display: grid; gap: 4px; } .ids button { display: flex; align-items: center; gap: 12px; min-height: 42px; padding: 0 14px; border: 1px dashed var(--ai-line); border-radius: 12px; background: none; text-align: left; } .ids button:hover { border-color: var(--ai-acc); } .ids button :global(svg) { margin-left: auto; }
  @media (pointer: coarse) { .a button, .sc button { min-height: 40px; } input, textarea { font-size: 16px !important; } }
</style>
