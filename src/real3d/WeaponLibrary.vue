<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { arsenalURL, classes, slotNames, utility, weapons, type WeaponSpec } from './arsenal'

const props = defineProps<{
  loadout: number[]
  initial?: number
  equip: (id: number) => Promise<void>
  online: boolean
}>()
const emit = defineEmits<{ close: [] }>()
const panel = useTemplateRef('panel')
const grid = useTemplateRef('grid')
const touch = window.matchMedia('(pointer: coarse)').matches
const held = ref(props.initial ?? props.loadout[3] ?? utility.id)
const slot = ref(weapons[held.value]!.slot)
const query = ref('')
const group = ref('')
const pending = ref(false)
const error = ref('')
const aliases: Record<string, string> = {
  m4a1_silencer: 'M4A1-S M4消音',
  usp_silencer: 'USP-S',
  glock18: 'Glock-18',
  galilar: 'Galil AR',
  elite: 'dual berettas',
  p90: 'P90',
  ssg08: '鸟狙',
  awp: '大狙',
  deagle: 'desert eagle 沙鹰',
  hkp2000: 'P2000',
  negev: 'Negev',
  fiveseven: 'five-seven',
  taser: 'Zeus 电击枪',
  incendiary: 'incgrenade',
  revolver: 'R8',
  knife: '刀',
  css: 'classic knife',
  tactical: 'huntsman',
  canis: 'survival',
  cord: 'paracord',
  outdoor: 'nomad',
  push: 'shadow daggers',
  hegrenade: '手榴弹 手雷',
  mp5sd: 'MP5-SD',
  bayonet: '刺刀',
  m9: 'M9 bayonet',
}
const description: Record<string, string> = {
  hegrenade: '投出后延时爆炸，离爆心越近，伤害越高。',
  flashbang: '使面向爆点的对手短暂失去视野，背向爆点可以减轻影响。',
  smokegrenade: '烟幕会遮挡视线，还能扑灭燃烧的地面。',
  molotov: '落地后燃起一片火焰，用来暂时封住通道。',
  incendiary: '在地面形成燃烧区，持续灼伤经过的对手。',
  decoy: '落地后模拟枪声，能吸引附近的机器人。',
}
const labels = new Map<string, string>(classes)
const title = (w: WeaponSpec) => labels.get(w.group)
const picture = (w: WeaponSpec) => arsenalURL(w.key + '.webp')
const normal = (q: string) => q.toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g, '')
const matches = (w: WeaponSpec, q: string) =>
  normal([w.name, w.key, title(w), aliases[w.key], aliases[w.group]].join(' ')).includes(q)
const inSlot = computed(() => weapons.filter((w) => w.slot === slot.value))
const categories = computed(() => classes.filter(([key]) => inSlot.value.some((w) => w.group === key)))
const results = computed(() => {
  const q = normal(query.value)
  return q
    ? weapons.filter((w) => matches(w, q))
    : inSlot.value.filter((w) => !group.value || w.group === group.value)
})
const active = computed(() => results.value.find((w) => w.id === held.value) ?? results.value[0])
const equipped = computed(() => active.value && active.value.id === props.loadout[active.value.slot])
const hint = computed(() => {
  const w = active.value
  if (!w) return ''
  if (w.slot === 3) return description[w.key]
  if (touch) {
    if (w.slot === 2) return '按住「轻击」连续挥刀，点「重击」刺出。'
    if (w.scope) return w.scope.length > 1 ? '点「开镜」，再点「放大」或「关镜」。' : '点「开镜」切换瞄准镜。'
    if (w.altInterval) return '按住「开火」蓄力，提前松开可取消。点「速射」立即击发。'
    if (w.burst) return '点「三连发」切换射击方式。'
    if (w.key.endsWith('silencer')) return '点「拆下」或「安装」切换消音器。'
    if (w.shell) return '逐发装填，点「开火」可打断装填。'
    if (!w.charge) return w.automatic ? '按住「开火」连续射击。' : '每点一次「开火」射出一发。'
  }
  if (w.slot === 2) return '左键轻击，按住可连续挥刀。按 X 重击，按住 F 检视。'
  if (w.charge) return '近距离放电，使用后自动充能。'
  if (w.scope) return w.scope.length > 1 ? '按 X 开镜，再按一次放大，第三次退出。' : '按 X 切换瞄准镜。'
  if (w.altInterval) return '按住左键蓄力，提前松开可取消。按 X 快速击发。'
  if (w.burst) return '按 X 切换三连发与' + (w.automatic ? '自动' : '单发') + '。'
  if (w.key.endsWith('silencer')) return '按 X 拆下或装上消音器。'
  if (w.shell) return '逐发装填，开火可打断装填。'
  return w.automatic ? '按住左键连续射击，按 R 换匣。' : '轻点左键射击，按 R 换匣。'
})
function reveal() {
  nextTick(() => {
    const entry = grid.value?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (entry) entry.scrollIntoView({ block: 'nearest' })
    else if (grid.value) grid.value.scrollTop = 0
  })
}
function selectSlot(i: number) {
  if (pending.value) return
  query.value = group.value = error.value = ''
  slot.value = i
  held.value = props.loadout[i] ?? utility.id
  reveal()
}
function highlight(id: number) {
  held.value = id
  error.value = ''
}
function filter(key: string) {
  group.value = key
  error.value = ''
  reveal()
}
function search() {
  error.value = group.value = ''
  if (grid.value) grid.value.scrollTop = 0
}
function keys(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement || e.altKey || e.ctrlKey || e.metaKey || pending.value) return
  if (/^Digit[1-4]$/.test(e.code)) {
    e.preventDefault()
    selectSlot(Number(e.code[5]) - 1)
  }
}
async function use() {
  if (pending.value || !active.value) return
  pending.value = true
  error.value = ''
  try {
    await props.equip(active.value.id)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return
    error.value =
      e instanceof Error && e.message === 'Custom equipment'
        ? '请先在「装备与人物」中恢复这个位置的默认模型。'
        : '装备加载失败，已保留原装备，请重试。'
  } finally {
    pending.value = false
  }
}
onMounted(() => {
  panel.value?.showModal()
  reveal()
})
onBeforeUnmount(() => panel.value?.close())
</script>

<template>
  <dialog
    ref="panel"
    class="library"
    aria-labelledby="arsenal-title"
    @cancel.prevent="emit('close')"
    @keydown="keys"
    @click.self="emit('close')"
  >
    <section class="sheet">
      <header>
        <h2 id="arsenal-title">武器库</h2>
        <span class="count">{{ weapons.length }} 件装备</span>
        <span v-if="online" class="ongoing">对局进行中</span>
        <input
          type="search"
          v-model="query"
          :disabled="pending"
          placeholder="搜索全部武器"
          aria-label="搜索全部武器"
          autocomplete="off"
          @input="search"
        />
        <button type="button" class="close" autofocus aria-label="关闭武器库" @click="emit('close')">
          ×
        </button>
      </header>
      <nav aria-label="装备位置">
        <button
          v-for="(name, i) in slotNames"
          :key="name"
          :disabled="pending"
          :aria-pressed="slot === i && !query"
          @click="selectSlot(i)"
        >
          <b>{{ i + 1 }}</b
          ><span>{{ name }}</span>
          <small>{{ weapons[loadout[i] ?? -1]?.name ?? '未装备' }}</small>
        </button>
      </nav>
      <div class="content">
        <div class="catalog">
          <div class="filter" v-if="!query && categories.length > 1" role="group" aria-label="武器类别">
            <button :aria-pressed="!group" :disabled="pending" @click="filter('')">全部</button>
            <button
              v-for="[id, label] in categories"
              :key="id"
              :disabled="pending"
              :aria-pressed="group === id"
              @click="filter(id)"
            >
              {{ label }}
            </button>
          </div>
          <div class="results" v-else>
            {{ query ? '搜索结果' : slotNames[slot] }} · {{ results.length }} 件
          </div>
          <div class="grid" ref="grid" role="group" aria-label="可选武器">
            <button
              v-for="w in results"
              :key="w.id"
              class="entry"
              :data-id="w.id"
              :aria-label="w.name"
              :aria-pressed="active?.id === w.id"
              :disabled="pending"
              @click="highlight(w.id)"
              @dblclick="use"
            >
              <img :src="picture(w)" alt="" loading="lazy" draggable="false" />
              <span>{{ w.name }}</span>
              <small v-if="loadout[w.slot] === w.id">已装备</small>
            </button>
            <div class="nothing" v-if="!results.length">
              没有找到相关武器
              <button @click="selectSlot(slot)">清除搜索</button>
            </div>
          </div>
        </div>
        <aside v-if="active">
          <div class="hero"><img :src="picture(active)" alt="" draggable="false" /></div>
          <div class="description">
            <small>{{ slotNames[active.slot] }}　/　{{ title(active) }}</small>
            <h3>{{ active.name }}</h3>
            <dl v-if="active.slot < 2 && !active.charge">
              <div>
                <dt>弹匣</dt>
                <dd>{{ active.capacity }} 发</dd>
              </div>
              <div>
                <dt>基础伤害</dt>
                <dd>{{ active.damage }}{{ (active.pellets ?? 1) > 1 ? ' × ' + active.pellets : '' }}</dd>
              </div>
              <div>
                <dt>射击方式</dt>
                <dd>
                  {{
                    active.altInterval
                      ? '蓄力 / 速射'
                      : active.burst
                        ? '可切三连发'
                        : active.automatic
                          ? '全自动'
                          : active.group === 'sniper' || active.shell
                            ? '手动'
                            : '半自动'
                  }}
                </dd>
              </div>
            </dl>
            <dl v-else-if="active.charge">
              <div>
                <dt>冷却</dt>
                <dd>{{ active.charge }} 秒</dd>
              </div>
              <div v-if="active.slot === 3">
                <dt>高抛</dt>
                <dd>{{ touch ? '按住高抛' : '左键' }}</dd>
              </div>
              <div v-if="active.slot === 3">
                <dt>低抛</dt>
                <dd>{{ touch ? '按住低抛' : 'X' }}</dd>
              </div>
            </dl>
            <p>{{ hint }}</p>
          </div>
          <div class="confirm">
            <span v-if="error" role="alert">{{ error }}</span>
            <button class="apply" :disabled="pending" @click="use">
              {{ pending ? '正在装备…' : equipped ? '使用并返回' : '装备并返回' }}
            </button>
          </div>
        </aside>
      </div>
    </section>
  </dialog>
</template>

<style scoped>
.library {
  --gold: #ffce78;
  --muted: #afc3d4;
  --edge: #b4cee52c;
  background: transparent;
  color: #f3f8ff;
  padding: 0;
  margin: auto;
  border: 0;
  width: min(1050px, 95vw);
  height: min(708px, 92dvh);
  max-width: none;
  max-height: none;
  font: 500 14px/1.4 var(--font-sans);
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  user-select: none;
  box-shadow: 0 28px 90px #0007;
  border-radius: 12px;
}
.library::backdrop {
  background: #0613219c;
  backdrop-filter: blur(5px);
}
.sheet {
  display: grid;
  grid-template-rows: auto auto 1fr;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: linear-gradient(117deg, #172b3eea, #0c1725fa 75%);
  border: 1px solid var(--edge);
  border-radius: inherit;
  box-sizing: border-box;
}
.library button {
  color: inherit;
  background: none;
  border: 0;
  border-radius: 0;
  font: inherit;
  cursor: pointer;
  padding: 0;
  touch-action: manipulation;
}
.library button:disabled {
  cursor: wait;
}
.library button:focus-visible,
.library input:focus-visible {
  outline: 2px solid #89dfff;
  outline-offset: -2px;
}
header {
  display: flex;
  align-items: center;
  padding: 19px 22px;
  gap: 16px;
}
h2,
h3,
p,
dl,
dd {
  margin: 0;
}
h2 {
  font-size: 26px;
  letter-spacing: 2px;
}
.count,
.ongoing,
.results,
dt,
.description small {
  color: var(--muted);
  font-size: 12px;
}
.ongoing {
  color: var(--gold);
}
header input {
  margin-left: auto;
  width: clamp(125px, 20vw, 226px);
  min-width: 0;
  padding: 9px 13px;
  border-radius: 5px;
  color: white;
  font: inherit;
  border: 1px solid var(--edge);
  background: #020b1680;
  user-select: text;
}
header input::placeholder {
  color: #abc0d0;
}
.library .close {
  font: 300 30px/1 Arial;
  width: 34px;
  height: 34px;
  color: #ccdbea;
}
nav {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  background: #0613219c;
  border-block: 1px solid var(--edge);
}
nav button {
  position: relative;
  display: grid;
  align-items: center;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 13px;
  text-align: left;
  min-width: 0;
}
.library nav button {
  padding: 13px 20px;
  border-right: 1px solid var(--edge);
}
nav button b {
  font: italic 800 24px/1 Arial;
  grid-row: 1/3;
  color: #91acbf;
}
nav span {
  font-weight: 700;
  font-size: 16px;
}
nav small {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #abc2d4;
  font-size: 12px;
}
.library nav button[aria-pressed='true'] {
  background: linear-gradient(0deg, #fac36921, transparent);
  box-shadow: inset 0 -3px var(--gold);
}
nav button[aria-pressed='true'] :is(b, span) {
  color: var(--gold);
}
.content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 34%;
  min-height: 0;
}
.catalog {
  min-height: 0;
  display: grid;
  grid-template-rows: auto 1fr;
  min-width: 0;
}
.filter,
.results {
  display: flex;
  align-items: center;
  gap: 18px;
  min-height: 50px;
  margin: 0 20px;
  overflow: auto;
  scrollbar-width: none;
  white-space: nowrap;
}
.filter button {
  color: #b9cbda;
  font-size: 13px;
  min-height: 35px;
}
.filter button[aria-pressed='true'] {
  color: white;
  font-weight: bold;
  box-shadow: inset 0 -2px var(--gold);
}
.grid {
  display: grid;
  gap: 9px;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-content: start;
  padding: 1px 17px 18px 20px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-color: #9bbbc772 transparent;
  scrollbar-width: thin;
}
.library .entry {
  display: grid;
  grid-template-rows: 1fr auto;
  gap: 3px;
  position: relative;
  align-items: center;
  min-width: 0;
  background: linear-gradient(140deg, #47647c55, #283a4c44);
  border: 1px solid var(--edge);
  border-radius: 5px;
  padding: 16px 10px 10px;
  text-align: left;
}
.entry img {
  width: 100%;
  height: clamp(60px, 10vh, 91px);
  object-fit: contain;
  filter: drop-shadow(0 6px 5px #02071388);
}
.entry span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  font-size: 13px;
}
.entry small {
  position: absolute;
  right: 7px;
  top: 5px;
  color: #8aebcd;
  font-size: 10px;
}
.library .entry[aria-pressed='true'] {
  background: radial-gradient(ellipse at center, #52697b, #213346);
  border-color: var(--gold);
  box-shadow: inset 0 -2px var(--gold);
}
@media (hover: hover) {
  .library button:hover:not(:disabled) {
    color: white;
    background-color: #b8e7ff15;
  }
  .library .entry:hover:not(:disabled) {
    border-color: #b6d7e5;
  }
}
.nothing {
  grid-column: 1/-1;
  text-align: center;
  margin-top: 30px;
  color: var(--muted);
}
.nothing button {
  margin-left: 14px;
  color: var(--gold);
}
aside {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-height: 0;
  border-left: 1px solid var(--edge);
  background: linear-gradient(160deg, #31476080, #0a1320 75%);
  padding: 22px;
  overflow: auto;
  overscroll-behavior: contain;
}
.hero {
  display: grid;
  place-items: center;
  min-height: 95px;
  flex: 1;
  position: relative;
  isolation: isolate;
}
.hero::before {
  position: absolute;
  inset: 0;
  content: '';
  z-index: -1;
  background: radial-gradient(ellipse, #6795ae33, transparent 68%);
}
.hero img {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 18px 12px #0007);
}
h3 {
  font-size: 24px;
  line-height: 1.45;
  margin: 5px 0 13px;
}
dl {
  display: flex;
  gap: 7px;
  justify-content: space-between;
  border-block: 1px solid var(--edge);
  padding: 12px 0;
}
dd {
  font-size: 15px;
  font-weight: 700;
  margin-top: 4px;
}
.description p {
  margin-top: 13px;
  color: #cedeec;
  font-size: 13px;
  line-height: 1.6;
}
.confirm {
  margin-top: auto;
  display: grid;
  gap: 6px;
}
.confirm span {
  font-size: 12px;
  color: #ffbd99;
}
.library .apply {
  background: var(--gold);
  color: #201a12;
  min-height: 46px;
  font-weight: 800;
  font-size: 16px;
  border-radius: 5px;
  letter-spacing: 0.03em;
}
.library .apply:hover:not(:disabled) {
  background: #ffdf9c;
  color: #141c26;
}
.library .apply:disabled {
  opacity: 0.74;
}
@media (max-width: 860px), (max-height: 570px) {
  .library {
    width: 97vw;
    height: 96dvh;
  }
  header {
    padding: 8px 14px;
    gap: 10px;
  }
  h2 {
    font-size: 20px;
  }
  header input {
    padding: 6px 10px;
    font-size: 16px;
  }
  .library nav button {
    padding: 7px 10px;
    column-gap: 7px;
  }
  .filter,
  .results {
    min-height: 40px;
    margin-inline: 12px;
    gap: 13px;
  }
  .grid {
    gap: 7px;
    padding-inline: 10px;
  }
  .library .entry {
    padding: 14px 7px 6px;
  }
  .entry img {
    height: 58px;
  }
  aside {
    padding: 13px;
    gap: 10px;
  }
  h3 {
    font-size: 20px;
    margin: 3px 0 7px;
  }
  dl {
    padding: 7px 0;
  }
  dd {
    font-size: 13px;
  }
  .description p {
    font-size: 12px;
    margin-top: 7px;
  }
}
@media (max-height: 480px) and (min-width: 631px) {
  .hero,
  .description small {
    display: none;
  }
  .content {
    grid-template-columns: minmax(0, 1fr) max(32%, 230px);
  }
  .library nav button {
    padding-block: 5px;
  }
  nav span {
    font-size: 14px;
  }
  .library .apply {
    min-height: 38px;
  }
  .library {
    width: calc(97vw - env(safe-area-inset-left) - env(safe-area-inset-right));
    height: calc(98dvh - env(safe-area-inset-bottom));
  }
  .confirm {
    position: sticky;
    bottom: 0;
  }
}
@media (max-width: 630px) {
  .library {
    max-height: calc(99dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    border-radius: 8px;
  }
  .count,
  .ongoing,
  nav button b,
  .hero,
  dl,
  .description small {
    display: none;
  }
  .library nav button {
    display: block;
    padding: 10px 4px;
    text-align: center;
  }
  nav span {
    font-size: 14px;
  }
  nav small {
    display: block;
    margin-top: 2px;
    font-size: 10px;
  }
  .content {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(0, 1fr) auto;
  }
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  aside {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    border-left: 0;
    border-top: 1px solid var(--edge);
    align-items: center;
    max-height: 26dvh;
  }
  h3 {
    font-size: 17px;
    margin: 0;
  }
  .description p {
    line-height: 1.35;
  }
  .confirm {
    margin: 0;
    max-width: 120px;
  }
  .library .apply {
    padding: 0 12px;
    font-size: 14px;
  }
  .filter {
    gap: 15px;
  }
}
@media (max-height: 340px) {
  .description p,
  .hero {
    display: none;
  }
}
</style>
