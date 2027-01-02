<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import type { RoomState } from '../online/session'
import KillMedal from './KillMedal.vue'
import WeaponMark from './WeaponMark.vue'
import CampusGlyph from '../campus/CampusGlyph.vue'
import type { State } from '../binhai3d/tour'
import type { FootAction } from './firstPerson'
import { weapons } from './arsenal'
import { gearSlots, lowAmmo } from './strafe'

const props = defineProps<{ state: State; room?: RoomState; locked: boolean; blocked: boolean }>()
const emit = defineEmits<{
  action: [action: FootAction]
  trigger: [down: boolean, heavy?: boolean]
  inspect: [down: boolean]
  jump: [down: boolean]
  help: []
  lock: []
  sound: []
  models: []
  arsenal: []
}>()
type Move = FootAction | 'models' | 'heavy'
function activate(action: Move) {
  if (action === 'heavy') return tap(true)
  if (action === 'models') emit('models')
  else emit('action', action)
}
const belt = computed(() => gearSlots.slice(0, props.state.loadout?.length ?? 3))
const weapon = computed(() => weapons[props.state.weaponId ?? 0]!)
const altFire = computed(() => !!(props.state.throwable || weapon.value.altInterval))
const alternate = computed(() => {
  const name = props.state.alternate
  if (name === '安装消音器') return '安装'
  if (name === '拆下消音器') return '拆下'
  if (props.state.scoped === 1 && weapon.value.scope?.length === 2) return '放大'
  return name
})
const armed = computed(() => props.state.rounds !== undefined)
const low = computed(() => armed.value && lowAmmo(props.state.rounds!, props.state.capacity!))
const fireHint = computed(() => {
  if (props.state.melee) return props.blocked ? 'J 轻击 · X 重击' : '左键轻击 · X 重击'
  const key = props.blocked ? 'J' : '左键'
  if (weapon.value.altInterval) return '按住' + key + '蓄力 · X 速射'
  if (props.state.throwable) return key + '高抛 · X 低抛'
  if (props.state.burst) return key + '三连发 · X 切换'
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
    :class="{ locked, armed, melee: state.melee, online: !!room }"
    :data-swing="state.swinging" :data-weapon="state.weaponId"
  >
    <div v-if="!room && state.flash" class="flash" :style="{opacity:Math.min(.94,state.flash*1.3)}" aria-hidden="true"></div>
    <div v-if="state.scoped" class="optics" aria-hidden="true" :class="{dot:weapon.group!=='sniper'}">
      <div class="lens"><i></i></div>
    </div>
    <div
      v-else-if="!state.inspecting && !state.reloading"
      class="cross"
      :style="{ '--spread': cross + 'px' }"
      aria-hidden="true"
    >
      <i></i><i></i><i></i><i></i>
    </div>
    <div class="loadout">
      <button v-if="state.arsenal" class="open-library" aria-label="武器库" aria-keyshortcuts="B" @click="emit('arsenal')"><kbd>B</kbd> 武器库</button>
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
        <WeaponMark :weapon="state.loadout?.[i]??i" />
        <span class="slot">{{ i + 1 }}</span>
      </button>
      </div>
    </div>
    <div class="readout">
      <div class="wing">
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
        <div v-if="room" class="health" :class="{ danger: room.hp <= 34 }" role="meter"
          aria-label="生命值" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="room.hp">
          <span v-if="room.shield" class="protection">出生保护</span>
          <strong>{{ room.hp }}</strong>
          <span class="gauge"><i :style="{ transform: 'scaleX(' + room.hp / 100 + ')' }"></i></span>
        </div>
      </div>
      <KillMedal :kills="room?.kills ?? 0" :online="!!room" />
      <div class="wing">
        <div
          v-if="armed"
          class="ammo"
          :class="{ low }"
          :aria-label="'剩余 ' + state.rounds + ' 发，弹匣容量 ' + state.capacity + ' 发'"
        >
          <span v-if="state.cooldown" class="empty">冷却 {{state.cooldown}} 秒</span>
          <span v-else-if="state.primed" class="empty">松开投掷</span>
          <span v-else-if="state.alternate && locked && state.rounds && !state.cyclingBolt" class="empty alt-hint">X　{{state.alternate==='开镜'?alternate:state.alternate}}</span>
          <span v-else-if="!state.rounds && !state.reloading && state.reloadable" class="empty">空仓<span> · R 换匣</span></span>
          <strong>{{ state.rounds }}</strong>
          <span class="total"><span aria-hidden="true">/ </span>{{ state.capacity }}</span>
          <svg v-if="state.reloadable" class="cartridges" viewBox="0 0 18 20" fill="currentColor" aria-hidden="true">
            <path d="M2 1h12l3 2-3 2H2zM2 8h12l3 2-3 2H2zM2 15h12l3 2-3 2H2z" />
          </svg>
        </div>
        <span v-else-if="state.melee && locked" class="heavy-key"><kbd>X</kbd> 重击</span>
      </div>
    </div>
    <div class="guide">
      <button class="lock" v-if="!locked" @click="$emit('lock')">
        {{ blocked ? '左键拖动转向 · 重试锁定' : '点击锁定鼠标，移动即可转向'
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
      <button v-if="alternate" class="secondary" :disabled="state.cyclingBolt" @pointerdown.left.prevent="startMove(altFire?'heavy':'alternate',$event)"
        @pointerup="releaseMove" @lostpointercapture="releaseMove" @pointercancel="releaseMove" @contextmenu.prevent
        @click="!$event.detail && activate(altFire?'heavy':'alternate')">{{alternate}}</button>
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
        {{ state.melee ? '轻击' : state.throwable?'高抛':'开火' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.flash {
  position: absolute;
  inset: 0;
  background: #e9edee;
  transition: opacity 0.1s;
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
  .flash {
    background: #73787e;
  }
}
.match {
  --active: #bfdeff;
  --coin: clamp(44px, 5.65vh, 68px);
  --digits: clamp(30px, 4.2vh, 46px);
  --action-bottom: var(--match-controls, var(--bottom));
  --shade: rgb(7 21 30 / 78%);
  position: absolute;
  inset: 0;
  pointer-events: none;
  color: white;
  text-shadow: 0 1px 3px #07161e;
  background: linear-gradient(transparent calc(100% - 136px), rgb(5 14 24 / .48));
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
.online .velocity {
  position: fixed;
  left: var(--left);
  bottom: calc(var(--action-bottom) + 3px);
}
.velocity {
  position: relative;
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
  display: grid;
  justify-items: end;
  gap: 1px;
}
.loadout {
  position: absolute;
  bottom: var(--action-bottom);
  right: var(--right);
  display: grid;
  justify-items: end;
  gap: 1px;
}
.loadout button {
  position: relative;
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: end;
  padding: 1px 10px 1px 19px;
  border-inline-end: 3px solid #ffffff4a;
  background: linear-gradient(90deg, transparent, #09171d97);
}
.belt .weapon-mark {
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
  margin-right: -5px;
}
.match .open-library {
  align-items: center;
  justify-content: flex-end;
  gap: 7px;
  min-height: 32px;
  font-size: 13px;
}
.open-library kbd {
  font: 700 12px/1 Arial;
  border: 1px solid #fff7;
  border-radius: 3px;
  padding: 3px 5px;
}
.locked .open-library {
  opacity: 0.85;
}
.optics {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
}
.lens {
  width: 94vmin;
  aspect-ratio: 1;
  border-radius: 50%;
  position: relative;
  overflow: hidden;
  background: radial-gradient(circle, transparent 53%, #0002 65%, #0009 70%);
  box-shadow:
    0 0 0 150vmax #020407,
    inset 0 0 2vmin #040609;
  outline: 2px solid #040609;
}
.optics:not(.dot) .lens::before,
.optics:not(.dot) .lens::after {
  content: '';
  position: absolute;
  top: calc(50% - 0.5px);
  left: 0;
  width: 100%;
  height: 1px;
  background: #111;
  box-shadow: 0 0 0.5px #222;
}
.optics:not(.dot) .lens::after {
  transform: rotate(90deg);
}
.dot .lens {
  width: 64vmin;
  box-shadow: none;
  outline: none;
  background: none;
}
.dot i {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: clamp(2.5px,.47vmin,6px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: #adff8f;
  box-shadow:
    0 0 1px 1px #0b481fba,
    0 0 .55vmin .13vmin #31de5aaa;
}
@media (prefers-reduced-motion: no-preference) {
  .dot i { animation: sight-in .12s ease-out both }
  @keyframes sight-in {
    0%, 46% { opacity: 0 }
    100% { opacity: 1 }
  }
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
.readout {
  position: absolute;
  inset: auto var(--right) var(--bottom) var(--left);
  margin: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--coin) minmax(0, 1fr);
  align-items: center;
  max-width: clamp(370px, 37vw, 640px);
  color: var(--active);
  text-shadow: 0 2px 4px #041426e0, 0 0 14px #081a33c7;
}
.wing {
  display: flex;
  align-items: center;
  gap: 12px;
}
.wing:first-child::after, .wing:last-child::before {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(to right, #bedfff1f, #dbefffdb);
  box-shadow: 0 1px 1px #071c3d55;
}
.wing:last-child::before { transform: scaleX(-1); }
.health, .ammo {
  position: relative;
  display: flex;
  align-items: center;
  font-size: var(--digits);
  line-height: 1;
}
.health {
  min-width: max(50px, 1.9em);
  justify-content: center;
  padding-bottom: .12em;
}
.readout strong {
  font-weight: 900;
  line-height: 1.18;
  letter-spacing: -.045em;
}
.gauge {
  position: absolute;
  height: .12em;
  inset: auto 0 0;
  background: #370d10a6;
  box-shadow: 0 1px 2px #07111c80;
}
.gauge i { display: block; height: 100%; background: currentColor; transform-origin: left; }
.danger { color: #ff6651; }
.ammo.low { color: #ffbd65; }
.total {
  font-size: .52em;
  font-weight: 800;
  padding: .14em 0 .14em .38em;
  margin-left: .46em;
  border-left: 2px solid #07162188;
}
.cartridges {
  height: .46em;
  margin-left: .22em;
  filter: drop-shadow(0 1px 2px #041426bf);
}
.empty, .protection {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  bottom: calc(100% + 6px);
  white-space: nowrap;
  padding: 3px 5px;
  font: 700 12px/1.3 var(--font-sans);
  background: #0a1725b5;
}
.protection { color: #ffdb8d; }
.guide {
  position: absolute;
  bottom: calc(var(--bottom) + 2 * var(--coin));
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
.heavy-key {
  white-space: nowrap;
  font-size: 14px;
}
.keys kbd, .heavy-key kbd {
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
  .belt .weapon-mark {
    width: 89px;
    height: 31px;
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
  .belt .weapon-mark {
    width: 72px;
  }
}
@media (pointer: coarse) {
  .heavy-key,
  .open-library kbd,
  .alt-hint {
    display: none;
  }
  .match .loadout .open-library {
    font-size: 12px;
    color: #a4ebdc;
    justify-content: center;
    min-height: 44px;
    padding: 0;
  }
  .moves .secondary {
    position: absolute;
    grid-area: auto;
    right: calc(100% + 6px);
    top: 0;
    width: 48px;
    height: 48px;
    touch-action: none;
  }
  .empty span,
  .guide {
    display: none;
  }
  .belt {
    display: flex;
    gap: 3px;
  }
  .loadout {
    display: flex;
    gap: 3px;
    bottom: calc(var(--action-bottom) + 112px);
    background: var(--shade);
    border-radius: 5px;
    overflow: hidden;
  }
  .loadout button {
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
  .belt .weapon-mark {
    width: 55px;
    height: 24px;
  }
  .belt button:first-child svg.weapon-mark {
    transform: translateX(-7px) scale(1.22);
  }
  .moves {
    position: absolute;
    display: grid;
    gap: 6px;
    align-items: stretch;
    right: var(--right);
    bottom: var(--action-bottom);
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
  .moves button:disabled {
    opacity: .5;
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
  .online .velocity {
    bottom: calc(var(--action-bottom) + clamp(88px, 24vw, 110px) + 14px);
  }
  .velocity { width: 94px; }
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
  .loadout button {
    width: 54px;
  }
}
@media (max-width: 850px), (max-height: 530px) {
  .match { --digits: 26px; --coin: 38px; }
  .readout { max-width: 335px; }
  .wing { gap: 6px; }
  .empty, .protection { font-size: 10px; }
}
@media (pointer: coarse) and (min-width: 540px) {
  .readout {
    left: calc(var(--left) + 120px);
    right: calc(var(--right) + 198px);
  }
}
@media (pointer: coarse) and (min-width: 790px) {
  .readout { left: calc(var(--left) + 198px); }
}
@media (max-width: 680px) {
  .match { --digits: 23px; --coin: 34px; }
  .readout { max-width: 268px; }
  .velocity { width: 84px; gap: 3px; }
  .units { display: none; }
  .speed { font-size: 23px; }
  .stance { font-size: 10px; }
  .cartridges { display: none; }
  .empty span { display: none; }
}
@media (pointer: fine) and (max-width: 790px) {
  .match { --action-bottom: calc(var(--bottom) + 68px); }
  .guide { left: var(--left); transform: none; justify-items: start; bottom: calc(var(--action-bottom) + 48px); }
  .belt .name { display: none; }
}
</style>
