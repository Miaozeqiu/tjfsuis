<script setup lang="ts">
import { computed } from 'vue'
import CampusGlyph from '../campus/CampusGlyph.vue'
import type { State } from '../binhai3d/tour'
import type { FootAction } from './firstPerson'

const props = defineProps<{ state: State; locked: boolean; blocked: boolean }>()
defineEmits<{ action: [action: FootAction]; help: []; lock: []; sound: [] }>()
const pace = { still: '', walk: '步行', run: '疾跑', sprint: '冲刺', slide: '滑铲', crouch: '蹲下', jump: '跳跃' }
const status = computed(() => {
  const s = props.state
  return s.aiming ? '开镜' : s.inspecting ? '检视' : pace[s.pace ?? 'still']
})
const compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
const degrees = (angle: number) => ((angle % 360) + 360) % 360
const heading = computed(() => degrees(props.state.angle))
const bearing = computed(() => {
  const start = 15 * (Math.floor(heading.value / 15) - 4)
  return Array.from({ length: 10 }, (_, i) => {
    const angle = start + i * 15,
      value = degrees(angle)
    return { x: (angle - heading.value) * 3.72, value, mark: value % 45 === 0 ? compass[value / 45] : value }
  })
})
const actions = computed(() => {
  const fast = ['run', 'sprint', 'slide'].includes(props.state.pace ?? '')
  const low = props.state.pace === 'crouch'
  return [
    ['inspect', '检视', null],
    ['swap', '换枪', null],
    ['aim', '开镜', 'sight'],
    ['burst', '冲刺', 'burst'],
    ['slide', low ? '起身' : fast ? '滑铲' : '蹲下', low ? 'walk' : fast ? 'slide' : 'crouch'],
    ['jump', '跳跃', 'jump'],
  ] as const
})
</script>

<template>
  <div
    class="field"
    :class="{ locked, focused: state.aiming, checking: state.inspecting }"
    :data-pace="state.pace"
  >
    <div v-if="locked" class="azimuth" aria-hidden="true">
      <div class="tape">
        <span
          v-for="tick in bearing"
          :key="tick.value"
          :style="{ transform: 'translateX(' + tick.x + 'px)' }"
          :class="{ cardinal: tick.value % 45 === 0 }"
          >{{ tick.mark }}</span
        >
      </div>
      <b>{{ String(heading).padStart(3, '0') }}°</b>
    </div>
    <div v-if="!state.aiming && !state.inspecting && state.pace !== 'sprint'" class="reticle" aria-hidden="true">
      <i></i><i></i><i></i><i></i>
    </div>
    <div class="kit">
      <div class="readout">
        <button
          class="loadout"
          aria-label="切换武器"
          :title="state.weapon === 'HK416' ? '切换至 MP9 (Q)' : '切换至 HK416 (Q)'"
          @mousedown.prevent
          @click="$emit('action', 'swap')"
        >
          <strong>{{ state.weapon }}</strong>
          <span class="slot-number" aria-hidden="true">{{ state.weapon === 'HK416' ? '01' : '02' }}</span>
          <span class="reserve" aria-hidden="true">
            <kbd>Q</kbd>
            <svg
              class="next-weapon"
              viewBox="0 0 126 48"
              fill="currentColor"
              fill-rule="evenodd"
              aria-hidden="true"
            >
              <path
                v-if="state.weapon === 'MP9'"
                d="M2 21h1v-2h11v-3h6v2h4v-2h12v-2h5v-1h7v-2h3V9h-1V5h2V2h7v1h2v7h2v4h6v1h13v-2h10v2h4v-3l3-3v6h3v2h6v2h10v-1h6v6h-6v-1h-11v2h-9v2H67l.9 4.8 2.4 10-8.5 2.2-2.3-9.3-.5-4.4h-8l-4 11-7-1.4 4-10.5-3-1v-2h-5v-3H24v1H14L3 36H2Zm51-11h6V4h-6Zm-3 16 .6 2h7.1v-2Zm28-9h12v-.9H78Z"
              />
              <path
                v-else
                d="M25 19h6v-3h12v1h3v-2h5v-4h2V8h7V5h4v7h3v4h4v-2h2v2h14v3h4v1h6v6h-6v2h-7l-1 11-6 1-1-11h-8l-6 5h-8v3h-1v8h-7v-9h-3l1-9H29v-2h-4Zm30 12h6l4-3h-9Zm3-19h4V8h-2Z"
              />
            </svg>
          </span>
        </button>
        <span v-if="status" class="status">{{ status }}</span>
        <span class="slots" aria-hidden="true"
          ><i :class="{ chosen: state.weapon === 'HK416' }"></i><i :class="{ chosen: state.weapon === 'MP9' }"></i
        ></span>
      </div>
    </div>
    <div class="guidance">
      <button v-if="!locked" class="capture" @click="$emit('lock')">
        {{ blocked ? '拖动转向 · 重试锁定' : '点击画面锁定鼠标' }}
      </button>
      <div class="keys">
        <span><kbd>右键</kbd> 开镜</span><span><kbd>F</kbd> 检视</span>
        <button class="help" aria-keyshortcuts="H" @click="$emit('help')"><kbd>H</kbd> 键位</button>
        <button
          class="sound"
          :aria-label="state.muted ? '开启音效' : '关闭音效'"
          :title="state.muted ? '开启音效 (N)' : '关闭音效 (N)'"
          aria-keyshortcuts="N"
          @click="$emit('sound')"
        >
          <kbd>N</kbd><CampusGlyph :name="state.muted ? 'silent' : 'sound'" />
        </button>
      </div>
    </div>
    <div class="actions" role="group" aria-label="战术动作">
      <button
        v-for="[action, label, icon] in actions"
        :key="action"
        :aria-label="label"
        :title="label"
        :aria-pressed="action === 'aim' ? state.aiming : action === 'inspect' ? state.inspecting : undefined"
        @pointerdown.left.prevent="$emit('action', action)"
        @click="!$event.detail && $emit('action', action)"
      >
        <CampusGlyph v-if="icon" :name="icon" />
        <span v-else>{{ label }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.field {
  position: absolute;
  inset: 0;
  pointer-events: none;
  --gap: 5px;
  --gold: #ffcc71;
  --glass: rgb(12 19 25 / 70%);
  color: #fff;
  text-shadow:
    0 1px 4px #101716,
    0 1px 1px #172024;
}
.field:is([data-pace='run'], [data-pace='jump'], [data-pace='slide']) {
  --gap: 10px;
}
button {
  pointer-events: auto;
  border: none;
  color: inherit;
  font: inherit;
  padding: 0;
  background: transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  text-shadow: inherit;
  touch-action: none;
}
.reticle {
  position: absolute;
  top: 50%;
  left: 50%;
  filter: drop-shadow(0 1px 1px #07181f);
}
.reticle::before {
  content: '';
  position: absolute;
  inset: -1px;
  background: white;
  border-radius: 50%;
}
.reticle i {
  position: absolute;
  top: -0.875px;
  left: 0;
  width: 6px;
  height: 1.75px;
  background: rgb(255 255 255/0.9);
  transform-origin: left center;
  transform: rotate(var(--turn, 0deg)) translateX(var(--gap));
  transition: transform 0.1s;
}
.reticle i:nth-child(2) {
  --turn: 90deg;
}
.reticle i:nth-child(3) {
  --turn: 180deg;
}
.reticle i:nth-child(4) {
  --turn: 270deg;
}
.azimuth {
  position: absolute;
  top: var(--top);
  left: 50%;
  width: min(385px, 59vw);
  transform: translateX(-50%);
  height: 50px;
  text-align: center;
  font:
    600 11px/1.2 'Helvetica Neue',
    Arial,
    sans-serif;
  font-variant-numeric: tabular-nums;
}
.azimuth::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: calc(-1 * var(--top)) -29% -26px;
  background: radial-gradient(ellipse 50% 85% at 50% 0%, #0a1c2c99, transparent);
}
.tape {
  position: relative;
  height: 27px;
  overflow: hidden;
  mask-image: linear-gradient(90deg, transparent, #000 22% 78%, transparent);
}
.tape span {
  position: absolute;
  top: 0;
  left: calc(50% - 27.9px);
  width: 55.8px;
  height: 27px;
  line-height: 14px;
  color: rgb(255 255 255/0.93);
}
.tape span::after {
  content: '';
  position: absolute;
  top: 18px;
  left: calc(50% - 0.6px);
  width: 1.2px;
  height: 7px;
  background: #fff;
  box-shadow:
    18.6px 2px #ffffffa8,
    37.2px 2px #ffffffa8;
  filter: drop-shadow(0 1px 1px #18201b);
}
.tape span.cardinal {
  font-size: 14px;
  font-weight: 750;
  letter-spacing: 0.08em;
  color: #fff;
}
.azimuth b {
  display: inline-block;
  position: relative;
  padding: 4px 8px 2px;
  margin-top: 7px;
  font-size: 13px;
  color: var(--gold);
  letter-spacing: 0.06em;
  background: rgb(9 17 23/0.66);
  border-radius: 2px;
  text-shadow: none;
}
.azimuth b::before {
  content: '';
  position: absolute;
  bottom: 100%;
  left: calc(50% - 4px);
  border-inline: 4px solid transparent;
  border-bottom: 5px solid var(--gold);
}
.kit {
  position: absolute;
  right: var(--right);
  bottom: var(--bottom);
}
.readout {
  display: grid;
  grid-template-columns: auto auto;
  align-items: end;
  position: relative;
  min-width: 159px;
}
.readout::before {
  content: '';
  position: absolute;
  inset: -38px calc(-1 * var(--right)) calc(-1 * var(--bottom)) -97px;
  background: radial-gradient(ellipse 85% 100% at 87% 88%, #09121dd6, transparent);
}
.loadout {
  position: relative;
  min-height: 44px;
  align-items: center;
  gap: 7px;
  letter-spacing: 0.035em;
  justify-content: space-between;
  grid-column: 1/-1;
}
.reserve {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-left: 7px;
  color: #fff;
}
.reserve kbd {
  font-size: 11px;
  margin-left: auto;
}
.slot-number {
  color: var(--gold);
  font:
    650 11px/1 Arial,
    sans-serif;
  align-self: start;
  margin-top: 10px;
}
.loadout .next-weapon {
  width: 80px;
  opacity: 0.92;
  filter: drop-shadow(0 1px 2px #1119);
}
.loadout strong {
  font:
    760 20px/1.2 'Helvetica Neue',
    Arial,
    sans-serif;
}
.status {
  position: absolute;
  top: -9px;
  left: 1px;
  font: 600 12px/1 var(--font-sans);
  letter-spacing: 0.12em;
  color: var(--gold);
}
.slots {
  display: flex;
  gap: 4px;
  grid-column: 1/-1;
  position: relative;
  height: 3px;
}
.slots i {
  flex: 1;
  background: rgb(225 242 249/0.41);
  box-shadow: 0 1px 3px #161e22a6;
}
.slots .chosen {
  background: var(--gold);
}
.guidance {
  position: absolute;
  bottom: var(--bottom);
  left: var(--left);
  display: grid;
  justify-items: start;
  gap: 5px;
  font-size: 12px;
  font-weight: 550;
  letter-spacing: 0.025em;
}
.capture,
.keys {
  display: flex;
  align-items: center;
  background: linear-gradient(100deg, rgba(9, 18, 25, 0.89), rgba(9, 18, 25, 0.64));
  padding: 0 11px;
  border-radius: 4px;
}
.capture {
  gap: 8px;
  color: #ffe1a6;
  min-height: 33px;
}
.keys {
  gap: 15px;
  min-height: 37px;
}
.keys span {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
.keys kbd {
  font-size: 11px;
  border-radius: 2px;
}
.help,
.sound {
  min-height: 34px;
}
.sound {
  min-width: 26px;
  justify-content: center;
}
.sound svg {
  width: 17px;
  height: 17px;
}
.locked .keys {
  background: none;
  padding-inline: 0;
  position: relative;
}
.locked .guidance::before {
  content: '';
  position: absolute;
  inset: -36px -87px calc(-1 * var(--bottom)) calc(-1 * var(--left));
  background: radial-gradient(ellipse 89% 110% at 19% 88%, #09121dba, transparent);
}
.locked .keys kbd {
  background: rgba(13, 22, 27, 0.48);
}
.locked .keys button {
  pointer-events: none;
}
.locked .guidance {
  transition: opacity 0.15s;
}
.locked:is(.focused, .checking) .guidance {
  opacity: 0;
}
.actions {
  display: none;
}
@media (pointer: coarse) {
  .actions {
    position: absolute;
    bottom: var(--bottom);
    right: var(--right);
    display: grid;
    grid-template-columns: repeat(3, min(15vw, 56px));
    gap: 7px;
  }
  .actions button {
    flex-direction: column;
    gap: 1px;
    background: var(--glass);
    box-shadow: inset 0 0 0 1px #fff5;
    justify-content: center;
    height: clamp(44px, 7vh, 56px);
    font-size: 11px;
    font-weight: 600;
    border-radius: 35%;
    -webkit-touch-callout: none;
  }
  .actions svg {
    width: 25px;
    height: 25px;
  }
  .actions span {
    font-size: 14px;
    letter-spacing: 0.03em;
  }
  .actions button:is(:active, [aria-pressed='true']) {
    background: rgb(10 17 23/0.92);
    color: var(--gold);
    box-shadow: inset 0 0 0 2px var(--gold);
  }
  .kit {
    bottom: calc(var(--bottom) + clamp(88px, 14vh, 112px) + 15px);
  }
  .guidance {
    bottom: auto;
    top: calc(var(--top) + 54px);
    right: var(--right);
    left: auto;
  }
  .capture,
  .help,
  .keys span,
  .reserve,
  .sound kbd {
    display: none;
  }
  .keys {
    padding: 0;
    border-radius: 50%;
    background: var(--glass);
  }
  .keys .sound {
    width: 44px;
    height: 44px;
    justify-content: center;
  }
  .readout {
    min-width: 84px;
  }
  .readout::before {
    inset: -11px 0 0 -29px;
    background: radial-gradient(ellipse at 64% 57%, #07121ca1, transparent 71%);
  }
  .loadout {
    min-height: 31px;
    pointer-events: none;
    gap: 7px;
  }
  .loadout strong {
    font-size: 14px;
  }
  .status {
    font-size: 11px;
    top: -9px;
  }
}
@media (max-height: 440px) {
  .capture,
  .keys span,
  .keys .help {
    display: none;
  }
  .kit .readout {
    min-width: 90px;
  }
  .kit .loadout strong {
    font-size: 13px;
  }
  .kit .reserve {
    display: none;
  }
}
@media (max-width: 610px) and (pointer: fine) {
  .keys span,
  .reserve {
    display: none;
  }
  .readout {
    min-width: 82px;
  }
  .loadout {
    justify-content: space-between;
  }
  .azimuth {
    width: 38vw;
  }
}
@media (prefers-reduced-motion: reduce) {
  .field * {
    transition: none;
  }
}
</style>
