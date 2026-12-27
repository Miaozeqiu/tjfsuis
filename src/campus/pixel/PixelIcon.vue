<script setup lang="ts">
defineProps<{
  name: 'guide' | 'book' | 'talk' | 'zoom' | 'far' | 'scenes' | 'pack' | 'stamp' | 'star' | 'close' | 'stop' | 'play'
}>()
</script>

<template>
  <!-- Drawn on the same 20-pixel grid as the slots, including their one-pixel ink line. -->
  <svg viewBox="0 0 20 20" width="40" height="40" shape-rendering="crispEdges" aria-hidden="true" fill="#502b23">
    <g v-if="name === 'guide'">
      <path d="M1 5h2V4h2V3h3v1h2v1h3V4h3V3h3v13h-3v1h-3v1h-3v-1H8v-1H5v1H3v1H1z"/>
      <path fill="#fff4bd" d="M2 6h2V5h2V4h1v11H5v1H3v1H2zm11 0h1V5h3V4h1v11h-2v1h-3z"/>
      <path fill="#e4b373" d="M7 5h2v1h3v11h-2v-1H8v-1H7zm10 0h1v9h-1z"/>
      <path fill="#80ae59" d="M2 7h2V6h2v4H5v2H2zm11 4h2V9h2v4h-2v2h-2z"/>
      <path fill="#729a4d" d="M7 10h2v2h2v3H9v-1H7z"/>
      <path fill="#66bfca" d="M2 14h3v-1h2v-1h1v2H5v1H2zm13-7h3v1h-2v2h-1z"/>
      <path d="M9 2h1V1h4v1h1v1h1v4h-1v1h-1v2h-1v2h-2v-2h-1V8H9V7H8V3h1z"/>
      <path fill="#e84331" d="M10 3h1V2h3v1h1v4h-1v1h-1v2h-2V8h-1V7H9V3z"/>
      <path fill="#ff9681" d="M9 4h1V3h2v1h-1v1H9z"/>
      <path fill="#fff4ce" d="M11 4h2v2h-2z"/>
    </g>
    <g v-else-if="name === 'book'">
      <path d="M4 3h1V2h4V1h7v1h1v15h-1v1H3v-1H2V4h2z"/>
      <path fill="#8c322c" d="M3 5h2V4h5V3h6v11h-4v1H5v1H3z"/>
      <path fill="#db4f38" d="M5 4h5V3h5v9h-4v1H6v1H5z"/>
      <path fill="#ff9671" d="M5 4h4V3h6v1h-5v1H6v8H5z"/>
      <path fill="#ffdb8d" d="M4 15h6v-1h5v2H4z"/>
      <path fill="#ffffdd" d="M4 15h6v-1h5v1h-4v1H4z"/>
      <path fill="#542a26" d="M12 14h4v6h-1v-1h-2v1h-1z"/>
      <path fill="#489477" d="M13 14h2v4h-2z"/>
      <path d="M9 5h2v2h3v2h-1v1h-1v3h-1v-1H9v1H8v-3H7V9H6V7h3z"/>
      <path fill="#ffda49" d="M10 5h1v2h3v1h-1v1h-1v3h-1v-1H9v1H8V9H7V8H6V7h3V6h1z"/>
      <path fill="#fffbbb" d="M9 7h2v1H9v1H8V8H7V7z"/>
    </g>
    <g v-else-if="name === 'talk'">
      <path d="M4 2h12v1h2v2h1v8h-1v2h-2v1H9v1H7v1H5v1H3v-4H2v-2H1V5h1V3h2z"/>
      <path fill="#c58863" d="M4 3h12v1h1v1h1v8h-1v1h-1v1H8v1H6v1H4v-3H3v-1H2V5h1V4h1z"/>
      <path fill="#fffbe0" d="M4 3h12v1h1v8h-1v1H7v1H5v1H4v-2H3v-1H2V5h1V4h1z"/>
      <path d="M5 7h2v3H5zm4 0h2v3H9zm4 0h2v3h-2z"/>
      <path fill="#bf6133" d="M5 7h2v1H5zm4 0h2v1H9zm4 0h2v1h-2z"/>
    </g>
    <g v-else-if="name === 'zoom' || name === 'far'">
      <path d="M5 1h6v1h2v2h1v2h1v5h-1v1h1v1h1v1h1v1h1v1h1v2h-1v1h-3v-1h-1v-1h-1v-1h-1v-1h-1v-1H5v-1H3v-2H2V9H1V6h1V4h1V3h2z"/>
      <path fill="#ad5835" d="M12 13h1v-1h1v2h2v2h2v2h-3v-1h-1v-1h-1v-1h-1z"/>
      <path fill="#ffc367" d="M12 13h2v1h1v1h-2v-1h-1zm4 3h1v1h-1z"/>
      <path fill="#507188" d="M5 2h6v1h1v1h1v2h1v4h-1v2h-2v1H5v-1H4v-1H3V9H2V6h1V4h1V3h1z"/>
      <path fill="#bbeffa" d="M5 3h6v1h1v1h1v5h-2v1H5v-1H4V9H3V6h1V4h1z"/>
      <path fill="#68b1ce" d="M4 10h5V9h2V7h2v3h-2v2H6v-1H4z"/>
      <path fill="#fffef1" d="M4 5h1V4h2v1H6v1H5v1H4z"/>
      <path fill="#27475c" d="M5 7h6v1H5z"/>
      <path v-if="name === 'zoom'" fill="#27475c" d="M7 5h2v5H7z"/>
    </g>
    <g v-else-if="name === 'scenes'">
      <path d="M4 1h14v1h1v13h-3v3H1V4h3z"/>
      <path fill="#ba8352" d="M5 2h13v12h-1V3H5z"/>
      <path fill="#fff7cd" d="M2 5h13v12H2z"/>
      <path fill="#529bcb" d="M3 6h11v9H3z"/>
      <path fill="#8bd4e6" d="M3 8h11v6H3z"/>
      <path fill="#fff6bf" d="M4 7h3v3H4z"/>
      <path fill="#276352" d="M3 13h1v-1h2v-1h1v-1h1V9h1V8h2v1h1v1h1v1h1v4H3z"/>
      <path fill="#51a25d" d="M3 12h1v-1h2v1h1v1h1v1h1v1H3zm5-1h1v-1h2v2h-1v1H9v-1H8z"/>
      <path fill="#b2d15c" d="M3 12h2v1h2v1H4v-1H3z"/>
      <path fill="#fff" d="M8 10h1V9h2v1h1v1h-2v-1H9v1H8z"/>
    </g>
    <g v-else-if="name === 'pack'">
      <path d="M7 1h6v3h2v1h1v1h1v5h1v6h-2v1h-1v1H5v-1H4v-1H2v-6h1V6h1V5h1V4h2zm1 1v2h4V2z" fill-rule="evenodd"/>
      <path fill="#95452c" d="M4 7h1V6h1V5h8v1h1v1h1v5h1v4h-2v1h-1v1H6v-1H5v-1H3v-4h1z"/>
      <path fill="#db7034" d="M4 7h1V6h1V5h8v1h1v1h1v3h-1v1H5v-1H4zM5 12h10v4H5z"/>
      <path fill="#ffaf49" d="M5 6h1V5h8v1h1v2H5zm1 7h8v2H6z"/>
      <path fill="#ffdd82" d="M6 5h7v1H6zm0 1h2v1H6z"/>
      <path d="M5 10h10v1H5zm1-2h2v5H6zm6 0h2v5h-2zM5 13h1v3H5zm9 0h1v3h-1z"/>
      <path fill="#ffde52" d="M6 10h2v1H6zm6 0h2v1h-2z"/>
    </g>
    <g v-else-if="name === 'stamp'">
      <path d="M7 1h6v1h2v2h1v4h-1v1h-2v3h3v1h2v6H2v-6h2v-1h3V9H5V8H4V4h1V2h2z"/>
      <path fill="#b92c22" d="M7 2h6v1h1v1h1v4h-3v5H8V8H5V4h1V3h1zM3 16h14v2H3z"/>
      <path fill="#f3673e" d="M7 3h6v4h-2v5H9V7H6V4h1z"/>
      <path fill="#ffb04e" d="M4 13h12v2H4z"/>
      <path fill="#fff2a6" d="M7 4h3v1H7zm-2 9h7v1H5z"/>
    </g>
    <g v-else-if="name === 'star'">
      <path d="M9 1h2v2h1v2h1v1h5v1h1v2h-1v1h-1v1h-1v1h-1v2h1v4h-3v-1h-2v-1H9v1H7v1H4v-4h1v-2H4v-1H3v-1H2V9H1V7h1V6h5V5h1V3h1z"/>
      <path fill="currentColor" d="M9 4h2v2h1v1h5v2h-2v2h-1v4h1v2h-1v-1h-2v-1h-2v-1H9v1H7v1H5v-1h1v-4H5V9H3V7h5V6h1z"/>
      <path fill="#fffcd4" d="M9 6h1v2H8v1H5V8h3V7h1z"/>
    </g>
    <path v-else-if="name === 'close'" fill="currentColor" d="M3 3h3v2h2v2h4V5h2V3h3v3h-2v2h-2v4h2v2h2v3h-3v-2h-2v-2H8v2H6v2H3v-3h2v-2h2V8H5V6H3z"/>
    <path v-else-if="name === 'play'" fill="currentColor" d="M4 2h3v2h3v2h3v2h3v4h-3v2h-3v2H7v2H4z"/>
    <g v-else>
      <path d="M6 1h8v1h2v2h2v2h1v8h-1v2h-2v2h-2v1H6v-1H4v-2H2v-2H1V6h1V4h2V2h2z"/>
      <path fill="#9c2922" d="M6 2h8v1h2v2h1v1h1v8h-2v2h-2v2H6v-2H4v-2H2V6h1V5h1V3h2z"/>
      <path fill="#eb4c34" d="M6 3h8v1h1v1h1v9h-2v2H6v-1H5v-2H3V6h1V5h2z"/>
      <path fill="#ff9372" d="M6 3h7v1H7v1H5v2H4V5h2z"/>
      <path fill="#fff6cf" d="M6 6h8v8H6z"/>
    </g>
  </svg>
</template>
