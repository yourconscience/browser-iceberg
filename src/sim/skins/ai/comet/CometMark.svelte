<!-- Comet's assistant in this simulation: three arcs of a tail. -->
<script lang="ts">let { size = 16, busy = false }: { size?: number; busy?: boolean } = $props();</script>
<svg class:busy width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M21 4C11 3.500 4 9.500 4.500 20" stroke-width="2.400" /><path d="M20.500 9.500C14 9 9.500 13 9.600 20" stroke-width="2.200" /><path d="M20 14.800c-3.200-.2-5.400 1.700-5.400 5.200" stroke-width="2" /></svg>
<style>
  svg { flex: none; display: block; }
  .busy path { stroke-dasharray: 30; animation: cm 1.2s linear infinite; } .busy path:nth-child(2) { animation-delay: .15s; } .busy path:nth-child(3) { animation-delay: .3s; }
  @keyframes cm { from { stroke-dashoffset: 60; } to { stroke-dashoffset: 0; } }
  @media (prefers-reduced-motion: reduce) { .busy path { animation: none; } }
</style>
