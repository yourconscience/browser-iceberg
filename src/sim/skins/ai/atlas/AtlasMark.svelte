<!-- The sign of the assistant in this Atlas: a ring with a moon going round it. -->
<script lang="ts">let { size = 18, busy = false }: { size?: number; busy?: boolean } = $props();</script>
<svg class:busy width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" aria-hidden="true"><circle cx="12" cy="12" r="4.200" /><g><path d="M20.300 8.300A9 9 0 1 0 21 12" stroke-linecap="round" /><circle cx="19" cy="5.600" r="1.700" fill="currentColor" stroke="none" /></g></svg>
<style>
  svg { flex: none; display: block; } g { transform-origin: 12px 12px; } .busy g { animation: at 1.1s linear infinite; } @keyframes at { to { transform: rotate(1turn); } }
  @media (prefers-reduced-motion: reduce) { .busy g { animation: none; } }
</style>
