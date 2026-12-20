<!-- The start page picture: a penguin in a glass helmet over a city at dusk. Drawn for this site. -->
<script lang="ts">let { dark = false }: { dark?: boolean } = $props();</script>
<svg viewBox="0 0 1200 760" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="ns" x1="0" y1="0" x2="0" y2="1">{#if dark}<stop offset="0" stop-color="#11132a" /><stop offset=".55" stop-color="#3a2b57" /><stop offset=".82" stop-color="#8d5468" /><stop offset="1" stop-color="#c98163" />{:else}<stop offset="0" stop-color="#8fa6c2" /><stop offset=".5" stop-color="#cdb9c6" /><stop offset=".78" stop-color="#eec3b0" /><stop offset="1" stop-color="#f6d7bb" />{/if}</linearGradient>
    <linearGradient id="nv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d1526" /><stop offset=".55" stop-color="#1f4a63" /><stop offset="1" stop-color="#e7a98f" /></linearGradient>
    <linearGradient id="nh" x1="0" y1="0" x2="1" y2=".9"><stop offset="0" stop-color="#fbf6ea" /><stop offset=".6" stop-color="#dcd2c0" /><stop offset="1" stop-color="#9d917f" /></linearGradient>
    <linearGradient id="nc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={dark ? "#2a2544" : "#7d8ba6"} /><stop offset="1" stop-color={dark ? "#141226" : "#56627c"} /></linearGradient>
  </defs>
  <rect width="1200" height="760" fill="url(#ns)" />
  {#if dark}{#each [[560, 70], [690, 130], [820, 60], [940, 150], [1080, 90], [1150, 210], [470, 180], [760, 230], [1010, 250]] as [x, y] (x)}<circle cx={x} cy={y} r="1.800" fill="#fff" opacity=".7" />{/each}{/if}
  <g fill="#fff" opacity={dark ? 0.07 : 0.28}><path d="M520 210q90-34 190-10t200-14 180 18q-110 26-250 14t-320-8z" /><path d="M640 330q120-22 240-4t300-12v22q-160 12-300 4t-240-10z" /><path d="M430 420q130-18 260 0t330-6v16q-200 12-330 4t-260-14z" /></g>
  <path d="M380 640v-34h26v-30h20v-22h34v40h22v-70h14l7-40 7 40h14v54h30v-26h42v46h26v-82h34v-26h20v108h24v-40h38v-34h24l6-74 6 74h22v60h30v-44h40v34h26v-58h32v84h30v-30h44v24h30v-50h26v72h40v-32h36v140H380z" fill="url(#nc)" opacity=".8" />
  <path d="M340 760v-84q120-24 250-12t280-8 330 10v94z" fill={dark ? "#0e0c1a" : "#3d4a63"} opacity=".9" />
  <!-- the penguin -->
  <path d="M-30 760c0-120 60-196 150-222h180c96 26 150 108 156 222z" fill="#1a2133" /><path d="M96 760c4-96 44-152 112-160 70 8 112 64 118 160z" fill="#f3eee4" /><path d="M110 560q100 46 206 0l10 34q-112 46-226 0z" fill="#c9bda8" /><path d="M110 560q100 46 206 0l3 11q-104 44-212 0z" fill="#fff" opacity=".5" />
  <ellipse cx="212" cy="382" rx="186" ry="196" fill="url(#nh)" /><path d="M212 186c-60 0-118 34-152 88 40-38 92-56 150-56 62 0 118 24 158 62-34-58-92-94-156-94z" fill="#fff" opacity=".6" />
  <path d="M120 320q110-52 238-6c20 8 30 24 28 46-6 62-38 106-84 124-60 20-128 14-176-14-34-22-48-66-40-108 4-22 16-34 34-42z" fill="url(#nv)" /><path d="M138 332q90-36 178-12-96 4-196 78c0-34 2-56 18-66z" fill="#fff" opacity=".2" />
  <circle cx="226" cy="392" r="11" fill="#7cf7d4" /><circle cx="312" cy="392" r="11" fill="#7cf7d4" /><path d="M252 424h38l-19 22z" fill="#ffb14a" />
  <circle cx="42" cy="392" r="46" fill="#c6baa5" /><circle cx="42" cy="392" r="30" fill="#8e8371" /><circle cx="42" cy="392" r="13" fill="#e8dfcd" /><path d="M40 346V232" stroke="#c6baa5" stroke-width="7" stroke-linecap="round" /><circle cx="40" cy="226" r="11" fill="#8f7bff" />
</svg>
<style>svg { position: absolute; inset: 0; width: 100%; height: 100%; }</style>
