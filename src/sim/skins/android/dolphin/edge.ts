// Swipe from an edge of the screen. A tap on the edge goes through to what lies under it.
export function edgeSwipe(e: PointerEvent, root: HTMLElement, side: "l" | "r", max: number, onpull: (d: number) => void, onopen: () => void) {
  const el = e.currentTarget as HTMLElement, r = root.getBoundingClientRect(), k = r.width / root.offsetWidth, x0 = e.clientX, y0 = e.clientY;
  let d = 0;
  const mv = (n: PointerEvent) => { d = Math.max(0, Math.min(max, ((side === "l" ? 1 : -1) * (n.clientX - x0)) / k)); onpull(d > 6 ? d : 0); };
  const up = (n: PointerEvent) => {
    removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
    onpull(0);
    if (d > 46) onopen();
    else if (d < 6 && Math.abs(n.clientY - y0) < 6) { el.style.pointerEvents = "none"; (document.elementFromPoint(n.clientX, n.clientY) as HTMLElement | null)?.click(); el.style.pointerEvents = ""; }
  };
  addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
}
