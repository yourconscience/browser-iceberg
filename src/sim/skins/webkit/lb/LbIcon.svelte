<!-- Ladybird's UI icons: a 16 px grid, one 1.5 px line with round caps. Drawn from the description in its design guide. -->
<script lang="ts">
  const I: Record<string, string> = {
    back: "M10 3.500L5.500 8l4.500 4.500", fwd: "M6 3.500L10.500 8 6 12.500", reload: "M13 8a5 5 0 11-1.600-3.700M13 2.500v2.500h-2.500", x: "M4 4l8 8M12 4l-8 8", plus: "M8 3v10M3 8h10", sites: "M2.500 5h5M11.500 5h2M2.500 11h2M8.500 11h5M9.500 3.500a1.500 1.500 0 100 3 1.500 1.500 0 000-3zM6.500 9.500a1.500 1.500 0 100 3 1.500 1.500 0 000-3z",
    star: "M8 2.200l1.800 3.700 4 .6-2.900 2.800.7 4L8 11.400l-3.600 1.900.7-4L2.200 6.500l4-.6z", tabs: "M4.500 2.500h7M3.500 4.800h9M2.500 7h11v6.500h-11z", side: "M2.500 3h11v10h-11zM6.500 3v10", down: "M8 2.500v7.500M4.800 7L8 10.200 11.200 7M3 13.500h10", talk: "M2.500 3h11v8H7.500L4.500 13.500V11h-2zM8 5v2.500M8 9.200v.1", shield: "M8 2l5 1.800v4c0 3-2 5.200-5 6.200-3-1-5-3.200-5-6.200v-4z",
    search: "M7 2.500a4.500 4.500 0 100 9 4.500 4.500 0 000-9zM10.300 10.300L13.500 13.500", chev: "M4 6l4 4 4-4", warn: "M8 2.500l6 11H2zM8 6.500v3.500M8 12v.1", pin: "M6 2.500h4l-.5 4 2 2.500h-7l2-2.500zM8 9v4.500", gear: "M8 5.800a2.200 2.200 0 100 4.400 2.200 2.200 0 000-4.400zM8 2v1.700M8 12.300V14M2 8h1.700M12.300 8H14M3.800 3.800L5 5M11 11l1.200 1.200M12.200 3.800L11 5M5 11l-1.200 1.200",
    code: "M5.500 4.500L2 8l3.500 3.500M10.500 4.500L14 8l-3.500 3.500", pick: "M2.500 6V2.500H6M10 2.500h3.500V6M2.500 10v3.500H6M7.500 7.500l6 2.200-2.700 1.100-1.100 2.700z", mask: "M1.500 5.500q6.500-2 13 0 0 5.500-3.500 5.500-2 0-3-2-1 2-3 2-3.500 0-3.500-5.500z", up: "M4 10l4-4 4 4", trash: "M3 4.500h10M6 4.500v-2h4v2M4.500 4.500l.5 9h6l.5-9", clock: "M8 2.500a5.500 5.500 0 100 11 5.500 5.500 0 000-11zM8 5v3l2 1.500", globe: "M8 2.500a5.500 5.500 0 100 11 5.500 5.500 0 000-11zM2.500 8h11M8 2.500c-3 3-3 8 0 11M8 2.500c3 3 3 8 0 11", check: "M3 8.500l3.200 3L13 4.500", edit: "M3 13l.7-2.800L11 3l2 2-7.200 7.300z", play: "M5 3.500l7 4.500-7 4.500z",
  };
  let { name, size = 16, fill = false }: { name: string; size?: number; fill?: boolean } = $props();
</script>

<svg class="lbi" viewBox="0 0 16 16" width={size} height={size} fill={fill ? "currentColor" : "none"} stroke="currentColor" stroke-width={(1.5 * 16) / size} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={I[name] ?? I.globe} /></svg>

<style>.lbi { flex: none; display: block; }</style>
