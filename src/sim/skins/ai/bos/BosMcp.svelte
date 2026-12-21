<!--
  neo's MCP page: one local endpoint for every agent harness, and a Connect button per harness.
  A harness that is not connected cannot reach the browser (its terminal says so).
-->
<script lang="ts" module>
  export interface Harness { id: string; name: string; color: string; mono: string }
  export const HARNESSES: Harness[] = [
    { id: "claude", name: "Claude Code", color: "#d97757", mono: "C" },
    { id: "cursor", name: "Cursor", color: "#3f3f46", mono: "Cu" },
    { id: "vscode", name: "VS Code", color: "#2f80ed", mono: "VS" },
    { id: "zed", name: "Zed", color: "#52525b", mono: "Z" },
    { id: "codex", name: "Codex", color: "#111827", mono: "Cx" },
  ];
  export const ENDPOINT = "http://127.0.0.1:9200/mcp";
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  interface Props { t: (ru: string, en: string) => string; on: Record<string, boolean>; onset: (id: string, v: boolean) => void; say: (s: string) => void }
  let { t, on, onset, say }: Props = $props();
  const n = $derived(HARNESSES.filter((h) => on[h.id]).length);
  let busy = $state("");
  function connect(h: Harness) {
    busy = h.id;
    setTimeout(() => { busy = ""; onset(h.id, true); say(t(`${h.name}: browseros-neo добавлен в настройки MCP`, `${h.name}: browseros-neo added to its MCP config`)); }, 700);
  }
  function copy() {
    navigator.clipboard?.writeText(ENDPOINT).then(() => say(t("Адрес скопирован", "Endpoint copied")), () => say(ENDPOINT));
  }
</script>

<div class="mcp">
  <h1>MCP</h1>
  <p class="sub">{t("Один адрес,", "One endpoint,")} <em>{t("любой", "every")}</em> {t("агент.", "harness.")}</p>
  <div class="lab"><span>{t("АДРЕС", "ENDPOINT URL")}</span><button onclick={copy}>{t("КОПИРОВАТЬ", "COPY")} →</button></div>
  <code>{ENDPOINT}</code>
  <div class="hd"><h2>{t("Подключённые агенты", "Connected agents")}</h2><span>{n} {t("ИЗ", "OF")} {HARNESSES.length} {t("ПОДКЛЮЧЕНО", "CONNECTED")}</span></div>
  <ul>
    {#each HARNESSES as h (h.id)}
      <li>
        <span class="mono" style:background={h.color}>{h.mono}</span><b>{h.name}</b>
        {#if on[h.id]}<span class="ok"><Icon name="check-circle" />{t("ПОДКЛЮЧЁН", "CONNECTED")}</span><button class="lnk dim" onclick={() => onset(h.id, false)}>{t("ОТКЛЮЧИТЬ", "DISCONNECT")}</button>
        {:else}<button class="lnk" disabled={busy === h.id} onclick={() => connect(h)}>{busy === h.id ? t("ПОДКЛЮЧАЮ…", "CONNECTING…") : t("ПОДКЛЮЧИТЬ →", "CONNECT →")}</button>{/if}
      </li>
    {/each}
  </ul>
  <p class="note">{t("Агенты работают в вашем браузере, под вашими логинами, на этом компьютере. У каждого своя группа вкладок; ваши вкладки остаются вашими.", "Agents use your browser, signed in as you, on this machine. Each gets its own tab group; your tabs stay yours.")}</p>
</div>

<style>
  .mcp { max-width: 640px; margin: 0 auto; padding: 46px 30px 40px; }
  h1 { margin: 0; font: 800 44px/1.1 var(--bo-sans); letter-spacing: -.02em; }
  .sub { margin: 6px 0 34px; color: var(--bo-muted); font-size: 18px; } em { font: italic 1.1em/1 var(--bo-serif); color: var(--bo-acc); }
  .lab { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; color: var(--bo-muted); font: 500 12px/1 var(--bo-mono); letter-spacing: .14em; }
  .lab button { min-height: 32px; padding: 0 2px; border: 0; background: none; color: var(--bo-muted); font: inherit; letter-spacing: inherit; cursor: pointer; } .lab button:hover { color: var(--bo-acc); }
  code { display: block; padding: 15px 20px; border-radius: 12px; background: var(--bo-navy); color: #e6ecff; font: 15px/1.3 var(--bo-mono); user-select: all; -webkit-user-select: all; overflow-wrap: anywhere; }
  .hd { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin: 38px 0 8px; padding-bottom: 12px; border-bottom: 1px solid var(--bo-line); flex-wrap: wrap; }
  h2 { margin: 0; font: 600 21px/1.2 var(--bo-sans); } .hd span { color: var(--bo-muted); font: 500 12px/1 var(--bo-mono); letter-spacing: .12em; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: 13px; min-height: 56px; border-bottom: 1px solid var(--bo-line); }
  .mono { width: 26px; height: 26px; display: grid; place-items: center; border-radius: 7px; color: #fff; font: 700 11px/1 var(--bo-sans); flex: none; }
  li b { flex: 1; font-size: 16px; font-weight: 500; }
  .ok { display: inline-flex; align-items: center; gap: 6px; color: #15803d; font: 500 12px/1 var(--bo-mono); letter-spacing: .1em; }
  .lnk { min-height: 40px; padding: 0 4px; border: 0; background: none; color: var(--bo-acc); font: 500 13px/1 var(--bo-mono); letter-spacing: .12em; cursor: pointer; } .lnk.dim { color: var(--bo-muted); } .lnk:disabled { opacity: .6; cursor: default; }
  .note { margin: 22px 0 0; color: var(--bo-muted); font-size: 14px; line-height: 1.55; }
  @container (max-width: 760px) { .mcp { padding: 26px 16px; } h1 { font-size: 34px; } code { font-size: 13.5px; } .ok { display: none; } }
</style>
