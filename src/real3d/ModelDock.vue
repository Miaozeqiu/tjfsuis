<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import type { start } from '../binhai3d/tour'
import { armSlot, belt, gearSlots, type Item, type ModelSlot, type Motion } from './strafe'
import { weapons } from './arsenal'
import ClipTimeline from './ClipTimeline.vue'
import ClipPicker from './ClipPicker.vue'
import ActorPreview from './ActorPreview.vue'
import FinishPicker from './FinishPicker.vue'
import type { Agent, Gloves } from './kit/wardrobe'
import { readProp, type LocalProp } from './kit/localProp'
import { saveProp } from './kit/propStorage'
import { neutralFit } from './kit/modelFit'

type Desk = NonNullable<ReturnType<ReturnType<typeof start>['personalModels']>>
const props = defineProps<{ desk: Desk; initial?: File }>()
const emit = defineEmits<{ close: [] }>()
const title = ['主武器', '副武器', '刀具']
const labels = [
  ['size', '大小', 50, 160, 1],
  ['z', '前后', -16, 16, 0.1],
  ['y', '上下', -9, 9, 0.1],
  ['x', '左右', -4, 4, 0.1],
] as const
const panel = useTemplateRef('panel')
const fileInput = useTemplateRef('input')
const slot = ref<ModelSlot>(props.desk.current)
const active = ref<Item>(props.desk.current)
const wardrobe = props.desk.uniforms
const viewing = ref(false)
const agent = shallowRef(wardrobe?.agent)
const glove = shallowRef(wardrobe?.glove)
const selectedId = computed(() => props.desk.equipped[gearSlots.indexOf(active.value)]!)
const finishes = computed(() => (selectedId.value < 3 ? wardrobe?.slot(active.value) : undefined))
const worn = shallowRef(finishes.value?.active)
const pending = ref<string>()
let paintRevision = 0
function viewActors() {
  if (viewing.value) return
  revision++
  busy.value = false
  timeline.value?.reset()
  viewing.value = true
}
function selectAgent(choice: Agent) {
  wardrobe?.choose(choice.id)
  agent.value = wardrobe?.agent
  glove.value = wardrobe?.glove
}
function wear(id: Gloves) {
  wardrobe?.wear(id)
  glove.value = wardrobe?.glove
  measure()
}
async function equip(id: string) {
  const list = finishes.value
  if (!list) return
  const request = ++paintRevision
  error.value = ''
  pending.value = id
  try {
    const changed = await list.equip(id)
    if (list === finishes.value) worn.value = list.active
    if (!changed || request !== paintRevision || !originals.value || isArms.value || viewing.value) return
    take.value = firstTake()
    await nextTick()
    // Freeze an authored inspection frame. The same clip remains scrubbable.
    if (request === paintRevision) timeline.value?.seekTo([1.24, 2.5, 1.15][gearSlots.indexOf(active.value)]!)
  } catch {
    if (request === paintRevision) error.value = '未能载入皮肤，请重新选择。'
  } finally {
    if (request === paintRevision) pending.value = undefined
  }
}
const isArms = computed(() => slot.value !== active.value)
const attached = ref(!!props.desk.get(armSlot(active.value)))
const integrated = ref(props.desk.get(armSlot(active.value))?.rig.anchor === '@integrated')
let moment: Motion | undefined
let time = 0
let variant = 0
const originals = shallowRef(props.desk.clips(active.value))
const timeline = useTemplateRef('timeline')
function firstTake() {
  return Math.max(0, originals.value?.findIndex(c => c.motion === 'inspect') ?? 0)
}
const take = ref(firstTake())
const selected = computed(() => originals.value?.[take.value])
function previewTake(seconds: number) {
  if (selected.value) sample(selected.value.motion, seconds, selected.value.variant)
}
const model = shallowRef(props.desk.get(slot.value))
const fit = ref({ ...(model.value?.fit || neutralFit()) })
const profile = ref(false)
const busy = ref(false),
  error = ref(''),
  warning = ref('')
const modelName = computed(
  () =>
    model.value?.name ||
    (isArms.value
      ? originals.value
        ? '配套手臂'
        : '默认手臂'
      : (weapons[selectedId.value]?.name ?? slot.value)),
)
const attachTo = ref(model.value?.rig.anchor ?? '@origin')
const origin = ref(!!model.value?.rig.origin)
function setOrigin(value: boolean) {
  origin.value = value
  configure()
}
function configure() {
  const prop = model.value
  if (!prop) return
  prop.rig.anchor = attachTo.value
  prop.rig.origin = origin.value
  updateModel()
}
function updateModel() {
  props.desk.sync()
  show(profile.value)
  save()
}
function sample(id?: Motion, seconds = 0, index = 0) {
  variant = index
  moment = id
  time = seconds
  show(profile.value)
}
let revision = 0
function save(item = slot.value, prop = model.value) {
  const current = revision
  void saveProp(item, prop)
    .then(() => {
      if (current === revision) warning.value = ''
    })
    .catch(() => {
      if (current === revision) warning.value = '浏览器无法保存，下次进入时需要重新选择。'
    })
}
function show(side: boolean) {
  if (viewing.value) return
  profile.value = side
  const box = panel.value?.getBoundingClientRect()
  if (!box || !innerWidth || !innerHeight) return
  const portrait = box.width > innerWidth * 0.64
  const left = portrait ? 0 : Math.min(0.62, (box.right + 10) / innerWidth)
  const top = portrait ? Math.min(0.56, (box.bottom + 10) / innerHeight) : 0
  props.desk.preview(active.value, side, left, top, moment, time, variant)
}
const measure = () => show(profile.value)
const resize = new ResizeObserver(measure)
function choose(weapon: Item, editArms = false) {
  viewing.value = false
  pending.value = undefined
  paintRevision++
  const item = editArms ? armSlot(weapon) : weapon
  revision++
  busy.value = false
  error.value = warning.value = ''
  slot.value = item
  active.value = weapon
  worn.value = finishes.value?.active
  model.value = props.desk.get(item)
  const arms = props.desk.get(armSlot(weapon))
  attached.value = !!arms
  integrated.value = arms?.rig.anchor === '@integrated'
  attachTo.value = model.value?.rig.anchor ?? '@origin'
  origin.value = !!model.value?.rig.origin
  timeline.value?.reset()
  originals.value = props.desk.clips(weapon)
  take.value = firstTake()
  moment = undefined
  time = variant = 0
  fit.value = { ...(model.value?.fit || neutralFit()) }
  show(profile.value)
}
function install(prop?: LocalProp) {
  props.desk.set(slot.value, prop)
  choose(active.value, isArms.value)
  show(!!prop && !attached.value)
  save()
}
function adjust() {
  model.value?.adjust(fit.value)
  show(profile.value)
}
function change(axis: 'turn' | 'flip' | 'reset') {
  if (axis === 'turn') fit.value.turn = (fit.value.turn + 1) % 4
  else if (axis === 'flip') fit.value.flip = !fit.value.flip
  else fit.value = neutralFit()
  adjust()
  save()
}
async function openFile(file?: File) {
  if (!file) return
  const request = ++revision
  busy.value = true
  error.value = ''
  try {
    if (!/\.glb$/i.test(file.name)) throw Error('请选用 .glb 格式的模型文件')
    const name =
      file.name
        .replace(/\.glb$/i, '')
        .trim()
        .slice(0, 80) || '本地模型'
    const prop = await readProp(file, slot.value, name)
    try {
      await props.desk.prepare()
    } catch {
      prop.dispose()
      throw Error('无法载入握持模型，请重试。')
    }
    if (request !== revision) {
      prop.dispose()
      return
    }
    install(prop)
  } catch (e) {
    if (request !== revision) return
    error.value =
      e instanceof Error && /[\u4e00-\u9fff]/.test(e.message)
        ? e.message
        : '无法读取这个模型，请检查文件是否完整。'
  } finally {
    if (request === revision) busy.value = false
  }
}
function filesChanged() {
  const input = fileInput.value!
  const f = input.files?.[0]
  input.value = ''
  void openFile(f)
}
function drop(event: DragEvent) {
  if (viewing.value) choose(active.value)
  void openFile(event.dataTransfer?.files[0])
}
onMounted(() => {
  panel.value?.showModal()
  if (panel.value) resize.observe(panel.value)
  window.addEventListener('resize', measure)
  show(false)
  if (props.initial) void openFile(props.initial)
})
onBeforeUnmount(() => {
  paintRevision++
  revision++
  resize.disconnect()
  window.removeEventListener('resize', measure)
  panel.value?.close()
})
</script>
<template>
  <dialog
    ref="panel"
    class="model-dock"
    :class="{ 'agent-view': viewing, outfitted: wardrobe }"
    aria-labelledby="model-title"
    @cancel.self.prevent="emit('close')"
    @dragover.stop.prevent
    @drop.stop.prevent="drop"
  >
    <header>
      <h2 id="model-title">{{ wardrobe ? '装备与人物' : '本地模型' }}</h2>
      <button class="done" @click="emit('close')">完成</button>
    </header>
    <div class="views targets" role="group" aria-label="编辑内容">
      <button :aria-pressed="!viewing && !isArms" @click="choose(active)">装备</button>
      <button v-if="wardrobe" :aria-pressed="viewing" @click="viewActors">人物</button>
      <button :aria-pressed="!viewing && isArms" @click="choose(active, true)">手臂</button>
    </div>
    <div v-if="viewing && wardrobe && agent" class="agent-body">
      <div class="agents" role="group" aria-label="选择人物">
        <button
          v-for="person in wardrobe.agents"
          :key="person.id"
          :aria-pressed="agent.id === person.id"
          @click="selectAgent(person)"
        >
          <img v-if="person.image" :src="person.image" alt="" draggable="false" />
          <span
            ><small>{{ person.unit }}</small
            >{{ person.name }}</span
          >
        </button>
      </div>
      <ActorPreview :agent="agent" :wardrobe="wardrobe" />
    </div>
    <template v-else>
      <div class="slots" role="group" aria-label="选择装备位">
        <button v-for="(item, i) in belt" :key="item" :aria-pressed="active === item" @click="choose(item)">
          {{ title[i] }}
        </button>
      </div>
      <div class="choice">
        <strong :title="modelName">{{ modelName }}</strong>
        <span class="applied" v-if="wardrobe && originals">{{
          isArms ? (glove?.id !== 'uniform' ? glove?.name : agent?.unit + ' · ' + agent?.name) : worn?.name
        }}</span>
        <button v-if="model" class="clear" @click="install()">恢复默认</button>
      </div>
      <FinishPicker
        v-if="originals && !isArms && finishes && worn && finishes.options.length > 1"
        :key="active"
        :choices="finishes.options"
        :active="worn.id"
        :pending="pending"
        @equip="equip"
      />
      <div v-else-if="originals && isArms && wardrobe" class="views gloves" role="group" aria-label="手套样式">
        <button v-for="g in wardrobe.gloves" :key="g.id" :aria-pressed="glove?.id === g.id" @click="wear(g.id)">
          <img v-if="wardrobe.gloveImage(g.id)" :src="wardrobe.gloveImage(g.id)" alt="" draggable="false" />
          {{ g.name }}
        </button>
      </div>
      <section class="presets" v-if="selected" aria-label="预览配套动作">
        <label class="take"
          ><span>动作预览</span>
          <select aria-label="预览动作" v-model.number="take" @change="previewTake(0)">
            <option v-for="(clip, i) of originals" :key="i" :value="i">{{ clip.label }}</option>
          </select>
        </label>
        <ClipTimeline
          v-if="selected.duration"
          ref="timeline"
          :key="active + ':' + take"
          :duration="selected.duration"
          @sample="previewTake"
          @listen="desk.previewSound"
        />
      </section>
      <div class="select" :class="{ compact: originals && wardrobe }">
        <input
          hidden
          ref="input"
          type="file"
          accept=".glb,model/gltf-binary"
          aria-label="选择模型文件"
          @change="filesChanged"
          @cancel="measure"
        />
        <button class="import" @click="fileInput?.click()" :disabled="busy">
          {{ busy ? '正在读取…' : model ? '更换 GLB 文件' : '选择 GLB 文件' }}
        </button>
        <p role="alert" v-if="error">{{ error }}</p>
        <p role="status" v-else-if="warning">{{ warning }}</p>
        <p v-else-if="originals && wardrobe && !model && isArms">手套适用于全部配套装备。</p>
        <p v-else-if="isArms">选择带双手的第一人称 GLB，仅用于{{ title[gearSlots.indexOf(active)] }}。</p>
        <p v-else-if="integrated">当前手臂自带装备。要显示单独的装备，请在「手臂」中改用模型原点或挂点。</p>
        <p v-else-if="!originals || !wardrobe">可直接拖入文件，仅保存在此浏览器。</p>
      </div>
      <template v-if="isArms && model">
        <select aria-label="装备挂点" v-model="attachTo" @change="configure">
          <option value="@origin">使用模型原点</option>
          <option value="@integrated">人物已含装备</option>
          <option v-for="n of model.handles" :key="n" :value="n">挂到 {{ n }}</option>
        </select>
        <div class="views" role="group" aria-label="手臂坐标">
          <button :aria-pressed="origin" @click="setOrigin(true)">原始坐标</button>
          <button :aria-pressed="!origin" @click="setOrigin(false)">居中适配</button>
        </div>
      </template>
      <div v-else-if="!attached && !isArms && !originals" class="views" role="group" aria-label="预览姿势">
        <button :aria-pressed="!profile" @click="show(false)">握持</button>
        <button :aria-pressed="profile" @click="show(true)">侧面</button>
      </div>
      <ClipPicker
        v-if="model && (isArms || !integrated)"
        :key="model.root.uuid"
        :item="active"
        :model="model"
        @sample="sample"
        @save="updateModel"
      />
      <details v-if="model && (isArms || !integrated)">
        <summary>{{ isArms ? '调整手臂位置' : '调整握持位置' }}</summary>
        <div class="turn">
          <button @click="change('flip')">调转方向</button>
          <button @click="change('turn')">转 90°</button>
          <button @click="change('reset')">复位</button>
        </div>
        <label v-for="[key, label, from, to, step] of labels" :key="key">
          <span>{{ label }}</span>
          <input
            v-model.number="fit[key]"
            type="range"
            :aria-label="label"
            :min="isArms && key !== 'size' ? -160 : from"
            :max="isArms && key !== 'size' ? 160 : to"
            :step="step"
            @input="adjust"
            @change="save()"
          />
          <span>{{ fit[key] }}{{ key === 'size' ? '%' : ' cm' }}</span>
        </label>
      </details>
    </template>
  </dialog>
</template>

<style scoped>
.model-dock {
  position: fixed;
  inset: max(16px, env(safe-area-inset-top)) auto auto max(16px, env(safe-area-inset-left));
  margin: 0;
  box-sizing: border-box;
  width: min(318px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  color: #f4fcfb;
  background: rgb(11 28 36 / 96%);
  padding: 18px;
  border: 1px solid #b0e5e738;
  border-radius: 12px;
  box-shadow: 0 8px 32px #021b233d;
  font: 600 14px/1.4 var(--font-sans);
  overscroll-behavior: contain;
}
.model-dock[open] {
  display: grid;
  gap: 14px;
}
dialog.model-dock::backdrop {
  background: none;
}
header,
.choice,
.views,
.turn,
.slots {
  display: flex;
  align-items: center;
  gap: 5px;
}
header,
.choice {
  justify-content: space-between;
  gap: 10px;
}
h2 {
  font-size: 20px;
  line-height: 1.2;
  letter-spacing: 0.025em;
  margin: 0;
}
p {
  font-size: 12px;
  font-weight: 500;
  color: #b4cbd1;
  margin: 8px 0 0;
}
p[role] {
  color: #ffcca5;
}
strong {
  font-size: 15px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
button,
summary {
  font: inherit;
  cursor: pointer;
  min-height: 38px;
  touch-action: manipulation;
}
button {
  border: 0;
  border-radius: 5px;
  padding: 0 7px;
  background: #233e47;
  color: inherit;
  flex: 1;
  white-space: nowrap;
}
button:hover,
button:focus-visible {
  background: #34535c;
}
button[aria-pressed='true'] {
  color: #87ffe1;
  background: #1c4344;
  box-shadow: inset 0 -2px 0 currentColor;
}
button.done,
button.clear {
  flex: none;
  min-height: 34px;
}
button.done {
  padding: 0 15px;
  background: #84f9da;
  color: #0b302a;
}
button.clear {
  font-size: 13px;
  color: #d5e4e6;
  background: transparent;
}
.choice {
  border-top: 1px solid #304750;
  padding-top: 12px;
  min-height: 32px;
}
.presets {
  display: grid;
  gap: 8px;
}
.take {
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px;
}
.import {
  display: block;
  width: 100%;
  border: 1px dashed #7bc7bfaa;
  background: #1d383c;
  color: #aaf3e2;
  min-height: 48px;
}
.import:disabled {
  opacity: 0.65;
}
details {
  border-top: 1px solid #344d54;
  padding-top: 6px;
}
summary {
  line-height: 38px;
  user-select: none;
}
label {
  display: grid;
  grid-template-columns: 34px minmax(48px, 1fr) 65px;
  gap: 4px;
  align-items: center;
  min-height: 36px;
  font-weight: 500;
  font-size: 13px;
}
.turn {
  margin: 2px 0 8px;
}
label span:last-child {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
input[type='range'] {
  width: 100%;
  margin: 0;
  accent-color: #7fe9ce;
  cursor: ew-resize;
}
@media (max-width: 740px) {
  .model-dock {
    width: min(280px, calc(100vw - 24px));
    inset: 12px auto auto 12px;
    padding: 12px;
  }
  .model-dock[open] {
    gap: 8px;
  }
  .choice {
    padding-top: 4px;
  }
  .import {
    min-height: 40px;
  }
}
@media (max-width: 600px) and (orientation: portrait) {
  .model-dock {
    width: calc(100vw - 24px);
    max-height: clamp(275px, 44dvh, 52dvh);
  }
}
@media (max-width: 360px) and (max-height: 680px) and (orientation: portrait) {
  .model-dock[open] {
    gap: 5px;
    padding: 8px 10px;
  }
  .model-dock button {
    min-height: 32px;
  }
  .choice {
    min-height: 24px;
  }
  .select p {
    margin-top: 4px;
  }
}
@media (max-height: 480px) and (orientation: landscape) {
  .model-dock {
    width: min(278px, 43vw);
    padding: 10px;
    max-height: calc(100dvh - 24px);
  }
  .model-dock[open] {
    gap: 6px;
  }
  button {
    font-size: 12px;
    padding-inline: 3px;
  }
}
header {
  position: sticky;
  top: -2px;
  z-index: 1;
  background: #0d202b;
  box-shadow:
    0 -16px 0 4px #0d202b,
    0 5px 0 0 #0d202b;
}
.slots button {
  font-size: 13px;
  padding-inline: 2px;
}
.model-dock > * {
  min-width: 0;
}
.model-dock select {
  color-scheme: dark;
  min-height: 38px;
  width: 100%;
  color: inherit;
  background: #233e47;
  font: inherit;
  border: none;
  border-radius: 5px;
  padding-inline: 8px;
}
.outfitted:not(.agent-view) {
  width: min(342px, calc(100vw - 32px));
  gap: 10px;
  grid-template-columns: minmax(0, 1fr);
}
.outfitted {
  scrollbar-width: thin;
  scrollbar-color: #52737a transparent;
}
.outfitted .targets {
  border-bottom: 1px solid #b1ecf033;
  gap: 10px;
}
.outfitted .targets button {
  background: none;
  min-height: 32px;
  border-radius: 0;
  font-size: 15px;
}
.outfitted .targets button:not([aria-pressed='true']) {
  color: #b4cbd1;
}
.outfitted .slots button {
  min-height: 34px;
}
.outfitted .choice {
  border: 0;
  padding: 0;
  min-height: 23px;
}
.outfitted .applied {
  font-weight: 500;
  color: #8cedd8;
  font-size: 13px;
}
.gloves button {
  display: grid;
  min-width: 0;
  padding: 4px 3px 8px;
  justify-items: center;
  gap: 4px;
  font-size: 13px;
}
.gloves img {
  width: 100%;
  max-width: 96px;
  height: clamp(54px, 9dvh, 82px);
  object-fit: contain;
  mask-image: linear-gradient(black 78%, transparent);
}
@media (max-height: 660px) {
  .gloves img {
    height: 39px;
  }
}
.outfitted .presets {
  padding-top: 10px;
  border-top: 1px solid #b1ecf030;
}
.outfitted .compact button {
  min-height: 33px;
  font-size: 12px;
  color: #b8d2d7;
  background: transparent;
  border-color: #91c6c452;
}
.outfitted .compact button:hover {
  color: white;
  background: #233e47;
}
.model-dock.agent-view {
  width: min(732px, calc(100vw - 32px));
  height: min(734px, calc(100dvh - 32px));
  inset: 0;
  margin: auto;
  grid-template-rows: auto auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  max-height: none;
  background: #0d202b;
}
dialog.model-dock.agent-view::backdrop {
  background: rgb(4 16 23 / 56%);
  backdrop-filter: blur(5px);
}
.agent-view .targets {
  width: min(100%, 312px);
}
.agent-body {
  display: grid;
  min-height: 0;
  grid-template-columns: minmax(140px, 28%) 1fr;
  gap: 14px;
}
.agents {
  display: grid;
  grid-template-rows: repeat(4, minmax(0, 1fr));
  gap: 8px;
  min-height: 0;
}
.agents button {
  display: flex;
  align-items: center;
  min-height: 0;
  padding: 0;
  text-align: left;
  overflow: hidden;
  background: linear-gradient(117deg, #36515b, #162f3d);
  border: 1px solid #7ecede1c;
}
.agents button:hover {
  border-color: #a9ccd4;
}
.agents button[aria-pressed='true'] {
  background: linear-gradient(117deg, #3b766f, #173f41);
  border-color: #8af4d6;
  box-shadow: none;
}
.agents img {
  height: 100%;
  width: 58%;
  object-fit: cover;
  object-position: 40% top;
  mask-image: linear-gradient(90deg, black 73%, transparent);
}
.agents span {
  font-size: 16px;
  margin-left: -4px;
  position: relative;
}
.agents small {
  font-weight: 500;
  font-size: 12px;
  opacity: 0.78;
  display: block;
  margin-bottom: 3px;
}
@media (max-height: 650px), (max-width: 740px) {
  .model-dock.outfitted {
    gap: 7px;
    padding: 12px;
  }
  .outfitted:not(.agent-view) {
    width: min(300px, 44vw);
  }
  .outfitted .presets {
    gap: 4px;
    padding-top: 5px;
  }
  .agent-body {
    gap: 8px;
  }
  .agents {
    gap: 5px;
  }
  .agents span {
    font-size: 14px;
  }
  .agents img {
    object-fit: contain;
    object-position: 0 bottom;
  }
}
@media (max-width: 600px) and (orientation: portrait) {
  .outfitted:not(.agent-view) {
    width: calc(100vw - 24px);
    max-height: clamp(324px, 55dvh, 445px);
  }
  .model-dock.agent-view {
    width: calc(100vw - 24px);
    height: calc(100dvh - 24px);
  }
  .agent-view .targets {
    width: 100%;
  }
  .agent-body {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
  .agents {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-template-rows: auto;
    gap: 4px;
  }
  .agents button {
    display: grid;
    justify-items: center;
    padding: 3px 0 6px;
    text-align: center;
    gap: 4px;
  }
  .agents span {
    font-size: 13px;
    margin: 0;
  }
  .agents small {
    font-size: 10px;
    margin-bottom: 0;
  }
  .agents img {
    width: 100%;
    height: clamp(44px, 8dvh, 74px);
    object-position: center bottom;
    mask-image: linear-gradient(black 82%, transparent);
  }
}
@media (max-height: 680px) and (max-width: 360px) and (orientation: portrait) {
  .model-dock.outfitted {
    padding: 8px 10px;
    gap: 5px;
  }
  .outfitted .slots button,
  .outfitted .targets button {
    min-height: 29px;
  }
}
@media (max-height: 480px) and (orientation: landscape) {
  .model-dock.outfitted {
    padding: 8px 10px;
    inset: 10px auto auto 10px;
    gap: 5px;
  }
  .model-dock.agent-view {
    inset: 0;
    height: calc(100dvh - 16px);
  }
  .agent-body {
    grid-template-columns: minmax(136px, 30%) 1fr;
  }
  .agents img {
    width: 47%;
  }
  .outfitted .done,
  .outfitted .slots button,
  .outfitted .targets button {
    min-height: 29px;
  }
}
</style>
