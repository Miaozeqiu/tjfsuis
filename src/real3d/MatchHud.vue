<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import CampusGlyph from '../campus/CampusGlyph.vue'
import type { State } from '../binhai3d/tour'
import type { FootAction } from './firstPerson'
import { belt, lowAmmo } from './strafe'

const props = defineProps<{ state: State; locked: boolean; blocked: boolean }>()
const emit = defineEmits<{
  action: [action: FootAction]
  trigger: [down: boolean, heavy?: boolean]
  inspect: [down: boolean]
  jump: [down: boolean]
  help: []
  lock: []
  sound: []
  models: []
}>()
type Move = FootAction | 'models' | 'heavy'
function activate(action: Move) {
  if (action === 'heavy') return tap(true)
  if (action === 'models') emit('models')
  else emit('action', action)
}
const armed = computed(() => props.state.rounds !== undefined)
const low = computed(() => armed.value && lowAmmo(props.state.rounds!, props.state.capacity!))
const fireHint = computed(() => {
  if (props.state.melee) return props.blocked ? 'J 轻击 · K 重击' : '左键轻击 · 右键重击'
  const key = props.blocked ? 'J' : '左键'
  return props.state.automatic ? '按住' + key + '连射' : key + '单发'
})
let jumpPointer: number | undefined
let inspectPointer: number | undefined
function startMove(action: Move, e: PointerEvent) {
  if (action === 'heavy') return press(e, true)
  if (action !== 'jump' && action !== 'inspect') return activate(action)
  if ((action === 'jump' ? jumpPointer : inspectPointer) !== undefined) return
  const button = e.currentTarget as HTMLElement
  button.setPointerCapture(e.pointerId)
  if (action === 'jump') {
    jumpPointer = e.pointerId
    emit('jump', true)
  } else {
    inspectPointer = e.pointerId
    emit('inspect', true)
  }
}
function releaseMove(e?: PointerEvent) {
  if (jumpPointer !== undefined && (!e || e.pointerId === jumpPointer)) {
    jumpPointer = undefined
    emit('jump', false)
  }
  if (inspectPointer !== undefined && (!e || e.pointerId === inspectPointer)) {
    inspectPointer = undefined
    emit('inspect', false)
  }
  release(e)
}
let finger: number | undefined
function press(e: PointerEvent, heavy = false) {
  if (finger !== undefined) return
  const button = e.currentTarget as HTMLElement
  button.setPointerCapture(e.pointerId)
  finger = e.pointerId
  emit('trigger', true, heavy)
}
function release(e?: PointerEvent) {
  if (finger === undefined || (e && e.pointerId !== finger)) return
  finger = undefined
  emit('trigger', false)
}
function tap(heavy = false) {
  emit('trigger', true, heavy)
  emit('trigger', false)
}
watch(
  () => props.state.weapon,
  () => releaseMove(),
)
onBeforeUnmount(() => releaseMove())
const speed = computed(() => props.state.velocity ?? 0)
const stance = computed(() => {
  const s = props.state
  if (s.pace === 'jump') return (s.hops ?? 0) > 1 ? '连跳 ×' + s.hops : '腾空'
  if (s.pace === 'crouch') return '蹲姿'
  if (s.quiet) return '静步'
  return speed.value > 0 ? '跑动' : '静止'
})
const cross = computed(() => {
  const base =
    props.state.pace === 'jump'
      ? 14
      : (props.state.pace === 'crouch' ? 2 : 3) + Math.min(7, speed.value * 0.03)
  return base + (props.state.recoil || 0)
})
const actions = computed(
  () =>
    [
      props.state.inspectable
        ? (['inspect', '检视', props.state.inspecting] as const)
        : (['models', '模型', false] as const),
      props.state.melee
        ? (['heavy', '重击', props.state.swinging === 'stab'] as const)
        : props.state.reloadable
          ? (['reload', '换匣', props.state.reloading] as const)
          : (['swap', '切回', false] as const),
      ['quiet', '静步', props.state.quiet],
      ['crouch', props.state.pace === 'crouch' ? '起身' : '蹲下', props.state.pace === 'crouch'],
      ['jump', '跳跃', props.state.pace === 'jump'],
    ] as const,
)
</script>

<template>
  <div
    class="match"
    :data-pace="state.pace"
    :class="{ locked, armed, melee: state.melee }"
    :data-swing="state.swinging"
  >
    <div
      v-if="!state.inspecting && !state.reloading"
      class="cross"
      :style="{ '--spread': cross + 'px' }"
      aria-hidden="true"
    >
      <i></i><i></i><i></i><i></i>
    </div>
    <div
      class="velocity"
      :class="{ chain: (state.hops ?? 0) > 1 }"
      :aria-label="stance"
      :data-hops="state.hops"
    >
      <span class="speed">{{ speed }}</span
      ><span class="units">u/s</span>
      <span class="stance">{{ stance }}</span>
      <span class="track" aria-hidden="true">
        <i :style="{ transform: 'scaleX(' + Math.min(1, speed / 250) + ')' }"></i>
        <i
          v-if="speed > 250"
          class="gain"
          :style="{ transform: 'scaleX(' + Math.min(1, speed / 250 - 1) + ')' }"
        ></i>
      </span>
    </div>
    <div class="belt" role="group" aria-label="随身装备">
      <button
        v-for="(item, i) in belt"
        :key="item"
        :aria-label="state.localNames?.[item] || item"
        :aria-pressed="state.weapon === item"
        :title="(state.localNames?.[item] || item) + ' (' + (i + 1) + ')'"
        :aria-keyshortcuts="String(i + 1)"
        @mousedown.prevent
        @click="$emit('action', item)"
      >
        <span v-if="state.weapon === item" class="name">{{
          state.reloading ? '换匣' : state.inspecting ? '检视' : state.localNames?.[item] || item
        }}</span>
        <svg viewBox="0 0 136 44" fill="currentColor" fill-rule="evenodd" aria-hidden="true">
          <path
            v-if="!i"
            d="M2 18h9l1-2h3l2-8h2v7l6 2h8v-3l6-4h9l2-1h15l3-2h5v2l23 1 2 2 8 2 25 1 2 2v15h-4l-21-10-10-1-1-2h-5l2 14-7 2-4-11h-8l-2-4h-1q-3 12-11 19l-7-5q7-6 8-14H39l-1-1H3Zm21-1-3-2v2Zm14-2h10v-3h-7Zm40 5v3h6v-3h-2v2l-2-2ZM4 16H2v-1h4v1Z"
          />
          <path
            v-else-if="i === 1"
            d="M56 11h3l2-3h3l1 2h40V8h4l2 3 6 1 1 7-4 3h-6l7 15-1 2H98l-4-13-2 2H81l-4-6H62v-2l-6-1Zm24 11 2 4h10l-2-4h-4l1 3-3-1-1-2Zm21-9v5h1v-5Zm4 0v5h1v-5Z"
          />
          <path
            v-else
            d="M22 14q12 2 26 0l18 1 7 3 4-1h10c9 0 23 5 31 5l13-3 2 5-6 4-24 1-27-3-5-3H53l-7 1Q33 24 22 14Zm10 4 16 3 16-2Zm46 2v2h5v-2Zm9 0v3l9 1v-2Zm13 3v2l8 1v-2Zm13 2v2l10-1v-2Z"
          />
        </svg>
        <span class="slot">{{ i + 1 }}</span>
      </button>
    </div>
    <div
      v-if="armed"
      class="ammo"
      :class="{ low }"
      :aria-label="'剩余 ' + state.rounds + ' 发，弹匣容量 ' + state.capacity + ' 发'"
    >
      <span v-if="!state.rounds && !state.reloading" class="empty">空仓<span> · R 换匣</span></span>
      <strong>{{ state.rounds }}</strong
      ><span class="total">/ {{ state.capacity }}</span>
    </div>
    <div class="guide">
      <button class="lock" v-if="!locked" @click="$emit('lock')">
        {{ blocked ? '拖动转向 · 重试锁定' : '点击画面锁定鼠标'
        }}<span v-if="armed || state.melee">{{ fireHint }}</span>
      </button>
      <div class="keys">
        <span><kbd>Shift</kbd> 静步</span>
        <span v-if="state.inspectable"><kbd>F</kbd> 检视</span>
        <button v-if="state.wardrobe || !state.inspectable" @click="emit('models')" aria-keyshortcuts="L">
          <kbd>L</kbd> {{ state.wardrobe ? '换装' : '模型' }}
        </button>
        <span v-if="state.inspecting && (state.melee || state.rounds === state.capacity)"
          ><kbd>R</kbd> 打断</span
        >
        <span v-else-if="state.reloadable && state.rounds !== state.capacity"><kbd>R</kbd> 换匣</span>
        <span><kbd>Q</kbd> 切回</span>
        <button @click="$emit('help')" aria-keyshortcuts="H"><kbd>H</kbd> 键位</button>
        <button
          class="sound"
          @click="$emit('sound')"
          :aria-label="state.muted ? '开启音效' : '关闭音效'"
          aria-keyshortcuts="N"
        >
          <kbd>N</kbd><CampusGlyph :name="state.muted ? 'silent' : 'sound'" />
        </button>
      </div>
    </div>
    <div class="moves" role="group" aria-label="身法与装备动作">
      <button
        v-for="[action, label, on] in actions"
        :key="action"
        :class="action"
        :aria-pressed="on"
        :aria-keyshortcuts="
          action === 'jump' ? 'Space' : action === 'heavy' ? 'K' : action === 'inspect' ? 'F' : undefined
        "
        @pointerdown.left.prevent="startMove(action, $event)"
        @pointerup="releaseMove"
        @pointercancel="releaseMove"
        @lostpointercapture="releaseMove"
        @contextmenu.prevent
        @click="!$event.detail && activate(action)"
      >
        {{ label }}
      </button>
      <button
        v-if="armed || state.melee"
        :class="state.melee ? 'light' : 'fire'"
        :aria-pressed="state.melee ? state.swinging === 'slash' : undefined"
        aria-keyshortcuts="J"
        @pointerdown.left.prevent="press"
        @pointerup="release"
        @pointercancel="release"
        @lostpointercapture="release"
        @contextmenu.prevent
        @click="!$event.detail && tap()"
      >
        {{ state.melee ? '轻击' : '开火' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.match {
  --active: #8dffe2;
  --shade: rgb(7 21 30 / 78%);
  position: absolute;
  inset: 0;
  pointer-events: none;
  color: white;
  text-shadow: 0 1px 3px #07161e;
  background: linear-gradient(transparent calc(100% - 130px), rgb(5 17 24 / 0.4));
  font: 600 13px/1.25 var(--font-sans);
  font-variant-numeric: tabular-nums;
}
.match button {
  pointer-events: auto;
  touch-action: manipulation;
  cursor: pointer;
  color: inherit;
  font: inherit;
  border: 0;
  border-radius: 0;
  padding: 0;
  background: transparent;
  text-shadow: inherit;
}
.match button:focus-visible {
  outline: 2px solid var(--active);
  outline-offset: 1px;
}
.cross {
  position: absolute;
  top: 50%;
  left: 50%;
  color: #58ffd0;
  filter: drop-shadow(0 0 1px #071f28);
}
.cross i {
  position: absolute;
  inset: -1px auto auto -1px;
  height: 2px;
  width: 6px;
  transform-origin: 1px 1px;
  transform: rotate(var(--a, 0deg)) translateX(var(--spread));
  background: currentColor;
  box-shadow: 0 0 0 1px #122a36a6;
}
.cross i:nth-child(2) {
  --a: 90deg;
}
.cross i:nth-child(3) {
  --a: 180deg;
}
.cross i:nth-child(4) {
  --a: 270deg;
}
.velocity {
  position: absolute;
  left: var(--left);
  bottom: calc(var(--bottom) + 3px);
  display: flex;
  align-items: baseline;
  width: 132px;
  gap: 5px;
  padding-bottom: 8px;
}
.speed {
  font:
    italic 800 34px/0.96 Arial,
    sans-serif;
  letter-spacing: -0.04em;
}
.units {
  font:
    italic 700 14px/1 Arial,
    sans-serif;
}
.stance {
  white-space: nowrap;
  color: var(--active);
  margin-left: auto;
}
.track {
  position: absolute;
  inset: auto 0 0;
  height: 4px;
  background: #ffffff52;
  box-shadow: 0 1px 4px #0b202b80;
  transform: skew(-23deg);
}
.track i {
  display: block;
  height: 100%;
  background: var(--active);
  transform-origin: left;
}
.track .gain {
  position: absolute;
  inset: 0;
  background: #ffcf76;
}
.chain .stance {
  color: #ffdf9c;
}
.belt {
  position: absolute;
  bottom: var(--bottom);
  right: var(--right);
  display: grid;
  justify-items: end;
  gap: 1px;
}
.belt button {
  position: relative;
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: end;
  padding: 1px 10px 1px 19px;
  border-inline-end: 3px solid #ffffff4a;
  background: linear-gradient(90deg, transparent, #09171d97);
}
.belt svg {
  width: 108px;
  height: 35px;
  filter: drop-shadow(0 2px 2px #061a24a8);
}
.name {
  white-space: nowrap;
  max-width: min(14ch, 22vw);
  overflow: hidden;
  text-overflow: ellipsis;
  margin-right: -6px;
}
.belt button:not(:first-child) .name {
  margin-right: -28px;
}
.slot {
  font:
    700 14px/1 Arial,
    sans-serif;
}
.belt button[aria-pressed='true'] {
  color: var(--active);
  border-color: currentColor;
  background: linear-gradient(90deg, transparent, #132a2f99 32%, #07171edd);
}
.armed .belt {
  bottom: calc(var(--bottom) + 48px);
}
.ammo {
  position: absolute;
  bottom: var(--bottom);
  right: var(--right);
  display: flex;
  align-items: baseline;
  gap: 7px;
  padding: 3px 10px 3px 28px;
  line-height: 1;
  color: var(--active);
  border-inline-end: 3px solid currentColor;
  background: linear-gradient(90deg, transparent, #07171edd 65%);
}
.ammo strong {
  font:
    bold 36px/1 Arial,
    sans-serif;
}
.ammo .total {
  white-space: pre;
  font:
    bold 17px/1 Arial,
    sans-serif;
  color: #f5ffff;
}
.ammo.low {
  color: #ffd07b;
}
.ammo .empty {
  align-self: center;
}
.guide {
  position: absolute;
  bottom: var(--bottom);
  left: 50%;
  transform: translateX(-50%);
  display: grid;
  justify-items: center;
  gap: 7px;
  white-space: nowrap;
  font-size: 12px;
}
.guide .lock {
  background: var(--shade);
  padding: 8px 14px;
  border-radius: 3px;
}
.guide .lock span::before {
  content: ' · ';
}
.keys,
.keys button,
.keys span {
  display: flex;
  align-items: center;
  gap: 5px;
}
.keys {
  gap: 13px;
}
.keys button {
  min-height: 28px;
}
.keys kbd {
  font:
    700 11px/1 Arial,
    sans-serif;
  padding: 4px 5px;
  border: 1px solid #fff5;
  background: var(--shade);
  border-radius: 3px;
}
.sound svg {
  width: 17px;
  height: 17px;
}
.moves {
  display: none;
}
.locked .guide {
  display: none;
}
@media (hover: hover) {
  .match button:hover {
    color: var(--active);
    background: #0a232fcc;
  }
}
@media (pointer: fine) and (max-width: 850px) {
  .keys span {
    display: none;
  }
  .velocity {
    width: 108px;
  }
  .chain .units {
    display: none;
  }
  .chain .stance {
    font-size: 12px;
  }
  .belt svg {
    width: 89px;
    height: 31px;
  }
}
@media (pointer: fine) and (max-width: 640px) {
  .guide {
    left: var(--left);
    transform: none;
    bottom: calc(var(--bottom) + 58px);
    justify-items: start;
  }
  .belt .name {
    display: none;
  }
}
@media (pointer: fine) and (max-width: 390px) {
  .guide .lock {
    display: grid;
    width: 100%;
    padding: 6px 8px;
    gap: 3px;
  }
  .guide .lock span::before {
    content: none;
  }
  .keys {
    gap: 5px;
  }
  .belt svg {
    width: 72px;
  }
}
@media (pointer: coarse) {
  .empty span,
  .guide {
    display: none;
  }
  .ammo {
    bottom: calc(var(--bottom) + 161px);
    padding: 2px 6px 2px 22px;
  }
  .ammo strong {
    font-size: 25px;
  }
  .ammo .total {
    font-size: 14px;
  }
  .belt,
  .armed .belt {
    display: flex;
    gap: 3px;
    bottom: calc(var(--bottom) + 112px);
    background: var(--shade);
    border-radius: 5px;
    overflow: hidden;
  }
  .belt button {
    width: 60px;
    height: 44px;
    display: grid;
    place-items: center;
    padding: 0;
    background: transparent;
    border: 0;
    border-bottom: 3px solid transparent;
  }
  .belt button[aria-pressed='true'] {
    background: #184849;
  }
  .belt .name,
  .slot {
    display: none;
  }
  .belt svg {
    width: 55px;
    height: 24px;
  }
  .belt button:nth-child(2) svg {
    transform: translateX(-7px) scale(1.22);
  }
  .moves {
    position: absolute;
    display: grid;
    gap: 6px;
    align-items: stretch;
    right: var(--right);
    bottom: var(--bottom);
    grid-template: 48px 48px / repeat(3, 58px);
  }
  .moves button {
    background: var(--shade);
    border: 1px solid #ffffff38;
    border-radius: 8px;
    font-size: 14px;
    touch-action: none;
  }
  .moves .light,
  .moves .fire {
    background: #134b46f5;
    color: #b6ffee;
    font-weight: 700;
    border-color: #8dffe2b5;
    -webkit-touch-callout: none;
    user-select: none;
  }
  .moves button:is(:active, [aria-pressed='true']) {
    background: #0d262ddb;
    color: var(--active);
    border-color: currentColor;
  }
  .match:not(.armed):not(.melee) .moves .jump {
    grid-area: 1/3/3/4;
  }
  .melee .moves .light,
  .armed .moves .fire {
    grid-area: 2/3/3/4;
  }
  .velocity {
    width: 94px;
    bottom: calc(var(--bottom) + clamp(88px, 24vw, 110px) + 18px);
  }
  .speed {
    font-size: 26px;
  }
  .units {
    font-size: 12px;
  }
  .stance {
    font-size: 11px;
  }
  .chain .units {
    display: none;
  }
  .chain {
    gap: 2px;
  }
  .moves .heavy,
  .moves .inspect,
  .moves .jump {
    -webkit-touch-callout: none;
    user-select: none;
  }
}
@media (pointer: coarse) and (max-width: 355px) {
  .moves {
    grid-template-columns: repeat(3, 52px);
  }
  .belt button {
    width: 54px;
  }
}
@media (pointer: coarse) and (max-height: 395px) {
  .ammo {
    right: calc(var(--right) + 199px);
    bottom: calc(var(--bottom) + 50px);
  }
  .belt,
  .armed .belt {
    bottom: var(--bottom);
    right: calc(var(--right) + 199px);
  }
  .velocity {
    left: calc(var(--left) + 112px);
    bottom: calc(var(--bottom) + 5px);
  }
}
@media (pointer: coarse) and (max-height: 395px) and (max-width: 630px) {
  .velocity {
    left: var(--left);
    bottom: calc(var(--bottom) + 125px);
  }
}
</style>
