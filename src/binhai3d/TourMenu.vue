<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { State } from './tour'
import { jumpsOnWheel, wheelModes, type WheelJump } from './wheelJump'
import { profiles, type RenderProfile } from '../real3d/renderPolicy'
import { names, type Friend } from './plush'
import nemo from './portraits/nemo.webp'
import capy from './portraits/capy.webp'
import bunny from './portraits/bunny.webp'
import panda from './portraits/panda.webp'
import otter from './portraits/otter.webp'
import { freeView } from './mouseLook'
import CampusGlyph from '../campus/CampusGlyph.vue'
import TourModes, { type TourMode } from './TourModes.vue'
import SceneSwitch from '../campus/SceneSwitch.vue'
import { assetUrl } from '../assetUrl'
import skyline from './menuCampus.svg?inline'

export type MenuAction =
  | 'resume'
  | 'map'
  | 'online'
  | 'models'
  | 'arsenal'
  | 'partners'
  | 'switch'
  | 'menu'
  | 'help'
  | TourMode
  | 'manualHop'
  | 'sound' | 'north' | 'reset' | 'near' | 'far' | 'toggleRoute' | 'endRoute'

const props = defineProps<{
  state: State
  campusName: string
  mapKey: string
  choosing: boolean
  lobby?: boolean
  multiplayer?: boolean
  online?: boolean
  help: boolean
  atGym: boolean
  photo?: string
  returnTo: RouteLocationRaw
}>()
const emit = defineEmits<{
  action: [value: MenuAction]
  choose: [kind: Friend]
  graphics: [value: RenderProfile]
  wheelJump: [mode: WheelJump]
}>()
const portraits: Record<Friend, string> = { nemo, capy, bunny, panda, otter }
const menu = useTemplateRef('menu')
const helpTitle = computed(() => props.state.avatar ? '键位说明' : '操作说明')
const wheelMode = computed(() => props.state.wheelJump ?? 'both')
function wheelKey(jump: boolean) {
  const up = jumpsOnWheel(wheelMode.value, 'up') === jump
  const down = jumpsOnWheel(wheelMode.value, 'down') === jump
  return up && down ? ' / 滚轮' : up ? ' / 上滚' : down ? ' / 下滚' : ''
}
const hopTip = computed(() => {
  if (wheelMode.value === 'off') return props.state.manualHop ? '落地时再按空格接跳。' : '按住空格连续起跳。'
  return '落地时' + (wheelMode.value === 'both' ? '上滚或下滚' : wheelModes[wheelMode.value]) + '接跳。'
})
const controls = computed(() => {
  const { driving, walking, avatar, tactical } = props.state
  const mouseLook = (!props.photo || tactical) && freeView(props.state)
  const list = [
    [avatar ? '移动伙伴' : driving ? '驾驶' : walking ? '行走' : '平移', 'WASD'],
    ['转动视角', mouseLook ? '移动鼠标' : '拖动鼠标'],
    ['平面地图', 'M'],
  ]
  if (props.multiplayer) list.push([props.online ? '联机房间' : '多人联机', 'P'])
  if (props.photo && !props.online) {
    list.push([tactical ? '返回步行' : 'COD 模式', 'T'])
    if (!props.state.cs2) list.push(['CS2 模式', 'Y'])
  }
  if (avatar) list.push(['切换伙伴', 'B'])
  else if (props.state.cs2) list.push(
    ...(props.state.arsenal ? [['武器库','B'],['投掷物','4']] : props.online ? [] : [['投掷烟雾弹 / 高爆弹', '4 / 5']]),
    ...(props.state.alternate ? [[props.state.alternate,'X / 中键 / 右键']] : []),
    ...(props.state.throwable ? [['按住瞄准 · 松开投掷', '左键 / J']] : props.state.rounds !== undefined ? [[props.state.automatic ? '开火 / 连射' : '单发射击', '锁定后左键 / J']] : []),
    ...(props.state.melee ? [['轻击 / 连击', '左键 / J'], ['重击', 'X / 中键 / K / 右键']] : []),
    ['静步', '按住 Shift'], ['蹲下 / 起身', 'C'], ['按住蹲下', 'Ctrl'], ['跳跃', '空格' + wheelKey(true)],
    ['急停', '轻点反向键'], ['连跳', props.state.manualHop ? '落地时再跳' : '按住空格'], ...(props.state.inspectable ? [['检视', props.state.melee || props.state.alternate ? 'F · 按住持续' : 'F / 中键 / 右键']] : []),
    ...(props.state.melee ? [['打断检视', 'R'], ['连续翻刀', '交替按 F、R']] : props.state.reloadable ? [['换匣', props.state.rounds !== undefined ? 'R · 满弹打断检视' : 'R']] : []),
    ...(props.state.rounds !== undefined && props.state.inspectable ? [['满弹连续检视', '交替按 F、R']] : []),
    ['上件装备', 'Q'],
    ['切换装备', (props.state.loadout?.length === 4 ? '1–4' : '1–3') + wheelKey(false)], [props.state.wardrobe ? '装备与人物' : '本地模型', 'L'], ['音效开关', 'N'],
  )
  else if (tactical) list.push(
    ['疾跑', '按住 Shift'], ['冲刺', '双击 Shift'], ['跳跃', '空格'],
    ['滑铲', '疾跑时 C'], ['蹲下 / 起身', 'C'], ['开镜', '按住右键'],
    ['检视武器', 'F'], ['切换武器', 'Q / 滚轮'], ['HK416 / MP9', '1 / 2'], ['音效开关', 'N'],
  )
  else list.push(
    [driving ? '下车步行' : '上车驾驶', 'C'],
    [walking ? '切换到俯瞰' : '切换到步行', 'V'],
  )
  if (mouseLook) list.push(['锁定鼠标', '点击画面'], ['释放鼠标', 'Esc'])
  if (props.photo && !driving && !walking) list.push(['平移视角', '右键拖动'])
  if ((walking && !tactical) || driving) list.push(['加速', 'Shift'])
  if (props.photo && walking && !tactical) list.push(['跳跃', '空格'])
  if (!walking || avatar) list.push(['缩放', '滚轮'])
  if (driving) list.push(['刹车', '空格'], ['车辆复位', 'R'])
  if (props.state.shuttle) list.push(['乘坐校车', 'E'])
  else if (props.atGym) list.push(['进出球馆', 'E'])
  if (avatar) list.push(
    ['挥拳', '左键 / J'], ['踢腿', '右键 / K'], ['头槌', '中键 / L'],
    ['跳跃', '空格'], ['翻滚', 'F'], ['松劲', 'Q'],
    ['抓取', '长按左键 / I'], ['抓住后抛出', '右键 / J'],
  )
  return list
})
watch([() => props.help, () => props.lobby, () => props.online], () => {
  menu.value?.querySelector<HTMLButtonElement>('.main-action')?.focus({ preventScroll: true })
  menu.value?.scrollTo(0, 0)
}, { flush: 'post' })
onMounted(() => menu.value?.showModal())
onBeforeUnmount(() => menu.value?.close())
</script>

<template>
  <dialog
    ref="menu"
    role="dialog"
    class="tour-menu"
    :class="[photo ? 'photo-menu' : 'game-menu', { companions: state.avatar }]"
    aria-labelledby="menu-title"
    @cancel.prevent="emit('action', 'resume')"
    @click.self="emit('action', 'resume')"
  >
    <div class="menu-card">
      <header>
        <img :src="photo || skyline" alt="" draggable="false" />
        <h2 id="menu-title">{{ choosing ? '切换伙伴' : help ? helpTitle : online ? '联机房间' : lobby ? '多人联机' : '漫游菜单' }}</h2>
        <p>
          <span class="address"><span>{{ campusName }}</span><span>{{ state.label }}</span></span>
        </p>
        <button class="dismiss ivory" aria-label="关闭菜单" @click="emit('action', 'resume')">
          <CampusGlyph name="close" />
        </button>
      </header>

      <div v-if="choosing" class="roster">
        <button
          v-for="(image, kind) in portraits" :key="kind"
          class="ivory" :aria-pressed="state.avatar === kind" :autofocus="state.avatar === kind"
          @click="emit('choose', kind)"
        >
          <img :src="image" alt="" width="76" height="76" draggable="false" />
          <span>{{ names[kind] }}</span>
        </button>
      </div>
      <div v-else-if="lobby && !help && !online" class="lobby-body">
        <slot />
        <button class="lobby-back" @click="emit('action', 'menu')">返回菜单</button>
      </div>
      <div v-else class="menu-body" :class="{ playing: online && !help }">
        <button class="main-action" autofocus @click="emit('action', 'resume')">
          {{ online ? '继续游戏' : '继续漫游' }}<kbd aria-hidden="true">Esc</kbd>
        </button>
        <div v-if="state.graphics && !help" class="graphics" role="group" aria-label="实景画面偏好">
          <button v-for="(label, key) in profiles" :key="key" :aria-pressed="state.graphics === key"
            @click="emit('graphics', key)">{{ label }}</button>
        </div>
        <template v-if="online && !help">
          <div class="room-actions">
            <button v-if="state.arsenal" class="ivory" aria-keyshortcuts="B" aria-haspopup="dialog" @click="emit('action','arsenal')">武器库</button>
            <button class="ivory" @click="emit('action','map')">平面地图</button>
            <button v-if="state.avatar" class="ivory" @click="emit('action','partners')">切换伙伴</button>
            <button v-else class="ivory" @click="emit('action','sound')">{{ state.muted ? '开启音效' : '关闭音效' }}</button>
            <button class="ivory" @click="emit('action','help')">{{ helpTitle }}</button>
          </div>
          <slot />
        </template>
        <template v-else-if="!help">
          <TourModes v-if="!state.avatar" :state="state" :real="!!photo" @select="emit('action', $event)" />
          <div class="shortcuts" :class="{ city: !state.avatar, equipment: state.cs2 && state.weapon, joinable: multiplayer }">
            <button v-if="multiplayer" class="online-link" aria-keyshortcuts="P" @click="emit('action', 'online')">
              {{ photo && !state.cs2 ? 'CS2 联机' : '多人联机' }}<kbd aria-hidden="true">P</kbd>
            </button>
            <button class="ivory" aria-keyshortcuts="M" aria-haspopup="dialog" @click="emit('action', 'map')">
              平面地图<kbd aria-hidden="true">M</kbd>
            </button>
            <button v-if="state.arsenal" class="ivory" aria-keyshortcuts="B" aria-haspopup="dialog" @click="emit('action','arsenal')">
              武器库<kbd aria-hidden="true">B</kbd>
            </button>
            <button v-if="state.cs2 && state.weapon" class="ivory"
              aria-keyshortcuts="L" aria-haspopup="dialog" @click="emit('action','models')">
              {{ state.wardrobe ? '装备与人物' : '本地模型' }}<kbd aria-hidden="true">L</kbd>
            </button>
            <template v-if="state.avatar">
              <button class="ivory partners" aria-keyshortcuts="B" aria-haspopup="dialog"
                :title="'当前伙伴 · ' + names[state.avatar]" @click="emit('action', 'partners')">
                <img :src="portraits[state.avatar]" alt="" width="28" height="28" draggable="false" />
                切换伙伴<kbd aria-hidden="true">B</kbd>
              </button>
              <button class="ivory" aria-keyshortcuts="H" @click="emit('action', 'help')">
                {{ helpTitle }}<kbd aria-hidden="true">H</kbd>
              </button>
            </template>
            <template v-if="state.route">
              <button class="ivory" @click="emit('action', 'toggleRoute')">
                {{ state.auto ? '暂停带路' : '继续带路' }}
              </button>
              <button class="ivory" @click="emit('action', 'endRoute')">
                结束带路
              </button>
            </template>
          </div>
          <div v-if="!state.avatar" class="camera" role="group" aria-label="视角与操作说明">
            <button v-if="state.tactical" @click="emit('action', 'sound')">
              {{ state.muted ? '开启音效' : '关闭音效' }}
            </button>
            <button v-else @click="emit('action', 'north')">朝北</button>
            <template v-if="!state.walking">
              <button aria-label="拉远" title="拉远" @click="emit('action', 'far')">
                <CampusGlyph name="minus" />
              </button>
              <button aria-label="拉近" title="拉近" @click="emit('action', 'near')">
                <CampusGlyph name="plus" />
              </button>
            </template>
            <button v-if="state.driving" @click="emit('action', 'reset')">复位</button>
            <button class="help" @click="emit('action', 'help')">{{ helpTitle }}<kbd v-if="photo">H</kbd></button>
          </div>
          <SceneSwitch :map-key="mapKey" :current="photo ? 'real' : 'cartoon'" :links="{ pixel: returnTo }" @switch="emit('action', 'switch')" />
        </template>
        <template v-else>
          <section v-if="state.cs2" class="jump-settings" aria-label="连跳设置">
            <button role="switch" :aria-checked="!state.manualHop" @click="emit('action', 'manualHop')">
              长按连跳<i aria-hidden="true"></i>
            </button>
            <div class="wheel-jump" role="group" aria-label="滚轮跳">
              <span>滚轮跳</span>
              <div class="graphics">
                <button v-for="(label, mode) in wheelModes" :key="mode" :aria-pressed="wheelMode === mode"
                  @click="emit('wheelJump', mode)">{{ label }}</button>
              </div>
            </div>
            <p class="hop-tip">
              按 W 助跑，{{ hopTip }}腾空后松开 W，按 A 向左转，按 D 向右转，交替加速。
            </p>
          </section>
          <dl class="key-list">
            <div v-for="[label, key] in controls" :key="label">
              <dt>{{ label }}</dt>
              <dd><kbd>{{ key }}</kbd></dd>
            </div>
          </dl>
          <div v-if="state.cs2" class="touch-help">
            <p>前推摇杆助跑，{{ state.manualHop ? '落地时再点「跳跃」接跳。' : '按住「跳跃」连续起跳，松手结束。' }}腾空后左右推摇杆，配合同向滑动视角加速。</p>
            <p>向反方向轻推可以急停。点装备切换，{{ state.inspectable ? '点「检视」播放动作。' : '在「' + (state.wardrobe ? '装备与人物' : '本地模型') + '」中选择模型和动作。' }}</p>
            <p v-if="state.melee">按住「轻击」交替挥刀，点「重击」刺出。按住「检视」可持续展示，再点一次收起。</p>
            <p v-if="state.arsenal">点「武器库」更换装备，投掷物放在第 4 格。</p>
            <p v-if="state.throwable">按住「高抛」或「低抛」瞄准，松开投出。</p>
            <p v-else-if="state.rounds !== undefined && state.reloadable">{{ state.automatic ? '按住「开火」连射，松手停火。' : '轻点「开火」单发射击。' }}弹匣未满时点「换匣」补弹，满弹时可收起检视。</p>
          </div>
          <p v-else class="touch-help">
            {{ state.driving ? '左手转向，右手控制油门、倒车和刹车。'
              : state.walking ? '推动摇杆行走，推到底加速。滑动画面调整视角。'
              : '滑动画面旋转视角，双指开合缩放。' }}
            <template v-if="state.avatar">双指开合缩放。按住「抓取」，向上滑动抛出。跳起后点「踢腿」使出飞踢。</template>
            <template v-if="state.tactical">向前推满摇杆进入疾跑，再点「冲刺」或「滑铲」。轻点「开镜」瞄准，再点一次退出。</template>
          </p>
          <a v-if="photo" class="sources" :href="assetUrl('/game/real/credits.txt')" target="_blank" rel="noopener">
            影像来源 <CampusGlyph name="expand" />
          </a>
          <button class="ivory back" @click="emit('action', 'menu')">返回菜单</button>
        </template>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.lobby-body { padding: 18px; }
.lobby-body .lobby-back { width: 100%; min-height: 42px; margin: 9px 0 -6px; }
.tour-menu .menu-body.playing { grid-template-columns: minmax(0, 1fr); }
@media (max-height: 550px) and (min-width: 530px) {
  .tour-menu .menu-body.playing {
    grid-template-columns: minmax(126px, 1fr) minmax(0, 2fr);
    gap: 9px;
  }
  .playing .room-actions button { min-height: 44px; font-size: 14px; }
  .playing .room-actions { gap: 6px; }
  .playing .main-action kbd { display: none; }
}
.room-actions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.room-actions:has(button:nth-child(4)) {grid-template-columns:repeat(4,minmax(0,1fr))}
.room-actions button { font-size: clamp(13px, 4vw, 16px); }
.tour-menu .shortcuts .online-link {
  background: var(--mint, #a4ead7);
  color: #0c3b35;
  box-shadow: var(--key);
  justify-content: center;
  min-height: 44px;
}
.game-menu .shortcuts .online-link { background: var(--blue); color: white; }
.tour-menu .shortcuts .online-link kbd { color: #234751; background: #ffffffd9; }
.tour-menu.companions .shortcuts.joinable button { flex-basis: 45%; min-height: 43px; flex-direction: row; }
.tour-menu.companions .shortcuts.joinable kbd { margin-left: auto; }
.tour-menu.companions .shortcuts.joinable button { padding-inline: 12px; }
.tour-menu .shortcuts.city.joinable.equipment { grid-template-columns: repeat(auto-fit,minmax(86px,1fr)); }
.tour-menu .shortcuts.city.joinable.equipment button { padding-inline: 5px; justify-content: center; font-size: 14px; }
.tour-menu .shortcuts.city.joinable.equipment kbd { display: none; }
@media (max-width: 425px) {
  .tour-menu.companions .shortcuts.joinable kbd { display: none; }
  .tour-menu.companions .shortcuts.joinable button { padding-inline: 5px; }
  .tour-menu .shortcuts.city.joinable.equipment button { font-size: 12px; }
  .tour-menu .shortcuts.city.joinable.equipment {grid-template-columns:1fr 1fr}
  .tour-menu .room-actions:has(button:nth-child(4)) {grid-template-columns:1fr 1fr}
}
@media (max-height: 530px) {
  .lobby-body { padding: 12px 16px; }
  .tour-menu.companions .shortcuts.joinable button { flex-basis: 21%; padding-inline: 3px; }
}

.tour-menu {
  width: min(448px, calc(100vw - 24px));
  max-width: none;
  max-height: calc(100dvh - 24px);
  padding: 0;
  border: 0;
  font: inherit;
  overflow: auto;
  overscroll-behavior: contain;
}
.game-menu {
  --menu-key: var(--ivory);
  --menu-key-ink: var(--blue);
  --menu-fill: #f2bc4f4d;
  --menu-primary: var(--lime);
  --menu-primary-ink: var(--moss);
  --menu-font: 400 18px/1.25 var(--campus-display);
  --menu-caption: 400 30px/1.25 var(--campus-display);
  --mode-surface: #ffd779;
  --mode-font: 400 17px/1.3 var(--campus-display);
  --mode-active: #fff6dd;
  --mode-active-ink: #98480d;
  --mode-highlight: var(--key);
  --divider: #be813643;
  color: var(--ink);
  border-radius: 25px;
  background: linear-gradient(128deg, #fff0be 10%, #ffdf90 90%);
  box-shadow: var(--float), 0 20px 50px #35220e45;
}
.photo-menu {
  --menu-key: #284547;
  --menu-key-ink: #eff7f4;
  --menu-fill: #112b2c;
  --menu-primary: var(--mint);
  --menu-primary-ink: #0d3630;
  --menu-font: 600 15px/1.3 var(--font-sans);
  --menu-caption: 600 26px/1.3 var(--font-sans);
  --divider: #ffffff1f;
  color: #eff7f4;
  border-radius: 19px;
  background: var(--pine);
  box-shadow: 0 0 0 1px #ffffff29, 0 16px 50px #00100f66;
}
header {
  position: relative;
  padding: 22px;
  background: var(--gold, #143538);
  overflow: hidden;
  isolation: isolate;
}
header img {
  position: absolute;
  right: 0;
  bottom: 0;
  height: 100%;
  z-index: -1;
  mask-image: linear-gradient(90deg, transparent, #000 26%);
}
.photo-menu header img {
  width: 100%;
  object-fit: cover;
  object-position: 50% 47%;
  mask-image: linear-gradient(100deg, #0002, #000b);
}
.photo-menu header {
  background: #092123;
}
h2, p { margin: 0; }
h2 {
  font: var(--menu-caption);
  letter-spacing: .045em;
}
header p {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 13px;
  font-weight: 500;
  max-width: 60%;
}
.photo-menu header p { max-width: 85%; }
.address {
  display: flex;
  flex-wrap: wrap;
  column-gap: 1em;
  overflow: hidden;
}
.address span { position: relative; white-space: nowrap; }
.address span + span::before {
  content: '·';
  position: absolute;
  left: -.65em;
}
.menu-body {
  display: grid;
  gap: 13px;
  padding: 18px;
}
button, .sources {
  border: 0;
  padding: 0;
  color: inherit;
  font: var(--menu-font);
  letter-spacing: .02em;
  text-decoration: none;
  cursor: pointer;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border-radius: 12px;
  white-space: nowrap;
}
button svg { width: 20px; height: 20px; }
.ivory, .main-action {
  color: var(--menu-key-ink);
  background: var(--menu-key);
  box-shadow: var(--key);
  min-height: 46px;
}
.dismiss {
  position: absolute;
  top: 14px;
  right: 14px;
  border-radius: 50%;
  width: 38px;
  min-height: 38px;
}
.game-menu .dismiss { color: var(--ink); }
.photo-menu .dismiss { background: #112c30dc; }
.graphics {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-column: 1 / -1;
  padding: 4px;
  gap: 3px;
  background: var(--menu-fill);
  border-radius: 12px;
}
.graphics button {
  min-height: 34px;
  border-radius: 9px;
  font-size: 14px;
  color: #c7dedb;
}
.graphics button[aria-pressed="true"] {
  background: var(--menu-key);
  color: var(--mint);
  box-shadow: inset 0 0 0 1px #a2ebdc69;
}
.main-action {
  min-height: 51px;
  background: var(--menu-primary);
  color: var(--menu-primary-ink);
  font-size: 17px;
  position: relative;
}
.game-menu .main-action { font-size: 22px; }
.game-menu .main-action:focus-visible {
  outline: none;
  color: #263e0f;
  background: linear-gradient(160deg, #d2ff77, #a9e442);
}
.main-action kbd { position: absolute; right: 15px; }
.shortcuts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
}
.shortcuts button { padding-inline: 15px; gap: 9px; justify-content: start; }
.partners img { border-radius: 50%; background: #ffe097; }
.roster {
  display: flex;
  padding: 21px 15px;
  gap: 9px;
}
.roster button {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  flex-direction: column;
  gap: 0;
  border-radius: 13px;
  font-size: 16px;
}
.roster img {
  display: block;
  width: 100%;
  height: auto;
  padding: 4px 2px 0;
  background: #ffda85;
  border-radius: 13px 13px 0 0;
}
.roster button:nth-child(2) img { background: #c7e988; }
.roster button:nth-child(3) img { background: #ffb99d; }
.roster button:nth-child(4) img { background: #90dfd0; }
.roster button:nth-child(5) img { background: #a3d6ff; }
.roster span { padding: 6px 0 8px; }
.roster [aria-pressed=true] {
  color: white;
  background: var(--blue);
  box-shadow: 0 0 0 2px var(--blue), var(--key);
}
.roster [aria-pressed=true]::before {
  content: '';
  position: absolute;
  top: -9px;
  width: 0;
  border: 6px solid transparent;
  border-top: 0;
  border-bottom: 7px solid var(--blue);
}
.shortcuts.city kbd, .camera .help { margin-left: auto; }
.shortcuts.city:not(.equipment):not(.joinable) button:first-child { grid-column: 1 / -1; }
/* Match the three scene covers. During guidance the two route actions
   share a second row without changing the position of the shortcuts. */
.companions .shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: clamp(5px, 2vw, 10px);
  padding-bottom: 14px;
  border-bottom: 1px solid var(--divider);
}
.companions .shortcuts button {
  flex: 1 1 30%;
  min-width: 0;
  justify-content: center;
  gap: 5px;
  padding-inline: 6px;
  min-height: 48px;
  font-size: 16px;
}
.camera {
  display: flex;
  gap: 4px;
  align-items: center;
  margin-block: -6px 0;
  padding-bottom: 7px;
  border-bottom: 1px solid var(--divider);
}
.camera button, .sources {
  min-height: 38px;
  padding-inline: 8px;
  gap: 5px;
  border-radius: 9px;
  font-size: 14px;
}
.game-menu .camera button { font-size: 16px; }
.camera svg, .sources svg { width: 17px; height: 17px; }
.camera button[aria-label] {
  min-width: 38px;
  background: var(--menu-fill);
}
.sources { color: var(--mint); }
.key-list {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 18px;
  margin: 0;
  padding: 5px 13px;
  background: var(--menu-fill);
  border-radius: 12px;
}
.key-list div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 37px;
  font-weight: 500;
  font-size: 14px;
  gap: 4px;
}
.key-list div:not(:nth-last-child(-n+2)) { border-bottom: 1px solid var(--divider); }
.key-list dd { margin: 0; white-space: nowrap; }
.key-list kbd { display: inline-block; }
.menu-body:has(.jump-settings) {
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
}
.menu-body:has(.jump-settings) .back {
  grid-area: 1 / 2;
  padding-inline: 18px;
  font-size: 15px;
}
.jump-settings ~ :is(.key-list, .touch-help, .sources) { grid-column: 1 / -1; }
.jump-settings ~ .touch-help p + p { margin-top: 8px; }
@media (max-height: 820px) {
  .photo-menu:has(.jump-settings) header { padding-block: 12px; }
  .menu-body:has(.jump-settings) { padding-block: 12px; gap: 8px; }
  .jump-settings ~ .key-list div { min-height: 32px; }
}
@media (min-width: 421px) and (max-width: 470px) {
  .jump-settings ~ .key-list { column-gap: 12px; padding-inline: 9px; }
  .jump-settings ~ .key-list div { font-size: 13px; }
}
.jump-settings {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 6px 18px;
  padding: 0 6px 10px;
  border-bottom: 1px solid var(--divider);
}
.jump-settings > button {
  justify-content: space-between;
  font-size: 14px;
  min-height: 40px;
  border-radius: 4px;
}
.wheel-jump {
  display: flex;
  align-items: center;
  gap: 8px;
  font: var(--menu-font);
  font-size: 14px;
}
.wheel-jump .graphics { flex: 1; grid-template-columns: repeat(4, 1fr); }
.jump-settings i {
  display: flex;
  align-items: center;
  width: 34px;
  height: 20px;
  padding: 3px;
  border-radius: 10px;
  background: #536769;
  box-sizing: border-box;
}
.jump-settings i::after {
  content: '';
  width: 14px;
  height: 14px;
  background: white;
  border-radius: 50%;
}
.jump-settings [aria-checked=true] i {
  justify-content: flex-end;
  background: var(--mint);
}
.jump-settings [aria-checked=true] i::after { background: #0c3837; }
.hop-tip {
  grid-column: 1 / -1;
  font: 500 13px/1.65 var(--font-sans);
  color: #c7e6e0;
}
.touch-help { display: none; }
@media (pointer: coarse) {
  .tour-menu kbd, .key-list, .wheel-jump, .hop-tip { display: none; }
  .jump-settings { display: block; padding-bottom: 6px; }
  .jump-settings button { width: 100%; min-height: 44px; }
  .touch-help {
    display: block;
    padding: 16px;
    background: var(--menu-fill);
    border-radius: 14px;
    line-height: 1.85;
    font-weight: 500;
  }
  .camera button { min-height: 42px; }
}
@media (max-width: 420px) {
  .roster { padding: 18px 10px 14px; gap: 6px; }
  .roster button { font-size: 14px; }
  .partners img { width: 27px; height: 27px; }
  header { padding: 18px 16px; }
  .game-menu header img { height: auto; width: 56%; }
  header p { font-size: 12px; }
  h2 { font-size: 25px; }
  .dismiss { top: 10px; right: 10px; }
  .menu-body { padding: 13px; gap: 11px; }
  .shortcuts button { padding-inline: 11px; gap: 6px; }
  .game-menu .shortcuts button { font-size: 16px; }
  .camera { gap: 3px; }
  .camera button { padding-inline: 4px; }
  .game-menu .camera button { font-size: 15px; }
  .jump-settings { grid-template-columns: 1fr; gap: 5px; }
  .key-list { grid-template-columns: 1fr; }
}
@media (max-width: 439px) {
  .companions .shortcuts { padding-bottom: 11px; }
  .companions .shortcuts kbd { display: none; }
  .companions .shortcuts button[aria-keyshortcuts] {
    flex-direction: column;
    min-height: 64px;
    gap: 3px;
    font-size: 15px;
  }
}
@media (max-width: 357px) {
  .shortcuts button { padding-inline: 7px; }
  .shortcuts kbd { display: none; }
  .camera button { padding-inline: 3px; }
}
@media (max-height: 550px) and (min-width: 440px) {
  .tour-menu { width: min(640px, calc(100vw - 24px)); border-radius: 17px; }
  header { padding: 8px 16px; }
  .game-menu header img { right: 42px; }
  .dismiss { top: 10px; }
  h2 { font-size: 22px; }
  header p { margin-top: 0; font-size: 12px; }
  .menu-body { grid-template-columns: 1fr 1.8fr; gap: 9px; padding: 11px; }
  .companions .menu-body { grid-template-columns: 1fr; }
  .menu-body .main-action { min-height: 44px; font-size: 17px; }
  .main-action kbd { position: static; }
  .shortcuts, .key-list, .touch-help { grid-column: 1 / -1; }
  .companions .shortcuts { border: 0; padding: 0; gap: 9px; }
  .companions .shortcuts button { min-height: 44px; }
  .shortcuts.city:has(button:nth-child(3)) { grid-template-columns: repeat(3, 1fr); }
  .shortcuts.city:has(button:nth-child(4)) { grid-template-columns: repeat(4, 1fr); }
  .shortcuts.city:has(button:nth-child(3)) button:first-child { grid-column: auto; }
  .shortcuts button { padding: 0 6px; justify-content: center; min-height: 43px; }
  .shortcuts kbd { display: none; }
  .camera { padding: 0; margin: 0; border: 0; grid-column: 1 / -1; }
  .scene-links { grid-column: 1 / -1; }
  .menu-body:has(.back) { grid-template-columns: 1fr 1fr; }
  .back { grid-row: 1; grid-column: 2; }
  .sources { grid-column: 1 / -1; }
}
@media (max-height: 550px) and (max-width: 539px) {
  .main-action kbd { display: none; }
  .shortcuts button { gap: 3px; padding-inline: 3px; font-size: 14px; }
}
@media (prefers-reduced-motion: no-preference) {
  .tour-menu[open] { animation: unfurl .16s ease-out; }
}
@keyframes unfurl {
  from { opacity: 0; transform: translateY(5px) scale(.975); }
}
</style>
