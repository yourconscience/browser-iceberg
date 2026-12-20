<!--
  The social sidebar of Mail.ru's browsers: Amigo's column with feeds, messages and a player, and
  Atom's quick panels. The friends live on the .ice web; likes, comments, own posts and chats are kept.
-->
<script lang="ts" module>
  export interface Net { id: string; name: string; ch: string; color: string }
  export const NETS: Net[] = [
    { id: "vk", name: "ВКонтакте", ch: "VK", color: "#4a76a8" }, { id: "ok", name: "Одноклассники", ch: "ОК", color: "#ee8208" },
    { id: "my", name: "Мой Мир", ch: "@", color: "#168de2" }, { id: "fb", name: "Facebook", ch: "f", color: "#3b5998" },
  ];
  const P: Record<string, [string, string, string]> = {
    penguin: ["Пингвин", "Penguin", "#1b1b8f"], walrus: ["Морж", "Walrus", "#5b7083"], seal: ["Тюлень", "Seal", "#3f8fbf"], gull: ["Чайка", "Gull", "#c0392b"], bear: ["Белый медведь", "Polar Bear", "#7a6a55"],
  };
  interface Post { id: string; net: string; who: string; ago: number; ru: string; en: string; likes: number; scene?: string; link?: [string, string, string]; say?: [string, string, string][] }
  const POSTS: Post[] = [
    { id: "v1", net: "vk", who: "penguin", ago: 2, ru: "Обновил страничку! Добавил ещё одну бегущую строку. Заходите в гостевую.", en: "Updated my page! Added one more scrolling line. Come sign the guestbook.", likes: 24, link: ["penguin.ice/", "Страничка Пингвина", "Penguin's page"], say: [["walrus", "Красота! Только модем греется.", "Lovely! My modem is getting hot, though."]] },
    { id: "v2", net: "vk", who: "seal", ago: 35, ru: "Закат сегодня такой, что рыбу ловить забыл.", en: "Tonight's sunset made me forget all about fishing.", likes: 57, scene: "dusk", say: [["gull", "Это с северной полыньи?", "Is that from the north ice hole?"], ["seal", "С южной, там ветра меньше.", "The south one, less wind there."]] },
    { id: "v3", net: "vk", who: "bear", ago: 180, ru: "Кто-нибудь помнит, откуда у меня на компьютере этот браузер? Я ставил кодеки.", en: "Does anyone remember how this browser got on my computer? I was installing codecs.", likes: 312, say: [["walrus", "Галочку надо было снять.", "You had to untick a box."]] },
    { id: "v4", net: "vk", who: "gull", ago: 400, ru: "Вышел свежий номер «Ледовых ведомостей»: хроника браузеров с самого начала.", en: "The new Ice Gazette is out: a browser chronicle from the very beginning.", likes: 18, link: ["news.ice/", "Ледовые ведомости", "The Ice Gazette"] },
    { id: "o1", net: "ok", who: "walrus", ago: 8, ru: "Кто учился в школе на льдине №7? Отзовитесь!", en: "Anyone from the school on ice floe No. 7? Say hello!", likes: 41, say: [["bear", "Я! Третья парта у окна.", "Me! Third desk by the window."]] },
    { id: "o2", net: "ok", who: "seal", ago: 90, ru: "Доброе утро всем! Пусть день будет тёплым, а лёд крепким.", en: "Good morning everyone! Warm day and thick ice to you.", likes: 96, scene: "dawn" },
    { id: "o3", net: "ok", who: "bear", ago: 600, ru: "Сосчитал всех родственников. Целое древо получилось, почти как у браузеров.", en: "Counted all my relatives. It makes a whole tree, almost like the browsers' one.", likes: 33, link: ["wiki.ice/tree", "Древо браузеров", "The browser tree"] },
    { id: "m1", net: "my", who: "gull", ago: 15, ru: "Почта пришла. Одно письмо, и то от рассылки.", en: "The mail is in. One letter, and it is a newsletter.", likes: 7 },
    { id: "m2", net: "my", who: "penguin", ago: 240, ru: "Прошёл тест рендеринга. Мигающий текст опять не мигает.", en: "Took the rendering test. The blinking text is not blinking again.", likes: 12, link: ["test.ice/", "Тест рендеринга", "Rendering test"] },
    { id: "m3", net: "my", who: "walrus", ago: 1500, ru: "Туман такой, что соседней льдины не видно.", en: "Fog so thick I can't see the next floe.", likes: 9, scene: "forest" },
    { id: "f1", net: "fb", who: "walrus", ago: 20, ru: "Поднял тост за старые браузеры. Список тостов длинный.", en: "Raised a toast to old browsers. It is a long list of toasts.", likes: 64, link: ["wiki.ice/", "Энциклопедия браузеров", "The browser encyclopedia"] },
    { id: "f2", net: "fb", who: "gull", ago: 130, ru: "Полдень над заливом. Фильтров нет, просто чистый лёд.", en: "Noon over the bay. No filter, just clean ice.", likes: 120, scene: "day" },
    { id: "f3", net: "fb", who: "seal", ago: 900, ru: "Интересуюсь: кто ещё сидит на Lynx?", en: "Just asking: who is still on Lynx?", likes: 15, say: [["penguin", "Я. Там нет рекламы.", "Me. There are no ads."]] },
  ];
  // Tunes made here, note by note: [steps from A3, beats].
  const TUNES: { ru: string; en: string; who: [string, string]; bpm: number; n: [number, number][] }[] = [
    { ru: "Полынья", en: "The Ice Hole", who: ["Хор моржей", "Walrus Choir"], bpm: 96, n: [[0, 1], [3, 1], [7, 1], [12, 1], [10, 1], [7, 1], [3, 2], [5, 1], [8, 1], [12, 1], [15, 1], [14, 1], [10, 1], [7, 2]] },
    { ru: "Модем поёт", en: "The Modem Sings", who: ["Пингвин 33.6", "Penguin 33.6"], bpm: 168, n: [[12, 1], [12, 1], [19, 1], [12, 1], [15, 1], [12, 1], [10, 1], [12, 1], [7, 1], [7, 1], [14, 1], [7, 1], [10, 1], [7, 1], [5, 1], [7, 1]] },
    { ru: "Белая ночь", en: "White Night", who: ["Чайка и лёд", "Gull and Ice"], bpm: 72, n: [[12, 2], [10, 1], [8, 1], [7, 2], [3, 2], [5, 1], [7, 1], [8, 1], [10, 1], [7, 4]] },
  ];
</script>

<script lang="ts">
  import { untrack } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import { floeContacts } from "../distinct/kit";
  import CrScene from "./CrScene.svelte";
  import type { Cr } from "./kit.svelte";

  interface Props { cr: Cr; net?: string; nets?: string[]; mode?: "feed" | "chat" | "music"; onclose: () => void; music?: boolean; /** Goes up to attach the open page to a new post. */ share?: number; class?: string }
  let { cr, net = $bindable("vk"), nets = ["vk", "ok", "my", "fb"], mode = $bindable("feed"), onclose, music = true, share = 0, class: cls = "" }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  const cur = $derived(NETS.find((n) => n.id === net) ?? NETS[0]);
  const netName = (n: Net) => (cr.ru ? n.name : ({ vk: "VKontakte", ok: "Odnoklassniki", my: "My World", fb: "Facebook" } as Record<string, string>)[n.id]);
  interface Mine { id: string; net: string; text: string; url?: string; title?: string; at: number }
  // svelte-ignore state_referenced_locally
  const st = $state<{ like: string[]; mine: Mine[]; say: Record<string, string[]>; chat: Record<string, { me: boolean; text: string }[]> }>(cr.sim.getState("cr.soc", { like: [], mine: [], say: {}, chat: {} }));
  const keep = () => sim.setState("cr.soc", $state.snapshot(st));
  const ago = (m: number) => (m < 1 ? t("только что", "just now") : m < 60 ? t(`${m} мин назад`, `${m} min ago`) : m < 1440 ? t(`${Math.floor(m / 60)} ч назад`, `${Math.floor(m / 60)} h ago`) : t("вчера", "yesterday"));
  const who = (id: string) => (P[id] ? (cr.ru ? P[id][0] : P[id][1]) : t("Вы", "You"));
  const posts = $derived(POSTS.filter((p) => p.net === net));
  const mine = $derived(st.mine.filter((m) => m.net === net));
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);

  let text = $state("");
  let attach = $state(false);
  // svelte-ignore state_referenced_locally
  let shared = share;
  let area = $state<HTMLTextAreaElement>();
  $effect(() => { if (share !== shared && area) { shared = share; attach = true; area.focus(); } });
  let openSay = $state<string | null>(null);
  let reply = $state("");
  function post(e: Event) {
    e.preventDefault();
    if (!text.trim() && !attach) return;
    st.mine.unshift({ id: "x" + Date.now(), net, text: text.trim(), at: Date.now(), ...(attach && pageOk ? { url: sim.url, title: sim.tab.title } : {}) });
    text = ""; attach = false; keep();
  }
  const like = (id: string) => { const i = st.like.indexOf(id); if (i >= 0) st.like.splice(i, 1); else st.like.push(id); keep(); };
  function comment(e: Event, id: string) { e.preventDefault(); const s = reply.trim(); if (!s) return; if (!st.say[id]) st.say[id] = []; st.say[id].push(s); reply = ""; keep(); }
  function repost(p: Post) { st.mine.unshift({ id: "x" + Date.now(), net, text: `${who(p.who)}: ${cr.ru ? p.ru : p.en}`, at: Date.now(), ...(p.link ? { url: p.link[0], title: cr.ru ? p.link[1] : p.link[2] } : {}) }); keep(); cr.flash(t("Теперь это есть и на вашей странице", "Now it is on your page too")); }

  // ---------- messages ----------
  const people = $derived(floeContacts(sim));
  let peer = $state<string | null>(null);
  let msg = $state("");
  let typing = $state(false);
  let box = $state<HTMLDivElement>();
  const man = $derived(people.find((p) => p.id === peer));
  function send(e: Event) {
    e.preventDefault();
    const s = msg.trim(), m = man;
    if (!s || !m) return;
    if (!st.chat[m.id]) st.chat[m.id] = [];
    st.chat[m.id].push({ me: true, text: s }); msg = ""; keep(); typing = true;
    setTimeout(() => { typing = false; const n = st.chat[m.id].filter((x) => !x.me).length; st.chat[m.id].push({ me: false, text: m.replies[n % m.replies.length] }); keep(); }, 900);
  }
  $effect(() => { void (peer && st.chat[peer]?.length); void typing; queueMicrotask(() => box?.scrollTo({ top: box.scrollHeight })); });

  // ---------- the player ----------
  let song = $state(0);
  let on = $state(false);
  let at = $state(0);
  const len = $derived(TUNES[song].n.reduce((a, x) => a + x[1], 0));
  let ctx: AudioContext | null = null;
  function note(step: number, dur: number) {
    if (!prefs.sound) return;
    try {
      ctx ??= new AudioContext();
      const o = ctx.createOscillator(), g = ctx.createGain(), n = ctx.currentTime;
      o.type = "triangle"; o.frequency.value = 220 * 2 ** (step / 12);
      g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(0.09, n + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
      o.connect(g).connect(ctx.destination); o.start(n); o.stop(n + dur);
    } catch { /* no audio */ }
  }
  $effect(() => {
    if (!on) return;
    const s = TUNES[song], beat = 30000 / s.bpm;
    const id = setInterval(() => untrack(() => {
      let k = 0; for (const [p, d] of s.n) { if (k === at) note(p, (d * beat) / 1000 + 0.15); k += d; }
      at = (at + 1) % len;
    }), beat);
    return () => clearInterval(id);
  });
  $effect(() => () => void ctx?.close());
  const pick = (i: number) => { song = (i + TUNES.length) % TUNES.length; at = 0; on = true; };
</script>

{#snippet ava(id: string)}<i class="av" style:background={P[id]?.[2] ?? cr.profile.color}>{who(id).slice(0, 1)}</i>{/snippet}
{#snippet link(url: string, title: string)}<button class="ln" onclick={() => sim.go(url)}><Icon name="globe" size="16px" /><span><b>{title}</b><small>{url.replace(/\/$/, "")}</small></span></button>{/snippet}

<aside class="soc {cls}" style:--net={cur.color} aria-label={t("Социальные сети", "Social networks")}>
  <header>
    <div class="nt" role="tablist">{#each nets as id (id)}{@const n = NETS.find((x) => x.id === id)!}<button role="tab" aria-selected={net === id && mode !== "music"} class:on={net === id && mode !== "music"} style:--c={n.color} onclick={() => { net = id; if (mode === "music") mode = "feed"; }} aria-label={netName(n)} title={netName(n)}>{n.ch}</button>{/each}{#if music}<button role="tab" aria-selected={mode === "music"} class:on={mode === "music"} style:--c="#6d5cff" onclick={() => (mode = "music")} aria-label={t("Музыка", "Music")} title={t("Музыка", "Music")}><Icon name="music-notes" size="16px" /></button>{/if}</div>
    <button class="ib" onclick={onclose} aria-label={t("Скрыть панель", "Hide the panel")} title={t("Скрыть панель", "Hide the panel")}><Icon name="caret-double-right" size="16px" /></button>
  </header>
  {#if mode === "music"}
    <div class="mu">
      <div class="disc" class:on><i></i></div>
      <b>{cr.ru ? TUNES[song].ru : TUNES[song].en}</b><small>{cr.tt(TUNES[song].who)}</small>
      <input type="range" min="0" max={len} value={at} oninput={(e) => (at = +(e.target as HTMLInputElement).value % len)} aria-label={t("Перемотка песни", "Seek in the song")} />
      <div class="pc"><button onclick={() => pick(song - 1)} aria-label={t("Предыдущая", "Previous")}><Icon name="skip-back" size="20px" /></button><button class="pp" onclick={() => (on = !on)} aria-label={on ? t("Пауза", "Pause") : t("Играть", "Play")}><Icon name={on ? "pause" : "play"} size="24px" /></button><button onclick={() => pick(song + 1)} aria-label={t("Следующая", "Next")}><Icon name="skip-forward" size="20px" /></button></div>
      <ul>{#each TUNES as s, i (s.en)}<li><button class:on={i === song} onclick={() => pick(i)}><Icon name={i === song && on ? "speaker-high" : "play"} size="14px" /><span><b>{cr.ru ? s.ru : s.en}</b><small>{cr.tt(s.who)}</small></span></button></li>{/each}</ul>
      {#if !prefs.sound}<button class="snd" onclick={() => prefs.setSound(true)}><Icon name="speaker-slash" size="15px" />{t("Звук выключен. Включить", "Sound is off. Turn it on")}</button>{/if}
    </div>
  {:else}
    <div class="sub" role="tablist"><button role="tab" aria-selected={mode === "feed"} class:on={mode === "feed"} onclick={() => (mode = "feed")}>{t("Лента", "Feed")}</button><button role="tab" aria-selected={mode === "chat"} class:on={mode === "chat"} onclick={() => (mode = "chat")}>{t("Сообщения", "Messages")}</button></div>
    {#if mode === "feed"}
      <div class="sc">
        <form class="new" onsubmit={post}><textarea bind:this={area} bind:value={text} rows="2" placeholder={t("Что у вас нового?", "What's new?")} aria-label={t("Новая запись", "New post")}></textarea>
          {#if attach && pageOk}<div class="at"><Icon name="globe" size="14px" /><span>{sim.tab.title}</span></div>{/if}
          <div><button type="button" class="lk" class:on={attach} disabled={!pageOk} aria-pressed={attach} onclick={() => (attach = !attach)}><Icon name="link" size="15px" />{t("Эта страница", "This page")}</button><button class="go" disabled={!text.trim() && !attach}>{t("Отправить", "Post")}</button></div></form>
        {#each mine as m (m.id)}<article><header>{@render ava("me")}<span><b>{who("me")}</b><small>{ago(Math.floor((Date.now() - m.at) / 60000))}</small></span><button class="ib" onclick={() => { st.mine = st.mine.filter((x) => x.id !== m.id); keep(); }} aria-label={t("Удалить запись", "Delete post")} title={t("Удалить", "Delete")}><Icon name="x" size="14px" /></button></header>{#if m.text}<p>{m.text}</p>{/if}{#if m.url}{@render link(m.url, m.title ?? m.url)}{/if}</article>{/each}
        {#each posts as p (p.id)}{@const extra = st.say[p.id] ?? []}{@const n = (p.say?.length ?? 0) + extra.length}
          <article><header>{@render ava(p.who)}<span><b>{who(p.who)}</b><small>{ago(p.ago)}</small></span></header>
            <p>{cr.ru ? p.ru : p.en}</p>{#if p.scene}<div class="ph"><CrScene id={p.scene} still /></div>{/if}{#if p.link}{@render link(p.link[0], cr.ru ? p.link[1] : p.link[2])}{/if}
            <footer><button class:on={st.like.includes(p.id)} onclick={() => like(p.id)} aria-pressed={st.like.includes(p.id)} aria-label={t("Нравится", "Like")}><Icon name="heart" size="16px" />{p.likes + (st.like.includes(p.id) ? 1 : 0)}</button><button class:act={openSay === p.id} onclick={() => { openSay = openSay === p.id ? null : p.id; reply = ""; }} aria-expanded={openSay === p.id} aria-label={t("Комментарии", "Comments")}><Icon name="chat-circle" size="16px" />{n || ""}</button><button onclick={() => repost(p)} aria-label={t("Рассказать друзьям", "Share with friends")} title={t("Рассказать друзьям", "Share with friends")}><Icon name="share-network" size="16px" /></button></footer>
            {#if openSay === p.id}<div class="say">{#each p.say ?? [] as c, i (i)}<div>{@render ava(c[0])}<span><b>{who(c[0])}</b>{cr.ru ? c[1] : c[2]}</span></div>{/each}{#each extra as c, i (i)}<div>{@render ava("me")}<span><b>{who("me")}</b>{c}</span></div>{/each}<form onsubmit={(e) => comment(e, p.id)}><input bind:value={reply} placeholder={t("Комментарий", "Comment")} aria-label={t("Комментарий", "Comment")} /><button class="ib" aria-label={t("Отправить комментарий", "Send comment")}><Icon name="arrow-right" size="16px" /></button></form></div>{/if}
          </article>{/each}
      </div>
    {:else if man}
      <div class="chh"><button class="ib" onclick={() => (peer = null)} aria-label={t("К списку", "Back to the list")}><Icon name="arrow-left" size="16px" /></button>{@render ava(man.id)}<span><b>{man.name}</b><small>{typing ? t("печатает...", "typing...") : man.status}</small></span></div>
      <div class="msgs" bind:this={box}>{#each st.chat[man.id] ?? [] as m, i (i)}<p class:me={m.me}>{m.text}</p>{:else}<small>{t("Напишите первым", "Say something first")}</small>{/each}</div>
      <form class="wr" onsubmit={send}><input bind:value={msg} placeholder={t("Сообщение", "Message")} aria-label={t("Сообщение", "Message")} /><button class="go" aria-label={t("Отправить сообщение", "Send message")}><Icon name="arrow-right" size="18px" /></button></form>
    {:else}
      <ul class="pl">{#each people as p (p.id)}<li><button onclick={() => (peer = p.id)}>{@render ava(p.id)}<span><b>{p.name}</b><small>{st.chat[p.id]?.at(-1)?.text ?? p.status}</small></span></button></li>{/each}</ul>
    {/if}
  {/if}
</aside>

<style>
  .soc { width: var(--soc-w, 300px); flex: none; min-height: 0; display: flex; flex-direction: column; background: var(--soc-bg, #f0f2f5); color: var(--soc-ink, #222); border-left: 1px solid var(--soc-line, #d8dde4); font: 13px/1.38 var(--cr-font, system-ui); user-select: none; }
  small { color: var(--soc-mut, #7c8794); font-size: 12px; } button { font: inherit; color: inherit; cursor: default; } p { margin: 0; }
  .soc > header { display: flex; align-items: center; height: 46px; padding: 0 6px 0 10px; background: var(--soc-head, #fff); border-bottom: 1px solid var(--soc-line, #d8dde4); flex: none; } .nt { flex: 1; display: flex; gap: 6px; }
  .nt button { width: 32px; height: 32px; padding: 0; border: 0; border-radius: var(--soc-ir, 9px); display: grid; place-items: center; background: color-mix(in srgb, var(--c) 18%, var(--soc-hc, transparent)); color: color-mix(in srgb, var(--c) 78%, var(--soc-ink, #222)); font: 700 13px/1 var(--cr-font, system-ui); } .nt button:hover { background: color-mix(in srgb, var(--c) 34%, var(--soc-hc, transparent)); } .nt .on, .nt .on:hover { background: var(--c); color: #fff; }
  .ib { width: 30px; height: 30px; padding: 0; border: 0; border-radius: 8px; display: grid; place-items: center; background: transparent; color: var(--soc-mut, #7c8794); flex: none; } .ib:hover { background: rgba(127, 140, 160, .2); }
  .sub { display: flex; flex: none; background: var(--soc-head, #fff); border-bottom: 1px solid var(--soc-line, #d8dde4); } .sub button { flex: 1; height: 36px; padding: 0; border: 0; border-bottom: 2px solid transparent; background: transparent; color: var(--soc-mut, #7c8794); font-weight: 500; } .sub .on { color: var(--soc-ink, #222); border-color: var(--net); }
  .sc { flex: 1; min-height: 0; overflow: auto; padding: 10px; display: flex; flex-direction: column; gap: 10px; }
  article, .new { flex: none; border-radius: var(--soc-r, 10px); background: var(--soc-card, #fff); box-shadow: 0 0 0 1px var(--soc-line, #e2e6eb); padding: 12px; display: grid; gap: 9px; user-select: text; }
  article header { display: flex; align-items: center; gap: 9px; } article header span, .chh span, .pl span { flex: 1; display: grid; min-width: 0; line-height: 1.25; } .av { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; color: #fff; font: 700 15px/1 var(--cr-font, system-ui); flex: none; }
  .ph { position: relative; height: 138px; border-radius: 8px; overflow: hidden; }
  .ln, .at { display: flex; align-items: center; gap: 9px; min-width: 0; padding: 8px 10px; border: 0; border-radius: 8px; background: color-mix(in srgb, var(--net) 10%, transparent); color: inherit; text-align: left; cursor: pointer; } .ln > :global(.ic) { color: var(--net); flex: none; } .ln span { display: grid; min-width: 0; } .ln b, .at span { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ln:hover b { text-decoration: underline; }
  article footer { display: flex; gap: 4px; margin: 0 -6px -4px; } article footer button { display: flex; align-items: center; gap: 6px; min-width: 34px; height: 30px; padding: 0 8px; border: 0; border-radius: 8px; background: transparent; color: var(--soc-mut, #7c8794); } article footer button:hover, article footer .act { background: rgba(127, 140, 160, .16); } article footer .on { color: #e0375c; }
  .say { display: grid; gap: 8px; border-top: 1px solid var(--soc-line, #e2e6eb); padding-top: 9px; } .say > div { display: flex; gap: 8px; } .say .av { width: 24px; height: 24px; font-size: 11px; } .say b { display: block; font-size: 12px; } .say form { display: flex; }
  input:not([type]), textarea { flex: 1; min-width: 0; width: 100%; box-sizing: border-box; padding: 7px 10px; border: 1px solid var(--soc-line, #d8dde4); border-radius: 8px; outline: 0; background: var(--soc-field, #f7f8fa); color: inherit; font: inherit; resize: none; } input:not([type]):focus, textarea:focus { border-color: var(--net); }
  .new > div:last-child { display: flex; justify-content: space-between; gap: 8px; } .lk { display: flex; align-items: center; gap: 5px; height: 30px; padding: 0 8px; border: 0; border-radius: 8px; background: transparent; color: var(--soc-mut, #7c8794); } .lk:hover:not(:disabled), .lk.on { background: color-mix(in srgb, var(--net) 14%, transparent); color: var(--net); } .lk:disabled { opacity: .45; } .go { height: 30px; padding: 0 14px; border: 0; border-radius: 8px; background: var(--net); color: #fff; font-weight: 500; } .go:hover:not(:disabled) { filter: brightness(1.1); } .go:disabled { opacity: .45; }
  .pl { list-style: none; margin: 0; padding: 6px; overflow: auto; } .pl button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 6px 8px; border: 0; border-radius: 10px; background: transparent; text-align: left; } .pl button:hover { background: rgba(127, 140, 160, .16); } .pl small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chh { display: flex; align-items: center; gap: 8px; padding: 8px; flex: none; } .msgs { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 6px; padding: 10px; } .msgs > small { margin: auto; } .msgs p { align-self: flex-start; max-width: 80%; padding: 8px 12px; border-radius: 4px 14px 14px; background: var(--soc-card, #fff); box-shadow: 0 0 0 1px var(--soc-line, #e2e6eb); user-select: text; } .msgs .me { align-self: flex-end; border-radius: 14px 4px 14px 14px; background: var(--net); color: #fff; box-shadow: none; } .wr { display: flex; gap: 8px; padding: 10px; flex: none; } .wr .go { height: auto; padding: 0 12px; display: grid; place-items: center; }
  .mu { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 22px 14px; } .mu > b { font-size: 16px; } .disc { width: 148px; height: 148px; margin-bottom: 14px; border-radius: 50%; background: repeating-radial-gradient(circle, #17171d 0 3px, #26262f 3px 5px); display: grid; place-items: center; box-shadow: 0 8px 24px rgba(0, 0, 0, .3); } .disc i { width: 52px; height: 52px; border-radius: 50%; background: conic-gradient(#6d5cff, #ff5e8a, #ffc53d, #6d5cff); } .disc.on { animation: spin 3s linear infinite; } @keyframes spin { to { transform: rotate(1turn); } }
  .mu input { width: 100%; margin: 12px 0 4px; accent-color: #6d5cff; } .pc { display: flex; align-items: center; gap: 14px; } .pc button { width: 42px; height: 42px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; } .pc button:hover { background: rgba(127, 140, 160, .2); } .pc .pp { width: 52px; height: 52px; background: #6d5cff; color: #fff; } .pc .pp:hover { background: #5846ee; }
  .mu ul { align-self: stretch; list-style: none; margin: 16px 0 8px; padding: 0; } .mu li button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 46px; padding: 4px 10px; border: 0; border-radius: 10px; background: transparent; text-align: left; } .mu li button:hover { background: rgba(127, 140, 160, .16); } .mu li .on { background: color-mix(in srgb, #6d5cff 16%, transparent); } .mu li span { display: grid; } .mu li b { font-weight: 500; } .snd { display: flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 12px; border: 0; border-radius: 16px; background: rgba(127, 140, 160, .2); }
  @media (pointer: coarse) { .nt button, .ib, article footer button, .lk, .go { min-width: 40px; min-height: 40px; } .sub button { height: 44px; } .soc > header { height: 54px; } }
  @media (prefers-reduced-motion: reduce) { .disc.on { animation: none; } }
</style>
