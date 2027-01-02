<script setup lang="ts">
import { computed } from 'vue'
import SkullMark from './SkullMark.vue'

const props = defineProps<{ kills: number; online: boolean }>()
const cards = computed(() => {
  const count = Math.min(5, props.kills)
  return Array.from({ length: count }, (_, i) => ({
    value: props.kills - count + i + 1,
    angle: (i - (count - 1) / 2) * 15,
  }))
})
</script>

<template>
  <div class="medal" :role="online ? 'img' : undefined" :aria-label="online ? '本局击杀 ' + kills : undefined"
    :aria-hidden="!online" :data-kills="kills">
    <TransitionGroup tag="div" name="deal" :duration="{ enter: 410, leave: 0 }" class="fan" aria-hidden="true">
      <div v-for="card in cards" :key="card.value" class="hand" :style="{ transform: 'rotate(' + card.angle + 'deg)' }">
        <div class="face" :class="{ milestone: card.value % 5 === 0 }">
          <SkullMark />
          <b :class="{ wide: card.value > 99 }">{{ card.value }}</b>
        </div>
      </div>
    </TransitionGroup>
    <div class="seal">
      <svg viewBox="0 0 64 64" fill="currentColor" fill-rule="evenodd" aria-hidden="true">
        <!-- A campus arch and clock, framed by two swept wings. -->
        <path d="m32 6 2.1 4.2 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7Z" fill="#ffda88" />
        <path d="M20 27 32 19l12 8v2H20Zm9.7-2.4a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0ZM23 31h18v13h-5v-6a4 4 0 0 0-8 0v6h-5Zm-3 15h24v2.6H20Z" />
        <path d="m6 22 14.5 8.8V35L8 28Zm2 9.5 12.5 6v3.7l-9.3-4Zm5 9 7.5 2.8-3 3Zm45-18.5L43.5 30.8V35L56 28Zm-2 9.5-12.5 6v3.7l9.3-4Zm-5 9-7.5 2.8 3 3Z" />
        <path d="m22 51 10 6 10-6-10 2Z" fill="#ffda88" />
      </svg>
    </div>
  </div>
</template>

<style scoped>
.medal {
  position: relative;
  width: 1em;
  height: 1em;
  font-size: var(--coin);
  color: #c5e3ff;
  isolation: isolate;
}
.fan, .hand, .seal { position: absolute; inset: 0; }
.hand {
  transform-origin: 50% 75%;
  transition: transform .22s cubic-bezier(.2,.74,.28,1);
}
.face {
  position: absolute;
  bottom: 74%;
  left: 16%;
  width: 68%;
  height: 99%;
  background:
    radial-gradient(#a3daff22 .65px, transparent .9px) center / 3px 3px,
    linear-gradient(145deg, #3b516b 0%, #172638 38%, #050d19 93%);
  border: 1px solid currentColor;
  border-radius: .068em;
  box-shadow: 0 0 0 1px #060d1c88, 0 .04em .13em #000a, inset 0 0 .08em #8ac9ff6b;
  text-shadow: 0 .04em .15em #000;
}
.face.milestone {
  color: #ffe098;
  background: repeating-linear-gradient(130deg, #fff1 0 1px, transparent 1px 4px), linear-gradient(#59432a,#171614);
}
.face svg { position: absolute; top: 6%; left: 7%; width: 27%; }
.face b {
  position: absolute;
  inset: 19% 0 auto;
  text-align: center;
  font: 900 .425em/1 var(--font-sans);
  font-variant-numeric: tabular-nums;
  letter-spacing: -.04em;
}
.face .wide { font-size: .31em; top: 26%; }
.seal {
  box-sizing: border-box;
  border: .035em solid #ffdd95;
  border-radius: 50%;
  background: radial-gradient(ellipse at 50% 12%, #344966 0%, #152742 45%, #091323 74%);
  box-shadow: 0 0 0 1px #111929ae, 0 .045em .15em #02091390, inset 0 0 0 .042em #111925, inset 0 0 0 .055em #efdca26e;
}
.seal svg { display: block; width: 100%; height: 100%; }
.deal-enter-active .face { animation: deal .4s both; }
.fan:has(.deal-enter-active) + .seal { animation: stamp .35s both; }
@keyframes deal {
  0% { opacity: 0; transform: translateY(74%) scale(.72); }
  44% { opacity: 1; transform: translateY(-16%); filter: brightness(1.8); }
  100% { transform: none; filter: none; }
}
@keyframes stamp {
  30% { transform: scale(1.1); box-shadow: 0 0 .4em #ffca62ae; }
}
@media (prefers-reduced-motion: reduce) {
  .hand { transition: none; }
  .deal-enter-active .face, .fan:has(.deal-enter-active) + .seal { animation: none; }
}
</style>
