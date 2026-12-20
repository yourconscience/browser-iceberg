// Long press (and right click) on an element: use:hold={fn}. The click after a long press is swallowed.
export function hold(el: HTMLElement, fn: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined, held = false, x = 0, y = 0;
  const stop = () => clearTimeout(timer);
  const down = (e: PointerEvent) => { held = false; x = e.clientX; y = e.clientY; stop(); if (e.button === 0) timer = setTimeout(() => { held = true; fn(); }, 500); };
  const move = (e: PointerEvent) => { if (Math.abs(e.clientX - x) + Math.abs(e.clientY - y) > 9) stop(); };
  const click = (e: MouseEvent) => { if (held) { e.preventDefault(); e.stopPropagation(); held = false; } };
  const menu = (e: MouseEvent) => { e.preventDefault(); stop(); if (!held) fn(); held = false; };
  el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", stop); el.addEventListener("pointercancel", stop);
  el.addEventListener("click", click, true); el.addEventListener("contextmenu", menu);
  return {
    update(f: () => void) { fn = f; },
    destroy() { stop(); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", stop); el.removeEventListener("pointercancel", stop); el.removeEventListener("click", click, true); el.removeEventListener("contextmenu", menu); },
  };
}
