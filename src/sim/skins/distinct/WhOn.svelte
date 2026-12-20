<!-- Whale ON: a video meeting with the people of the Floe. Everyone is drawn; nothing uses a real camera. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import GxVideo from "./GxVideo.svelte";
  import { floeContacts } from "./kit";
  let { sim, onleave }: { sim: Sim; onleave: () => void } = $props();
  const L = (ru: string, en: string) => sim.t(ru, en);
  const people = $derived(floeContacts(sim));
  let name = $state("");
  let live = $state(false);
  let mic = $state(true);
  let cam = $state(true);
  let hand = $state(false);
  let chat = $state(false);
  let secs = $state(0);
  let text = $state("");
  let talk = $state(0);
  let msgs = $state<{ who: string; text: string }[]>([]);
  $effect(() => { if (!live) return; const id = setInterval(() => { secs++; if (secs % 3 === 0) talk = (talk + 1) % people.length; if (secs % 7 === 0) { const p = people[(secs / 7) % people.length]; msgs = [...msgs.slice(-20), { who: p.name, text: p.replies[(secs / 7) % p.replies.length] }]; } }, 1000); return () => clearInterval(id); });
  const mmss = $derived(`${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`);
</script>

<div class="on" class:live>
  {#if !live}
    <div class="lob"><span class="lg"><Icon name="video-camera" /></span><h1>Whale ON</h1><p>{L("Видеовстреча прямо в браузере. Сегодня в комнате Льдины уже ждут Морж, Тюлень, Пингвин и Чайка.", "A video meeting right in the browser. Walrus, Seal, Penguin and Gull are already in the Floe's room.")}</p>
      <form onsubmit={(e) => { e.preventDefault(); live = true; secs = 0; msgs = [{ who: people[0].name, text: people[0].replies[0] }]; }}><input bind:value={name} placeholder={L("Ваше имя", "Your name")} aria-label={L("Ваше имя", "Your name")} /><div><button type="button" class:off={!mic} aria-pressed={mic} onclick={() => (mic = !mic)}><Icon name={mic ? "microphone" : "speaker-slash"} />{mic ? L("Микрофон включён", "Microphone on") : L("Микрофон выключен", "Microphone off")}</button><button type="button" class:off={!cam} aria-pressed={cam} onclick={() => (cam = !cam)}><Icon name="video-camera" />{cam ? L("Камера включена", "Camera on") : L("Камера выключена", "Camera off")}</button></div><button class="join">{L("Войти во встречу", "Join the meeting")}</button></form></div>
  {:else}
    <div class="room"><div class="grid">
      {#each people as p, i (p.id)}<figure class:talk={talk === i} style:--c={p.color}><GxVideo id={p.id} /><figcaption><Icon name={talk === i ? "microphone" : "speaker-slash"} />{p.name}</figcaption></figure>{/each}
      <figure class="me" class:hand style:--c="#00b8f0">{#if cam}<div class="face"><i></i></div>{:else}<div class="nocam">{(name.trim() || L("Вы", "You"))[0].toUpperCase()}</div>{/if}<figcaption>{#if !mic}<Icon name="speaker-slash" />{/if}{name.trim() || L("Вы", "You")}{#if hand} <Icon name="hand-waving" />{/if}</figcaption></figure>
    </div>{#if chat}<aside><div class="ms">{#each msgs as m, i (i)}<p><b>{m.who}</b>{m.text}</p>{/each}</div><form onsubmit={(e) => { e.preventDefault(); if (text.trim()) { msgs = [...msgs, { who: name.trim() || L("Вы", "You"), text: text.trim() }]; text = ""; } }}><input bind:value={text} placeholder={L("Сообщение", "Message")} aria-label={L("Сообщение", "Message")} /><button disabled={!text.trim()} aria-label={L("Отправить", "Send")}><Icon name="arrow-up" /></button></form></aside>{/if}</div>
    <div class="bar"><span>{mmss}</span><button class:off={!mic} aria-pressed={mic} aria-label={L("Микрофон", "Microphone")} onclick={() => (mic = !mic)}><Icon name={mic ? "microphone" : "speaker-slash"} /></button><button class:off={!cam} aria-pressed={cam} aria-label={L("Камера", "Camera")} onclick={() => (cam = !cam)}><Icon name={cam ? "video-camera" : "eye-slash"} /></button><button class:act={hand} aria-pressed={hand} aria-label={L("Поднять руку", "Raise hand")} onclick={() => (hand = !hand)}><Icon name="hand-waving" /></button><button class:act={chat} aria-pressed={chat} aria-label={L("Чат", "Chat")} onclick={() => (chat = !chat)}><Icon name="chat-circle-dots" /></button><button class="end" onclick={() => { live = false; onleave(); }}>{L("Выйти", "Leave")}</button></div>
  {/if}
</div>

<style>
  .on { height: 100%; display: flex; flex-direction: column; background: #10161d; color: #f2f6fa; container-type: size; } .on:not(.live) { background: radial-gradient(80% 90% at 50% 0%, #12618a, #0d1a26 75%); overflow: auto; } .lob { margin: auto; display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 24px; text-align: center; max-width: 470px; } .lg { width: 72px; height: 72px; display: grid; place-items: center; border-radius: 22px; background: linear-gradient(135deg, #00b8f0, #00d0a0); font-size: 36px; } h1 { margin: 0; font-size: 30px; } p { margin: 0; line-height: 1.5; color: #bfd0de; }
  .lob form { width: 100%; display: flex; flex-direction: column; gap: 10px; margin-top: 8px; } input { height: 44px; padding: 0 16px; border: 1px solid rgba(255, 255, 255, .2); border-radius: 12px; background: rgba(255, 255, 255, .1); color: #fff; font: inherit; outline: 0; min-width: 0; } input::placeholder { color: #9fb4c5; } .lob form div { display: flex; flex-wrap: wrap; gap: 8px; } .lob form div button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; border: 1px solid rgba(255, 255, 255, .2); border-radius: 12px; background: transparent; cursor: pointer; white-space: nowrap; padding: 0 10px; } .join { height: 46px; border: 0; border-radius: 12px; background: #00b8f0; color: #04202c !important; font-weight: 700; cursor: pointer; } .off { color: #ff8b8b !important; }
  .room { flex: 1; min-height: 0; display: flex; gap: 10px; padding: 10px; } .grid { flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(260px, 46cqw), 1fr)); grid-auto-rows: minmax(0, 1fr); gap: 10px; } figure { position: relative; margin: 0; border-radius: 14px; overflow: hidden; background: var(--c); min-height: 0; } figure :global(canvas) { object-fit: cover; } figure.talk { box-shadow: 0 0 0 3px #00d0a0; } figcaption { position: absolute; left: 8px; bottom: 8px; display: flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 8px; background: rgba(0, 0, 0, .6); font-size: 12.5px; } .hand { box-shadow: 0 0 0 3px #ffc531; } .face { height: 100%; background: linear-gradient(180deg, #0f6f93, #0a3d55); display: grid; place-items: end center; } .face i { width: 42%; max-width: 130px; aspect-ratio: .9; border-radius: 48% 48% 12% 12%; background: radial-gradient(circle at 50% 26%, #f3cfae 0 24%, transparent 25%), #24465a; } .nocam { height: 100%; display: grid; place-items: center; font-size: 48px; font-weight: 700; background: #1d2a35; }
  aside { width: 260px; flex: none; display: flex; flex-direction: column; border-radius: 14px; background: #1a232d; overflow: hidden; } .ms { flex: 1; overflow: auto; padding: 12px; display: flex; flex-direction: column; gap: 10px; } .ms p { font-size: 13.5px; } .ms b { display: block; color: #62d4f7; font-size: 12px; } aside form { display: flex; gap: 6px; padding: 8px; } aside input { flex: 1; height: 38px; } aside button { width: 38px; border: 0; border-radius: 10px; background: #00b8f0; color: #04202c !important; cursor: pointer; } aside button:disabled { opacity: .4; } .bar { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 6px 10px 14px; } .bar span { min-width: 54px; font-variant-numeric: tabular-nums; } .bar button { width: 46px; height: 46px; display: grid; place-items: center; border: 0; border-radius: 50%; background: #27333f; font-size: 20px; cursor: pointer; } .bar .act { background: #00b8f0; color: #04202c; } .bar .end { width: auto; padding: 0 20px; border-radius: 999px; background: #e5484d; font-size: 14px; font-weight: 700; }
  @container (max-width: 560px) { .room { flex-direction: column; } aside { width: auto; height: 40%; } .bar { gap: 6px; } }
</style>
