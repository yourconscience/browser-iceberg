<!--
  Konsole: a small shell over the simulated disk. The desktop opens it as a window, Konqueror embeds
  it at the bottom of its own (Window > Show Terminal Emulator). `help` lists the commands.
-->
<script lang="ts">
  import { tick } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { simNow } from "$sim/skins/retro/os.svelte";
  import { KdeFs, HOME, MAN, sizeOf, dateOf, perms } from "./fs.svelte";

  interface Props { sim: Sim; fs: KdeFs; onopen: (url: string) => void; onexit: () => void; cwd?: string; bare?: boolean }
  let { sim, fs, onopen, onexit, cwd: start = HOME, bare = false }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);

  // svelte-ignore state_referenced_locally
  let cwd = $state(start);
  let lines = $state<{ p?: string; t: string }[]>([{ t: T("Наберите help, чтобы увидеть список команд.", "Type help for the list of commands.") }]);
  let input = $state("");
  let hist: string[] = [];
  let hi = 0;
  let box = $state<HTMLDivElement>();
  let field = $state<HTMLInputElement>();
  const prompt = $derived(`penguin@floe:${cwd === HOME ? "~" : cwd.startsWith(HOME + "/") ? "~" + cwd.slice(HOME.length) : cwd}>`);
  // Konqueror's embedded terminal follows the folder on screen.
  $effect(() => { cwd = start; });

  const FORTUNES: [string, string][] = [
    ["Не трогай айсберг: он живой.", "Leave the iceberg alone: it is load-bearing."],
    ["Лучший браузер тот, что уже открыт.", "The best browser is the one already open."],
    ["rm -rf не считается уборкой.", "rm -rf does not count as tidying up."],
    ["У каждого KHTML однажды вырастает свой WebKit.", "Every KHTML grows a WebKit one day."],
  ];
  const out = (t: string) => { if (t) lines.push({ t: t.replace(/\n$/, "") }); };
  const no = (cmd: string, what: string, why: [string, string]) => out(`${cmd}: ${what}: ${T(...why)}`);
  const NOFILE: [string, string] = ["нет такого файла или каталога", "No such file or directory"];
  const DENY: [string, string] = ["отказано в доступе", "Permission denied"];

  function run(raw: string) {
    const line = raw.trim();
    lines.push({ p: prompt, t: raw });
    if (line) { hist.push(line); hi = hist.length; }
    const args = (line.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((a) => a.replace(/^["']|["']$/g, ""));
    const cmd = args[0], rest = args.slice(1), flags = rest.filter((a) => a.startsWith("-")).join(""), names = rest.filter((a) => !a.startsWith("-"));
    const arg = names.join(" ");
    const path = arg ? fs.norm(arg, cwd) : cwd;
    switch (cmd) {
      case undefined: break;
      case "help": out(T(
        "ls [-l] [-a]  файлы          cd ПАПКА     перейти\ncat ФАЙЛ      показать файл   mkdir ИМЯ    создать папку\ntouch ИМЯ     создать файл    rm ИМЯ       в корзину\nman ИМЯ       справка         konqueror АДРЕС  открыть\npwd date uname whoami echo ping fortune history clear exit",
        "ls [-l] [-a]  list files      cd DIR       change folder\ncat FILE      print a file    mkdir NAME   make a folder\ntouch NAME    make a file     rm NAME      move to trash\nman NAME      manual page     konqueror URL    open it\npwd date uname whoami echo ping fortune history clear exit")); break;
      case "ll":
      case "ls": {
        const n = fs.get(path);
        if (!n) { no("ls", arg, NOFILE); break; }
        const list = n.type === "dir" ? fs.list(path, flags.includes("a")) : [n];
        if (cmd === "ll" || flags.includes("l")) out(list.map((k) => `${k.type === "dir" ? "d" : "-"}${perms(k)} ${k.root ? "root   " : "penguin"} ${String(sizeOf(k)).padStart(7)} ${dateOf(k, sim.year)} ${k.name}`).join("\n"));
        else out(list.map((k) => k.name + (k.type === "dir" ? "/" : "")).join("  "));
        break;
      }
      case "cd": {
        const to = arg ? path : HOME, n = fs.get(to);
        if (!n) no("cd", arg, NOFILE); else if (n.type !== "dir") no("cd", arg, ["это не каталог", "Not a directory"]); else cwd = fs.real(to);
        break;
      }
      case "pwd": out(cwd); break;
      case "cat": {
        const n = arg ? fs.get(path) : null;
        if (!n) no("cat", arg || "-", NOFILE);
        else if (n.type === "dir") no("cat", arg, ["это каталог", "Is a directory"]);
        else out(n.type === "text" ? n.text ?? "" : n.type === "link" ? `[Desktop Entry]\nType=Link\nURL=http://${n.url}` : T("(двоичные данные, терминал пощадили)", "(binary data, the terminal was spared)"));
        break;
      }
      case "mkdir": if (!arg) out("mkdir: " + T("нужно имя", "missing operand")); else if (!fs.mkdir(fs.parent(path), path.split("/").pop()!)) no("mkdir", arg, DENY); break;
      case "touch": if (!arg) out("touch: " + T("нужно имя", "missing operand")); else if (!fs.get(path) && !fs.write(path, "")) no("touch", arg, DENY); break;
      case "rm": if (!arg) out("rm: " + T("нужно имя", "missing operand")); else if (!fs.get(path)) no("rm", arg, NOFILE); else if (!fs.remove(path)) no("rm", arg, DENY); else out(T(`${arg}: в корзине`, `${arg}: moved to the trash`)); break;
      case "echo": out(rest.join(" ")); break;
      case "date": out(simNow(sim.year).toString().replace(/ GMT.*/, "")); break;
      case "uname": out(flags.includes("a") ? "Linux floe i686 i386 GNU/Linux" : "Linux"); break;
      case "whoami": out("penguin"); break;
      case "history": out(hist.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join("\n")); break;
      case "fortune": out(T(...FORTUNES[(hist.length * 7) % FORTUNES.length])); break;
      case "ping": {
        const h = arg || "home.ice";
        if (!/\.ice$/.test(h)) { out(`ping: unknown host ${h}`); break; }
        out(`PING ${h} (10.0.${h.length}.7) 56(84) bytes of data.`);
        [0, 1, 2].forEach((i) => sim.later(() => { out(`64 bytes from ${h}: icmp_seq=${i + 1} ttl=57 time=${(18 + ((h.length * (i + 3)) % 9) + i / 10).toFixed(1)} ms`); void down(); }, 350 * (i + 1)));
        break;
      }
      case "man": if (!arg) out(T("Какая страница вам нужна?", "What manual page do you want?")); else if (!MAN[arg]) out(T(`Нет справочной страницы для ${arg}`, `No manual entry for ${arg}`)); else onopen("man:" + arg); break;
      case "konqueror": case "kfmclient": onopen(arg || "about:konqueror"); break;
      case "clear": lines = []; break;
      case "exit": onexit(); break;
      default: out(`bash: ${cmd}: ${T("команда не найдена", "command not found")}`);
    }
    void down();
  }
  async function down() { await tick(); if (box) box.scrollTop = box.scrollHeight; }
  function key(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === "Enter") { e.preventDefault(); const v = input; input = ""; run(v); }
    else if (e.key === "ArrowUp") { e.preventDefault(); hi = Math.max(0, hi - 1); input = hist[hi] ?? input; }
    else if (e.key === "ArrowDown") { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input = hist[hi] ?? ""; }
    else if (e.key === "Tab") {
      e.preventDefault();
      const part = input.split(" ").pop()!, k = part.lastIndexOf("/"), dir = k >= 0 ? part.slice(0, k + 1) : "", stem = part.slice(k + 1).toLowerCase();
      const m = fs.list(fs.norm(dir || ".", cwd)).filter((x) => x.name.toLowerCase().startsWith(stem));
      if (m.length === 1) input = input.slice(0, input.length - part.length) + dir + m[0].name + (m[0].type === "dir" ? "/" : " ");
      else if (m.length) { lines.push({ p: prompt, t: input }); out(m.map((x) => x.name).join("  ")); void down(); }
    } else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); lines = []; }
    else if (e.key === "Escape") field?.blur();
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="kt" class:bare bind:this={box} onclick={() => { if (!String(getSelection())) field?.focus(); }}>
  {#each lines as l, i (i)}<pre>{#if l.p}<b>{l.p}</b> {/if}{l.t}</pre>{/each}
  <div class="kt-in"><b>{prompt}</b><input bind:this={field} bind:value={input} onkeydown={key} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Командная строка", "Command line")} /></div>
</div>

<style>
  .kt { flex: 1; min-height: 0; height: 100%; overflow: auto; background: #000; color: #d8d8d8; padding: 4px 6px; cursor: text; font: 12.5px/1.32 "DejaVu Sans Mono", "Bitstream Vera Sans Mono", Menlo, "JetBrains Mono", monospace; }
  pre { margin: 0; font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; }
  b { font-weight: 400; color: #7fd37f; }
  .kt-in { display: flex; gap: .6em; }
  input { flex: 1; min-width: 40px; padding: 0; border: 0; outline: 0; background: none; color: inherit; font: inherit; caret-color: #d8d8d8; caret-shape: block; }
  @media (pointer: coarse) { input { font-size: 16px; } }
</style>
