<!--
  Cursor chat: while a text field of a page has focus, a dot appears at its corner. It opens a small
  card that rewrites what is in the field by fixed rules and puts the result back on "Update".
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Sim } from "$lib/sim.svelte";
  let { sim, box, off = false }: { sim: Sim; box: HTMLElement | undefined; off?: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  let el = $state.raw<HTMLInputElement | null>(null);
  let at = $state({ x: 0, y: 0, w: 0, up: false });
  let open = $state(false), draft = $state(""), was = $state("");
  function place() {
    if (!el || !box || !el.isConnected) { el = null; open = false; return; }
    const r = el.getBoundingClientRect(), o = box.getBoundingClientRect();
    at = { x: r.right - o.left, y: r.top - o.top, w: r.width, up: r.top - o.top > 230 };
  }
  $effect(() => {
    const b = box;
    if (!b || off) { el = null; open = false; return; }
    const foc = (e: FocusEvent) => { const i = e.target as HTMLInputElement; if (i.matches?.(".vp input:not([type=submit]):not([type=checkbox]):not([type=radio])")) { el = i; open = false; place(); } };
    const blur = () => setTimeout(() => { if (!open && document.activeElement !== el && !b.querySelector(".cc")?.contains(document.activeElement)) el = null; }, 150);
    const sc = () => place();
    b.addEventListener("focusin", foc); b.addEventListener("focusout", blur); b.addEventListener("scroll", sc, true);
    return () => { b.removeEventListener("focusin", foc); b.removeEventListener("focusout", blur); b.removeEventListener("scroll", sc, true); };
  });
  $effect(() => { sim.page; el = null; open = false; });
  const cap = (s: string) => s.replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_, a, c) => a + c.toUpperCase());
  const fix = (s: string) => { const x = cap(s.trim().replace(/\s+/g, " ").replace(/\s+([,.!?])/g, "$1")); return x && !/[.!?]$/.test(x) && x.includes(" ") ? x + "." : x; };
  const ways = $derived<[string, string, (s: string) => string][]>([
    ["check", t("Исправить", "Fix"), fix],
    ["minus", t("Короче", "Shorter"), (s) => s.trim().split(/(?<=[.!?])\s+/).length > 1 ? s.trim().split(/(?<=[.!?])\s+/)[0] : s.trim().split(/\s+/).slice(0, Math.max(1, Math.ceil(s.trim().split(/\s+/).length / 2))).join(" ")],
    ["hand-waving", t("Теплее", "Friendlier"), (s) => `${/^(hi|hello|привет|здравствуй)/i.test(s) ? "" : t("Привет! ", "Hello! ")}${fix(s)} ${t("Спасибо!", "Thank you!")}`],
    ["speaker-high", t("Громче", "Louder"), (s) => s.toUpperCase().replace(/[.!?]*$/, "!")],
  ]);
  function start() {
    was = el!.value;
    draft = was.trim() ? fix(was) : el!.name === "n" ? "Atlas" : el!.name === "m" ? t(`Привет со страницы «${sim.tab?.title}»! Хорошая льдина.`, `Greetings from a reader of “${sim.tab?.title}”! Nice floe.`) : t("браузеры девяностых", "browsers of the nineties");
    open = true;
    place();
  }
  function put() { if (el) { el.value = draft; el.dispatchEvent(new Event("input", { bubbles: true })); el.focus(); } open = false; }
</script>

{#if el && !off}
  <button class="dot cc" style:left="{at.x - 11}px" style:top="{at.y - 11}px" onpointerdown={(e) => e.preventDefault()} onclick={() => (open ? (open = false) : start())} aria-label={t("ChatGPT в этом поле", "ChatGPT in this field")} title={t("Переписать с ChatGPT", "Rewrite with ChatGPT")}></button>
  {#if open}
    <div class="card cc" style:left="{Math.max(8, Math.min(at.x - 300, (box?.clientWidth ?? 400) - 328))}px" style:top={at.up ? undefined : `${at.y + 40}px`} style:bottom={at.up ? `${(box?.clientHeight ?? 0) - at.y + 12}px` : undefined}>
      <textarea bind:value={draft} rows="3" aria-label={t("Новый текст", "New text")}></textarea>
      <div class="w">{#each ways as [ic, l, f] (l)}<button onclick={() => (draft = f(draft || was))}><Icon name={ic} />{l}</button>{/each}</div>
      <div class="f"><button onclick={() => (open = false)}>{t("Отмена", "Cancel")}</button><button class="pri" onclick={put}>{t("Вставить", "Update")}</button></div>
    </div>
  {/if}
{/if}

<style>
  .dot { position: absolute; z-index: 32; width: 22px; height: 22px; padding: 0; border: 4px solid rgba(10, 132, 255, .25); border-radius: 50%; background: #0a84ff; background-clip: padding-box; cursor: pointer; animation: d .25s ease-out; } .dot:hover { border-color: rgba(10, 132, 255, .5); } @keyframes d { from { transform: scale(0); } }
  .card { position: absolute; z-index: 33; width: min(320px, calc(100% - 16px)); padding: 12px; border-radius: 18px; background: var(--ai-pop); color: var(--ai-ink); box-shadow: 0 0 0 1px var(--ai-line), 0 20px 50px -14px rgba(0, 0, 0, .45); animation: d2 .16s ease-out; } @keyframes d2 { from { opacity: 0; transform: translateY(6px); } }
  textarea { width: 100%; box-sizing: border-box; border: 0; outline: 0; resize: none; background: none; color: inherit; font: inherit; font-size: 14px; line-height: 1.45; }
  .w { display: flex; flex-wrap: wrap; gap: 5px; margin: 4px 0 10px; } button { font: inherit; color: inherit; cursor: pointer; } .w button { display: inline-flex; align-items: center; gap: 5px; min-height: 30px; padding: 0 10px; border: 0; border-radius: 999px; background: var(--ai-chip); font-size: 12.5px; } .w button:hover { background: var(--ai-user-bg); }
  .f { display: flex; justify-content: flex-end; gap: 6px; } .f button { min-height: 32px; padding: 0 14px; border: 0; border-radius: 999px; background: none; } .f .pri { background: var(--ai-ink); color: var(--ai-page); font-weight: 600; }
  @media (pointer: coarse) { .w button, .f button { min-height: 40px; } .dot { width: 34px; height: 34px; border-width: 9px; } textarea { font-size: 16px; } }
</style>
