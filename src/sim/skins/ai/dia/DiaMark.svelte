<!-- The little shape that stands for the assistant in this Dia: a soft dome that breathes while it works. -->
<script lang="ts">
  let { size = 18, busy = false }: { size?: number; busy?: boolean } = $props();
</script>

<svg class:busy width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
  <defs><linearGradient id="dm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a8c0ff" /><stop offset=".55" stop-color="#f6b2d8" /><stop offset="1" stop-color="#ffd6a5" /></linearGradient></defs>
  <path d="M2 24a18 18 0 0 1 36 0c0 3-1.600 6-4.500 6q-3.400 0-4.500-3-1.100 3-4.500 3t-4.500-3q-1.100 3-4.500 3t-4.500-3q-1.100 3-4.500 3C3.600 30 2 27 2 24z" fill="url(#dm)" />
</svg>

<style>
  svg { flex: none; display: block; }
  .busy { animation: dm 1.1s ease-in-out infinite; transform-origin: 50% 80%; }
  @keyframes dm { 50% { transform: scaleY(.8) scaleX(1.06); } }
  @media (prefers-reduced-motion: reduce) { .busy { animation: none; } }
</style>
