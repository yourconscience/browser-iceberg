<!--
  The on-screen keyboard. It types into whatever field has the focus inside the phone (address bar,
  page forms, find bar), so a mouse is enough; the computer keyboard works at the same time.
  Look: "ios" (iOS 26, light or dark), "i1" (iPhone OS 1, with the URL keys of its Safari) or "wp"
  (Windows Phone 8: flat keys, light or dark, the pressed key in the accent colour --acc).
  It is hidden from assistive technology: the real keyboard is the accessible way to type.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { prefs } from "$lib/prefs.svelte";
  interface Props { look?: "ios" | "i1" | "wp"; url?: boolean; dark?: boolean; onhide?: () => void; go?: string }
  let { look = "ios", url = false, dark = false, onhide, go }: Props = $props();
  let shift = $state(false);
  let sym = $state<0 | 1 | 2>(0);
  // Addresses are typed in Latin letters, everything else in the visitor's language.
  // svelte-ignore state_referenced_locally
  let ru = $state(prefs.lang === "ru" && !url);
  let pressed = $state("");
  let rep: ReturnType<typeof setTimeout> | undefined;

  const EN = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
  const RU = ["йцукенгшщзх", "фывапролджэ", "ячсмитьбю"];
  const S1 = ["1234567890", "-/:;()$&@\"", ".,?!'"];
  const S2 = ["[]{}#%^*+=", "_\\|~<>€£¥•", ".,?!'"];
  const rows = $derived(sym === 1 ? S1 : sym === 2 ? S2 : ru ? RU : EN);

  const field = () => {
    const a = document.activeElement;
    return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement ? a : null;
  };
  const fire = (el: HTMLElement) => el.dispatchEvent(new InputEvent("input", { bubbles: true }));
  function type(s: string) {
    const el = field();
    if (!el) return;
    el.setRangeText(s, el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length, "end");
    fire(el);
    shift = false;
  }
  function del() {
    const el = field();
    if (!el) return;
    const s = el.selectionStart ?? 0, e = el.selectionEnd ?? 0;
    if (s === e) { if (!s) return; el.setRangeText("", s - 1, e, "end"); } else el.setRangeText("", s, e, "end");
    fire(el);
  }
  function enter() {
    const el = field();
    if (!el) return;
    const ok = el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    if (!ok) return;
    if (el instanceof HTMLTextAreaElement) type("\n");
    else if (el.form) el.form.requestSubmit();
    else el.blur();
  }
  const ACT: Record<string, () => void> = {
    "{shift}": () => (shift = !shift), "{del}": del, "{sym}": () => (sym = sym ? 0 : 1), "{sym2}": () => (sym = sym === 2 ? 1 : 2),
    "{lang}": () => { ru = !ru; sym = 0; }, "{space}": () => type(" "), "{go}": enter, "{hide}": () => { field()?.blur(); onhide?.(); },
  };
  function down(e: PointerEvent) {
    e.preventDefault(); // keep the focus in the field
    const k = (e.target as Element).closest<HTMLElement>("[data-k]")?.dataset.k;
    if (!k) return;
    pressed = k;
    const f = ACT[k] ?? (() => type(shift ? k.toUpperCase() : k));
    f();
    clearTimeout(rep);
    if (k === "{del}") { const r = () => { del(); rep = setTimeout(r, 70); }; rep = setTimeout(r, 420); }
  }
  function up() { clearTimeout(rep); setTimeout(() => (pressed = ""), 60); }
</script>

{#snippet key(k: string, label: string = shift ? k.toUpperCase() : k)}
  <span class="k" class:p={pressed === k} data-k={k}>{label}{#if pressed === k}<i>{label}</i>{/if}</span>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="kb {look}" class:dark aria-hidden="true" onpointerdown={down} onpointerup={up} onpointercancel={up} onpointerleave={up} onmousedown={(e) => e.preventDefault()}>
  {#each rows as row, r (r)}
    <div class="r" class:mid={r === 1 && row.length < 10} class:ru={row.length > 10}>
      {#if r === 2}
        {#if sym}<span class="k f w" class:p={pressed === "{sym2}"} data-k={"{sym2}"}>{sym === 2 ? "123" : "#+="}</span>
        {:else}<span class="k f w" class:on={shift} data-k={"{shift}"}><svg viewBox="0 0 24 24" width="22" height="22" fill={shift ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 4 4 12.2h4V19h8v-6.8h4z" /></svg></span>{/if}
        <span class="g"></span>
      {/if}
      {#each row as c (c)}{@render key(c)}{/each}
      {#if r === 2}
        <span class="g"></span>
        <span class="k f w" class:p={pressed === "{del}"} data-k={"{del}"}><svg viewBox="0 0 26 24" width="24" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M9 5h13a1.6 1.6 0 0 1 1.6 1.6v10.8A1.6 1.6 0 0 1 22 19H9l-6.4-7zM12.4 9l6 6m0-6-6 6" /></svg></span>
      {/if}
    </div>
  {/each}
  <div class="r last">
    <span class="k f w2" class:p={pressed === "{sym}"} data-k={"{sym}"}>{sym ? (ru ? "АБВ" : "ABC") : look === "i1" ? ".?123" : look === "wp" ? "&123" : "123"}</span>
    {#if look !== "ios"}<span class="k f w1" class:p={pressed === "{lang}"} data-k={"{lang}"}><Icon name="globe" size="20px" /></span>{/if}
    {#if url && look !== "ios"}
      {#if look === "wp"}<span class="k sp" class:p={pressed === "{space}"} data-k={"{space}"}></span>{/if}{@render key(".")}{@render key("/")}<span class="k com" class:p={pressed === ".ice"} data-k=".ice">.ice</span>
    {:else}
      <span class="k sp" class:p={pressed === "{space}"} data-k={"{space}"}>{look === "i1" ? (ru ? "Пробел" : "space") : look === "wp" ? (ru ? "русский" : "english") : ""}</span>
      {#if url}{@render key(".")}{/if}
    {/if}
    <span class="k f w2 go" class:p={pressed === "{go}"} data-k={"{go}"}>{#if look === "i1"}{go ?? (ru ? "Ввод" : "Go")}{:else if url}<Icon name="arrow-right" size="22px" />{:else}<svg viewBox="0 0 24 24" width="24" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6v6H5m4-4.5L4.500 12 9 16.500" /></svg>{/if}</span>
  </div>
  {#if look === "ios"}
    <div class="foot"><span class="fk" data-k={"{lang}"}><Icon name="globe" size="27px" /><small>{ru ? "РУ" : "EN"}</small></span><span class="fk" data-k={"{hide}"}><Icon name="keyboard" size="27px" /><Icon name="caret-down" size="12px" /></span></div>
  {/if}
</div>

<style>
  .kb { position: absolute; left: 0; right: 0; bottom: 0; z-index: 70; box-sizing: border-box; touch-action: none; user-select: none; -webkit-user-select: none; animation: kup .28s cubic-bezier(.2, .9, .25, 1); }
  @keyframes kup { from { transform: translateY(100%); } }
  .r { display: flex; justify-content: center; }
  .k { position: relative; flex: 1 1 0; min-width: 0; display: grid; place-items: center; cursor: pointer; }
  .g { flex: 0 0 8px; }
  .k i { position: absolute; left: 50%; bottom: 46px; z-index: 2; transform: translateX(-50%); min-width: 46px; height: 54px; padding: 0 8px; display: grid; place-items: center; font: inherit; font-size: 32px; pointer-events: none; }
  /* iOS 26 */
  .ios { height: 300px; padding: 12px 5px 0; border-radius: 30px 30px 0 0; background: rgba(222, 224, 230, .82); backdrop-filter: blur(30px) saturate(1.6); color: #000; font: 400 23px/1 -apple-system, BlinkMacSystemFont, "IosInter", system-ui, sans-serif; box-shadow: 0 -1px 0 rgba(255, 255, 255, .6), 0 -8px 30px rgba(0, 0, 0, .08); }
  .ios .r { height: 42px; margin-bottom: 11px; gap: 6px; }
  .ios .r.mid { padding: 0 19px; } .ios .r.ru { gap: 5px; font-size: 21px; }
  .ios .k { border-radius: 9px; background: #fff; box-shadow: 0 1px 0 rgba(0, 0, 0, .16); }
  .ios .k.f { font-size: 17px; } .ios .w { flex: 0 0 44px; } .ios .ru .w { flex-basis: 36px; } .ios .w2 { flex: 0 0 92px; } .ios .sp { flex: 1 1 0; }
  .ios .k.p:not(.f):not(.sp) { background: #fff; } .ios .k.f.p, .ios .k.sp.p { background: #d4d7de; }
  .ios .k.on { background: #000; color: #fff; }
  .ios .k.go { background: #0088ff; color: #fff; }
  .ios .k i { border-radius: 14px; background: #fff; box-shadow: 0 6px 18px rgba(0, 0, 0, .22); }
  .ios .foot { display: flex; justify-content: space-between; padding: 2px 22px 0; color: #4b4d55; }
  .fk { display: flex; align-items: center; gap: 4px; height: 44px; cursor: pointer; } .fk small { font-size: 12px; font-weight: 600; }
  .ios.dark { background: rgba(40, 40, 44, .84); color: #fff; box-shadow: 0 -1px 0 rgba(255, 255, 255, .12); }
  .ios.dark .k, .ios.dark .k i { background: #6b6b70; } .ios.dark .k.p:not(.f):not(.sp) { background: #6b6b70; } .ios.dark .k.f.p, .ios.dark .k.sp.p { background: #48484c; } .ios.dark .k.on { background: #fff; color: #000; } .ios.dark .k.go { background: #0091ff; } .ios.dark .foot { color: #d0d0d6; }
  /* iPhone OS 1 */
  .i1 { height: 216px; padding: 10px 0 0; background: linear-gradient(#a3aab4, #6e7781 8%, #565f6a); border-top: 1px solid #2f353c; color: #fff; font: 400 22px/1 Helvetica, "IosArimo", Arial, sans-serif; }
  .i1 .r { height: 43px; margin-bottom: 10px; gap: 6px; padding: 0 3px; }
  .i1 .r.mid { padding: 0 19px; } .i1 .r.ru { gap: 3px; font-size: 19px; }
  .i1 .k { border-radius: 5px; background: linear-gradient(#fefefe, #d9dbde); color: #111; box-shadow: 0 1px 1px rgba(0, 0, 0, .75); text-shadow: 0 1px 0 #fff; }
  .i1 .k.f { background: linear-gradient(#a7aeb9, #7a828f); color: #fff; font-size: 15px; font-weight: 700; text-shadow: 0 -1px 0 rgba(0, 0, 0, .5); }
  .i1 .w { flex: 0 0 41px; } .i1 .ru .w { flex-basis: 34px; } .i1 .w2 { flex: 0 0 68px; } .i1 .w1 { flex: 0 0 36px; } .i1 .sp { font-size: 16px; color: #555; } .i1 .com { font-size: 17px; }
  .i1 .k.p.f, .i1 .k.p.sp { background: #566; } .i1 .k.f.on { background: linear-gradient(#f4f7fb, #c5d2e4); color: #2a5db0; text-shadow: none; }
  .i1 .k.go { background: linear-gradient(#7ea7e6, #2c6bd2 50%, #1f5cc4); }
  .i1 .k i { bottom: 40px; min-width: 52px; height: 60px; border-radius: 9px; background: linear-gradient(#fff, #e2e4e7); box-shadow: 0 2px 8px rgba(0, 0, 0, .7); }
  /* Windows Phone 8 */
  .wp { height: 300px; padding: 8px 3px 0; background: #dedede; color: #000; font: 400 28px/1 "Segoe WP", "Segoe UI", "WpSans", sans-serif; }
  .wp .r { height: 64px; margin-bottom: 8px; gap: 5px; } .wp .r.mid { padding: 0 24px; } .wp .r.ru { gap: 4px; font-size: 25px; }
  .wp .k { background: #fff; } .wp .k.f { background: #c3c3c3; font-size: 20px; } .wp .w { flex: 0 0 60px; } .wp .ru .w { flex-basis: 46px; } .wp .w2 { flex: 0 0 72px; } .wp .w1 { flex: 0 0 54px; } .wp .sp { flex: 3 1 0; font-size: 17px; color: #777; } .wp .com { font-size: 22px; flex: 1.5 1 0; } .wp .g { flex-basis: 0; }
  .wp .k.p, .wp .k.f.p { background: var(--acc, #1ba1e2); color: #fff; } .wp .k.f.on { background: #000; color: #fff; } .wp .k i { bottom: 70px; min-width: 62px; height: 76px; background: var(--acc, #1ba1e2); color: #fff; font-size: 44px; }
  .wp.dark { background: #1f1f1f; color: #fff; } .wp.dark .k { background: #3c3c3c; } .wp.dark .k.f { background: #111; } .wp.dark .sp { color: #aaa; } .wp.dark .k.p, .wp.dark .k i { background: var(--acc, #1ba1e2); } .wp.dark .k.f.on { background: #fff; color: #000; }
  @media (prefers-reduced-motion: reduce) { .kb { animation: none; } }
</style>
