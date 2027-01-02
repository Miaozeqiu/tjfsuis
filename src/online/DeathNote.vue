<script setup lang="ts">
import { computed } from 'vue'
import type { RoomState } from './session'
import { observeFall, revealReport } from './deathTiming'
import { weapons } from '../real3d/arsenal'
import WeaponMark from '../real3d/WeaponMark.vue'
import SkullMark from '../real3d/SkullMark.vue'

const props = defineProps<{ hud: RoomState }>()
const hit = computed(() => props.hud.defeat)
const timing = computed(() => ({
  animationDelay: observeFall + ((hit.value?.time ?? 0) - performance.now()) / 1000 + 's',
  animationDuration: revealReport + 's',
}))
const weapon = computed(() => weapons[hit.value?.weapon ?? -1])
const opponent = computed(() => {
  const id = props.hud.by
  if (id === props.hud.id || !id) return ''
  return (hit.value?.bot ? 'BOT ' : '玩家 ') + String(id).padStart(2, '0')
})
</script>

<template>
  <div class="defeat" :class="{ critical: hit?.headshot, fresh: hit?.witnessed }"
    :data-impact="hit?.headshot ? 'head' : 'body'">
    <span v-if="hit?.witnessed && hit.bearing !== undefined" class="incoming"
      :style="{ rotate: hit.bearing + 'rad' }" aria-hidden="true"></span>
    <div class="message" role="status" :style="timing">
      <div class="report">
        <SkullMark :headshot="hit?.headshot" class="mark" />
        <div class="details">
          <div v-if="opponent"><b>{{ opponent }}</b>{{ hit?.headshot ? '爆头击杀了你' : '击杀了你' }}</div>
          <b v-else>意外阵亡</b>
          <span v-if="weapon">{{ weapon.name }}</span>
        </div>
        <WeaponMark v-if="weapon" class="tool" :weapon="weapon.id" />
      </div>
      <div class="respawn">{{ hud.respawn }} 秒后随机复活</div>
    </div>
  </div>
</template>

<style scoped>
.defeat {
  --impact: #ffc682;
  position: absolute;
  inset: 0;
  z-index: -1;
}
.critical { --impact: #ff8773; }
.incoming {
  position: absolute;
  top: 50%;
  left: 50%;
  translate: -50% -50%;
  width: clamp(94px, 21vmin, 215px);
  aspect-ratio: 1;
  background: conic-gradient(from -42deg, transparent, #ff773f 32deg, #ffbd66 42deg, #ff773f 52deg, transparent 84deg);
  mask: radial-gradient(closest-side, transparent 84%, black 91% 94%, transparent 97%);
  animation: hit .64s ease-out both;
}
.message {
  position: absolute;
  top: 57%;
  left: 50%;
  transform: translateX(-50%);
  width: min(410px, 88vw);
  text-align: center;
  font-size: 14px;
}
.fresh .message { animation: enter linear both; }
.report {
  display: flex;
  align-items: center;
  gap: 1em;
  background: linear-gradient(105deg, #121923f5, #0d1420db);
  border-left: 3px solid var(--impact);
  padding: .85em 1.15em;
  box-shadow: inset 0 1px #ffffff21, 0 4px 20px #0207114d;
  color: #e6ecf3;
  line-height: 1.4;
  text-align: left;
  white-space: nowrap;
}
.mark { width: 2.25em; color: var(--impact); }
.details b { color: var(--impact); font-size: 1.16em; margin-right: .5em; }
.details span { display: block; color: #bbcad9; font-size: .92em; margin-top: .12em; }
.tool { margin-left: auto; width: 5.5em; aspect-ratio: 3.1; }
.respawn {
  font-size: .95em;
  margin-top: .65em;
  letter-spacing: .06em;
  color: #e0e9f2;
  text-shadow: 0 1px 4px #030914, 0 0 10px #000;
}
@keyframes hit { 0%, 48% { opacity: 1 } to { opacity: 0 } }
@keyframes enter { from { opacity: 0 } }
@media (max-height: 510px), (max-width: 450px) {
  .message { font-size: 12px; width: min(306px, 92vw); }
  .report { padding: .58em .86em; gap: .7em; }
  .respawn { margin-top: .32em; }
}
@media (prefers-reduced-motion: reduce) {
  .fresh .message { animation: none; }
  .incoming { display: none; }
}
</style>
