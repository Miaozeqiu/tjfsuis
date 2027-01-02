<script setup lang="ts">
import { feedDuration, type Elimination } from './session'
import { weapons } from '../real3d/arsenal'
import WeaponMark from '../real3d/WeaponMark.vue'
import SkullMark from '../real3d/SkullMark.vue'

const props = defineProps<{ feed: Elimination[]; self: number }>()
function player(id: number, bot?: boolean) {
  return (id === props.self ? '你 ' : bot ? 'BOT ' : '玩家 ') + String(id).padStart(2, '0')
}
function describe(e: Elimination) {
  const weapon = weapons[e.weapon]?.name
  return (
    player(e.killer, e.killerBot) +
    (weapon ? ' 使用' + weapon : '') +
    (e.headshot ? ' 爆头' : '') +
    ' 击杀了' +
    player(e.victim, e.victimBot)
  )
}
</script>

<template>
  <div class="kill-feed" role="log" aria-label="击杀记录" aria-relevant="additions" :style="{ '--duration': feedDuration + 'ms' }">
    <div v-for="e in feed" :key="e.key" class="kill-line" :class="{ personal: e.killer === self || e.victim === self }"
      :aria-label="describe(e)" role="img">
      <span class="killer">{{ player(e.killer,e.killerBot) }}</span>
      <WeaponMark v-if="weapons[e.weapon]?.name" class="tool" :data-weapon="weapons[e.weapon]?.name" :weapon="e.weapon" compact />
      <SkullMark v-if="!weapons[e.weapon]?.name || e.headshot" class="skull" :class="{ headshot: e.headshot }" :headshot="e.headshot" />
      <span class="victim">{{ player(e.victim,e.victimBot) }}</span>
    </div>
  </div>
</template>

<style scoped>
.kill-feed {
  position: absolute;
  top: calc(var(--top) + var(--feed-offset, 57px));
  right: var(--right);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  font-size: clamp(13px, 1vw, 17px);
  text-shadow: 0 1px 2px #000;
  color: white;
  pointer-events: none;
}
.kill-line {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: .6em;
  white-space: nowrap;
  padding: .36em .72em;
  min-height: 2.34em;
  border-radius: 3px;
  background: linear-gradient(90deg, #0d151ed9, #10151dd1);
  box-shadow: inset 0 0 0 1px #fff1, 0 1px 4px #0003;
  animation: report var(--duration) both;
}
.personal {
  background: #0a111cef;
  box-shadow: inset 0 0 0 2px #ed564c, inset 0 0 8px #f9554444, 0 1px 4px #070a0e80;
}
.killer { color: #ffce76; }
.victim { color: #9acaff; }
.tool { width: 4em; height: 1.2em; }
svg.tool[data-weapon="沙漠之鹰"] { width: 2.4em; }
svg.tool[data-weapon="蝴蝶刀"] { width: 3.2em; }
.skull { width: 1.3em; height: 1.3em; }
.headshot { margin-left: -.28em; width: 1.5em; }
@keyframes report {
  0% { transform: translateX(8px); opacity: 0; }
  2%, 89% { transform: none; opacity: 1; }
  100% { opacity: 0; }
}
@media (max-height: 530px), (max-width: 680px) {
  .kill-feed { font-size: 12px; gap: 3px; }
  .kill-line { min-height: 2.15em; padding: .26em .62em; }
  .kill-line:nth-last-child(n+4) { display: none; }
}
@media (max-width: 410px) {
  .kill-feed { font-size: 11px; }
  .kill-line { gap: .44em; }
}
@media (max-height: 360px) {
  .kill-line:nth-last-child(n+3) { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .kill-line { animation: none; }
}
</style>
