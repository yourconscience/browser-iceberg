<!-- The message window: send, pick an address, attach the page open in the browser, save a draft. -->
<script lang="ts">
  import type { Suite, SWin } from "../sm.svelte";
  import { SM } from "../sm-icons";
  import { isWeb } from "../gecko.svelte";
  import SmWin from "./SmWin.svelte";
  let { suite, w }: { suite: Suite; w: SWin } = $props();
  const T = (ru: string, en: string) => suite.gk.t(ru, en);
  const d = $derived(suite.draft);
  let note = $state("");
  const ok = $derived(/^\S+@\S+\.\S+$/.test(d.to.trim()));
  function pick(e: MouseEvent) { suite.gk.openMenu(e, suite.cards.map((c) => ({ label: `${c.name} <${c.mail}>`, act: () => (suite.draft.to = c.mail) }))); }
</script>

<SmWin {suite} {w} title="{T('Сообщение: ', 'Compose: ')}{d.subject || T('(без темы)', '(no subject)')}" status={note}>
  <div class="row"><div class="tbs sp">
    <button class="tb" onclick={() => { if (ok) suite.send(); else note = T("Укажите адрес получателя", "Please enter the recipient's address"); }}>{@html SM.send}<span>{T("Отправить", "Send")}</span></button><i class="vs"></i>
    <button class="tb" onclick={pick}>{@html SM.address}<span>{T("Адрес", "Address")}</span></button>
    <button class="tb" disabled={!isWeb(suite.gk.sim.url)} title={T("Вложить страницу, открытую в браузере", "Attach the page open in the browser")} onclick={() => suite.attachPage()}>{@html SM.attach}<span>{T("Вложить", "Attach")}</span></button><i class="vs"></i>
    <button class="tb" onclick={() => { suite.saveDraft(); note = T("Сохранено в черновиках", "Saved in Drafts"); }}>{@html SM.save}<span>{T("Сохранить", "Save")}</span></button>
  </div></div>
  <div class="fm">
    <div class="fl">
      <label><span>{T("От:", "From:")}</span><output class="tf">{T("Вы", "You")} &lt;you@floe.ice&gt;</output></label>
      <label><span>{T("Кому:", "To:")}</span><input class="tf" bind:value={suite.draft.to} spellcheck="false" autocapitalize="off" inputmode="email" placeholder="penguin@penguin.ice" /></label>
      <label><span>{T("Тема:", "Subject:")}</span><input class="tf" bind:value={suite.draft.subject} /></label>
    </div>
    {#if d.files.length}<div class="at"><span>{T("Вложения:", "Attachments:")}</span>{#each d.files as f, i (f.url)}<button class="it" title={T("Убрать вложение", "Remove attachment")} onclick={() => suite.draft.files.splice(i, 1)}>{f.title} ×</button>{/each}</div>{/if}
  </div>
  <textarea bind:value={suite.draft.body} aria-label={T("Текст письма", "Message text")}></textarea>
</SmWin>

<style>
  .fm { flex: none; display: flex; gap: 10px; padding: 6px 8px; background: var(--sm-st); border-bottom: 1px solid var(--sm-line); flex-wrap: wrap; } .fl { flex: 1 1 260px; display: grid; gap: 4px; } label { display: flex; align-items: center; gap: 6px; } label span { width: 58px; text-align: right; flex: none; } label .tf { flex: 1; } output { display: flex; align-items: center; }
  .at { flex: 0 1 170px; display: grid; align-content: start; gap: 2px; } .it { border: 1px solid #a0a0a0; background: #fff; padding: 3px 6px; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } :global(.sm.compact) .it { min-height: 40px; }
  textarea { flex: 1; min-height: 60px; border: 0; padding: 10px; resize: none; outline: 0; background: #fff; color: #000; font: 15px/1.45 "Times New Roman", "Liberation Serif", serif; user-select: text; -webkit-user-select: text; } :global(.sm.compact) textarea { font-size: 16px; }
</style>
