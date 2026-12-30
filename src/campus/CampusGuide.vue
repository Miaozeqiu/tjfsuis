<script setup lang="ts">
import { campusPhoto } from './photographs'
import PixelIcon from './pixel/PixelIcon.vue'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch, watchEffect } from 'vue'
import { drawRoute, instructions, walkingPath } from './directions'
import { findPlaces } from './views'
import type { Campus, Group, Point, Spot } from './maps'

const props = defineProps<{
  campus: Campus
  image: HTMLCanvasElement
  start: Point
  stamps: string[]
  favorites: string[]
  initialTab?: '打卡' | '收藏'
  target?: Spot
}>()
const emit = defineEmits<{
  close: []
  favorite: [name: string]
  travel: [spot: Spot, auto: boolean]
  startAt: [spot: Spot]
}>()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const overview = useTemplateRef<HTMLCanvasElement>('overview')
const groups: (Group | '打卡' | '收藏')[] = ['打卡', '收藏', '校门', '教学', '生活', '宿舍', '文体']
const group = ref<(typeof groups)[number]>(props.initialTab ?? props.target?.group ?? '打卡')
const defaultStop = props.campus.spots.find(
  (s) => s.stamp && s.name === (props.campus.mapKey === 'binhai' ? '滨海主楼' : '钟楼'),
)!
const selected = ref<Spot>((!props.initialTab && props.target) || defaultStop)
const saved = computed(() => props.favorites.includes(selected.value.name))
const search = useTemplateRef<HTMLInputElement>('search')
const query = ref('')
const searching = computed(() => !!query.value.trim())
const visible = computed(() =>
  searching.value
    ? findPlaces(props.campus.spots, query.value, props.campus.mapKey)
    : props.campus.spots
        .filter((s) => {
          if (group.value === '打卡') return s.stamp
          if (group.value === '收藏') return props.favorites.includes(s.name)
          return s.group === group.value
        })
        .sort((a, b) => Number(a.name.startsWith('教师')) - Number(b.name.startsWith('教师'))),
)
watch(visible, (spots) => {
  if (spots.length && !spots.some((s) => s.name === selected.value.name)) selected.value = spots[0]
}, { immediate: true })
watch(query, () => {
  if (searching.value && visible.value[0]) selected.value = visible.value[0]
  dialog.value?.querySelector('.stops')?.scrollTo(0, 0)
})
function searchKey(e: KeyboardEvent) {
  if (e.isComposing || !searching.value) return
  if (e.key === 'Escape') {
    e.preventDefault()
    query.value = ''
  }
  if (!visible.value.length) return
  if (e.key === 'Enter') {
    dialog.value?.querySelector<HTMLButtonElement>('.stops [aria-pressed="true"]')?.focus()
    search.value?.blur()
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const i = visible.value.findIndex((s) => s.name === selected.value.name)
    const next = (i + (e.key === 'ArrowDown' ? 1 : -1) + visible.value.length) % visible.value.length
    selected.value = visible.value[next]
    dialog.value?.querySelectorAll('.stops button')[next]?.scrollIntoView({ block: 'nearest' })
  }
}
function marker(s: Spot, i: number) {
  if (s.group === '宿舍' && /\d/.test(s.name))
    return (s.name.startsWith('教师') ? '教' : '') + s.name.match(/\d+/)?.[0]
  if (s.group === '校门' && !searching.value) return s.destination ? '车' : '门'
  return i + 1
}
const labels = computed(() => {
  const names =
    props.campus.mapKey === 'binhai'
      ? [
          '学府路门',
          '滨海主楼',
          '一号教学楼',
          '三号教学楼',
          '滨海图书馆',
          '二号教学楼',
          '映清湖',
          '体育场',
          '一食堂',
          '二食堂',
          '篮球场',
          '东门',
          '网球馆',
          '第14学生公寓',
          '新北门',
          '快递站',
        ]
      : [
          '绍兴道门',
          '马场道门',
          '钟楼前喷泉门',
          '体育场',
          '逸夫教学楼',
          '钟楼',
          '图书馆 B 区',
          '学生食堂',
          '和平楼',
          '大学生活动中心',
          '第1学生公寓',
          '体育馆',
        ]
  return props.campus.spots.filter(
    (s) => names.includes(s.name) && !visible.value.some((v) => v.name === s.name),
  )
})
// Centre building labels on the facade. Routes still finish at the accessible door.
const anchors = computed(
  () =>
    new Map(
      props.campus.spots.map((spot) => {
        const building = props.campus.props.find((p) => p.name === spot.name && p.entrance)
        const x = building?.x ?? spot.x
        const y = building?.y ?? spot.y
        return [
          spot.name,
          {
            left: Math.min(94, Math.max(6, ((x + 0.5) / props.campus.data.width) * 100)) + '%',
            top: Math.min(97, Math.max(4, ((y - (building ? 3 : 2)) / props.campus.data.height) * 100)) + '%',
          },
        ]
      }),
    ),
)
function label(s: Spot) {
  return s.name
    .replace('钟楼前喷泉门', '喷泉门')
    .replace('号教学楼', '教')
    .replace('教学楼', '楼')
    .replace('学生食堂', '食堂')
    .replace('大学生活动中心', '活动中心')
    .replace('第14学生公寓', '十四宿')
    .replace('第1学生公寓', '一宿')
}

const photograph = computed(() => campusPhoto(props.campus.mapKey, selected.value.name))
const planUrl = computed(
  () =>
    'https://bhws.tjfsu.edu.cn/UploadFile/' +
    (props.campus.mapKey === 'binhai' ? '20250905100205755' : '20250905100156660') +
    '.jpg',
)
const path = computed(() => visible.value.length ? walkingPath(props.campus, props.start, selected.value) : [])
const steps = computed(() => instructions(props.campus, path.value))
function selectLabel(s: Spot) {
  query.value = ''
  group.value = s.group
  selected.value = s
}
function chooseGroup(g: typeof group.value) {
  query.value = ''
  group.value = g
  if (visible.value.length) selected.value = visible.value[0]
}
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => {
  dialog.value?.close()
  if (overview.value) overview.value.width = 0
})
watchEffect(() => {
  const c = overview.value
  if (!c) return
  c.width = props.image.width
  c.height = props.image.height
  const ctx = c.getContext('2d')!
  ctx.drawImage(props.image, 0, 0)
  ctx.fillStyle = '#0b282638'
  ctx.fillRect(0, 0, c.width, c.height)
  drawRoute(ctx, path.value, 16, true)
})
</script>
<template>
  <dialog ref="dialog" class="wood" aria-label="校园导览图" @cancel.prevent="emit('close')" @click.self="emit('close')">
    <div class="guide-body">
      <header>
        <h2><PixelIcon name="guide" />{{ campus.mapKey === 'machangdao' ? '马场道校区' : campus.label }}</h2>
        <small>上北下南 · 通行以现场为准</small>
        <a :href="planUrl" target="_blank" rel="noopener noreferrer">校方迎新图 ↗</a>
        <button class="close-key" aria-label="关闭导览图" autofocus @click="emit('close')"><PixelIcon name="close" /></button>
      </header>
      <div class="layout" :class="{ tall: campus.mapKey === 'binhai' }">
        <div class="map-area">
          <div class="plan">
            <canvas ref="overview" aria-label="校园步行路线" />
            <button
              type="button"
              class="tag"
              v-for="s in labels"
              :key="s.name"
              :style="anchors.get(s.name)"
              :aria-label="'查看' + s.name"
              @click="selectLabel(s)"
            >
              {{ label(s) }}
            </button>
            <button
              v-for="(s, i) in visible"
              :key="s.name"
              :class="['marker', { teacher: s.name.startsWith('教师'), active: s.name === selected.name }]"
              :aria-label="'定位' + s.name"
              :title="s.name"
              :style="anchors.get(s.name)"
              @click="selected = s"
            >
              {{ marker(s, i) }}
            </button>
            <span
              class="you"
              :style="{
                left: ((start.x + 0.5) / campus.data.width) * 100 + '%',
                top: ((start.y + 0.625) / campus.data.height) * 100 + '%',
              }"
            ></span>
          </div>
          <span class="north">▲<br />北</span>
        </div>
        <div class="sidebar">
          <input
            ref="search"
            v-model="query"
            type="search"
            aria-label="搜地点或楼号"
            autocomplete="off"
            :placeholder="
              campus.mapKey === 'binhai' ? '地点或教室，如三教、BM403' : '地点或教室，如三宿、E101'
            "
            @keydown="searchKey"
          />
          <nav aria-label="地点分类">
            <button
              v-for="g in groups"
              :key="g"
              :aria-pressed="!searching && group === g"
              @click="chooseGroup(g)"
            >
              {{ g }}
            </button>
          </nav>
          <p v-if="searching && !visible.length" role="status">本校区没有匹配的地点</p>
          <div v-else-if="!visible.length" class="empty-favorites">
            <PixelIcon name="book" />
            <p>还没有收藏地点</p>
            <small>选一个地点，点击星标就能收藏。</small>
            <button @click="chooseGroup('打卡')">浏览打卡地点</button>
          </div>
          <div v-else class="stops" :key="group">
            <button
              v-for="(s, i) in visible"
              :key="s.name"
              :aria-label="s.name"
              :aria-pressed="selected.name === s.name"
              @click="selected = s"
            >
              <b>{{ marker(s, i) }}</b
              >{{ s.destination ? '校车站（游戏）' : s.name
              }}<strong v-if="stamps.includes(s.name)">✓</strong>
            </button>
          </div>
          <div v-if="visible.length" class="directions" :key="selected.name">
            <div class="destination">
              <small><i />当前位置 → <b>{{ selected.name }}</b></small>
              <button class="favorite" :aria-pressed="saved" :aria-label="'收藏' + selected.name"
                @click="emit('favorite', selected.name)">
                <PixelIcon name="star" />{{ saved ? '已收藏' : '收藏' }}
              </button>
            </div>
            <p>
              {{
                selected.destination
                  ? '乘校车切换到' + selected.detail + '，游戏站点不对应实际班车。'
                  : selected.detail
              }}
              <a v-if="photograph" :href="photograph" target="_blank" rel="noopener noreferrer"
                >对照校方实景 ↗</a
              >
            </p>
            <ol>
              <li v-for="s in steps" :key="s.end">
                <b>{{ s.arrow }}</b
                >{{ s.turn }}{{ s.name }}
              </li>
              <li v-if="!steps.length">
                {{
                  !path.length
                    ? '请重新选择出发校门'
                    : path.length > 1
                      ? '就在附近，跟着地面指引走。'
                      : '已到达'
                }}
              </li>
            </ol>
          </div>
          <div v-if="visible.length" class="actions">
            <button
              v-if="selected.group === '校门' && !selected.destination"
              @click="emit('startAt', selected)"
            >
              从此门出发
            </button>
            <button v-else @click="emit('travel', selected, false)">自己走</button>
            <button @click="emit('travel', selected, true)">自动步行</button>
          </div>
        </div>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
dialog.wood {
  padding: 5px;
  overscroll-behavior: contain;
  width: min(1100px, calc(100vw - 20px));
  max-height: calc(100dvh - 20px);
}
.guide-body {
  padding: 12px 14px;
  border: 2px solid var(--rim);
  background: var(--paper);
  font-family: var(--font-sans);
}
header,
nav,
.actions,
.stops button {
  display: flex;
  align-items: center;
  gap: 8px;
}
h2 {
  display: flex;
  align-items: center;
  gap: 7px;
  font: 20px/1.25 var(--pixel);
  margin: 0;
}
h2 svg { width: 30px; height: 30px; }
header small { color: #804120; }
.directions a, header a {
  font-size: 13px;
  color: #774021;
  text-underline-offset: 3px;
  margin-left: 6px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 350px;
  gap: 18px;
  margin-top: 10px;
}
.map-area {
  background: #70402b;
  box-shadow: 0 0 0 2px #64321d, 0 2px #fff1b8;
  display: grid;
  place-items: center;
  position: relative;
  border-radius: 6px;
}
.north {
  position: absolute;
  top: 5px;
  right: 7px;
  text-align: center;
  color: #ffe29a;
  background: #45251cdb;
  border-radius: 4px;
  line-height: 1.1;
  padding: 5px;
  font-size: 12px;
  pointer-events: none;
}
.plan {
  position: relative;
  max-width: 100%;
}
canvas {
  display: block;
  max-width: 100%;
  height: auto;
  max-height: min(72dvh, 680px);
  border-radius: 5px;
}
.marker,
.you,
.stops b,
i {
  border-radius: 50%;
  background: #ffcc6a;
  color: #453011;
  font: 700 13px/1 monospace;
  display: grid;
  place-items: center;
  width: 23px;
  height: 23px;
  flex-shrink: 0;
}
.marker,
.you {
  position: absolute;
  transform: translate(-50%, -50%);
  border: 2px solid #fff4ce;
  box-shadow: 0 2px 5px #17372b99;
}

.tag {
  position: absolute;
  transform: translate(-50%, -50%);
  color: #fffde6;
  border-radius: 3px;
  font-size: 12px;
  letter-spacing: 0;
  line-height: 1.4;
  padding: 1px 4px;
  background: #42241adf;
  cursor: pointer;
  white-space: nowrap;
  border: 0;
}
.tag:hover,
.tag:focus-visible {
  background: #87351f;
  color: white;
}
@media (min-width: 801px) {
  dialog:has(.tall) {
    width: min(94vw, 840px);
  }
  .sidebar {
    max-height: 74dvh;
  }
  .directions {
    min-height: 0;
    overflow: auto;
  }
}

.marker.active,
.marker:hover {
  background: #c73623;
  color: white;
  z-index: 1;
}
.you,
i {
  background: #1a75ff;
  width: 14px;
  height: 14px;
  border: 2px solid white;
  pointer-events: none;
  z-index: 2;
}
i {
  display: inline-block;
  vertical-align: middle;
  margin-right: 6px;
}
.sidebar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
input[type='search'] {
  width: 100%;
  min-height: 36px;
  color: var(--ink);
  background: #fff6d9;
  border: 2px solid #af6637;
  border-radius: 6px;
  font: inherit;
  font-size: 16px;
  padding: 6px 10px;
}
input[type='search']:focus-visible {
  outline: 2px solid #69381c;
  outline-offset: 2px;
}
nav {
  gap: 4px;
}
nav button {
  background: #f8bd68;
  color: #693712;
  border: 1px solid #b37437;
  font: 14px/1.3 var(--pixel);
  padding: 7px 0;
  min-height: 36px;
  border-radius: 4px;
  flex: 1;
  font-size: 14px;
}
nav button[aria-pressed='true'],
.actions button:last-child {
  background: #7e3e22;
  color: #fff5c4;
  border-color: #542819;
  box-shadow: inset 0 2px #a05c2f, inset 0 -3px #5f2a18;
}
.stops {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 3px;
  max-height: clamp(105px, 24vh, 222px);
  overflow: auto;
}
.stops button {
  padding: 7px 5px;
  border-radius: 5px;
  font-size: 14px;
  text-align: left;
  gap: 5px;
}
.stops button:hover,
.stops button[aria-pressed='true'] {
  background: #fff0b8;
}
.stops button[aria-pressed='true'] b {
  color: white;
  background: #c73623;
}
strong {
  margin-left: auto;
  color: #774021;
}
.directions {
  border-top: 2px solid #bd8244;
  padding: 12px 3px 0;
}
.stops b { border: 1px solid #bd7c3c; }
.destination, .favorite, .empty-favorites {
  display: flex;
  align-items: center;
  gap: 4px;
}
.destination {
  justify-content: space-between;
  position: sticky;
  top: 0;
  background: var(--paper);
  z-index: 1;
}
.favorite {
  flex-shrink: 0;
  padding-inline: 6px;
  color: #5a301b;
  background: #ffe9ae;
  border: 1px solid #b57438;
  border-radius: 4px;
  font: 14px/1.25 var(--pixel);
  min-height: 32px;
}
.favorite svg { width: 18px; height: 18px; color: #f6daa9; }
.favorite[aria-pressed=true] svg { color: #ffb31c; }
.empty-favorites {
  flex-direction: column;
  text-align: center;
  padding: 10px;
  grid-row: 3 / -1;
  min-height: 0;
  overflow: auto;
}
.empty-favorites p { font: 18px/1.3 var(--pixel); }
.empty-favorites button {
  margin-top: 10px;
  padding: 8px 16px;
  background: #fff0bf;
  border: 2px solid var(--rim);
  border-radius: 3px;
  font: 15px/1.4 var(--pixel);
}
.directions small {
  font-size: 14px;
}
.directions b {
  color: #774021;
}
p {
  margin: 6px 0;
  color: #623821;
  font-size: 14px;
}
ol {
  font-size: 14px;
  line-height: 1.75;
  padding: 0;
  list-style: none;
  margin: 0;
}
li b {
  display: inline-block;
  width: 23px;
}
.actions {
  margin-top: auto;
}
.actions button {
  flex: 1;
  background: #ffc569;
  box-shadow: inset 0 2px #fff0b4, inset 0 -3px #d79d4e;
  font: 16px/1.35 var(--pixel);
  border: 2px solid #94542c;
  border-radius: 5px;
  padding: 9px;
}
@media (hover: hover) and (pointer: fine) {
  button:hover { filter: brightness(1.1); }
}
@media (prefers-reduced-motion: no-preference) {
  :is(header, nav, .actions) button { transition: transform .12s ease-out; }
  :is(header, nav, .actions) button:active { transform: scale(.97); }
}
@media (max-width: 800px) {
  .layout {
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-columns: 1fr;
    gap: 8px;
  }
  header small {
    display: none;
  }
  .directions a,
  header a {
    font-size: 11px;
    margin-left: 2px;
  }
  h2 {
    font-size: 14px;
  }
  header {
    flex-wrap: wrap;
    gap: 3px;
  }
  header button { width: 36px; height: 36px; }
  header button svg { width: 17px; }
  nav button { font-size: 12px; }
  nav { gap: 2px; }
  .tall .marker.teacher {
    font-size: 8px;
    white-space: nowrap;
    width: 19px;
    border-radius: 4px;
  }
  canvas {
    max-height: min(38dvh, max(125px, 94dvh - 450px));
  }
  .stops button {
    font-size: 13px;
    padding: 4px;
  }
  .tag {
    font-size: 9px;
    padding: 0 2px;
  }
  .tall .tag {
    font-size: 8px;
  }
  .marker {
    width: 16px;
    height: 16px;
    font-size: 10px;

    border-width: 1px;
  }
  .directions {
    padding-top: 6px;
  }
  .you {
    width: 10px;
    height: 10px;
  }
  .tall .marker {
    font-size: 9px;
  }

  .directions p,
  ol {
    font-size: 12px;
  }
}
@media (max-width: 390px) {
  h2 svg { display: none; }
}
header button[aria-label]:focus-visible {
  outline: 2px solid #69381c;
  outline-offset: 1px;
}
/* Keep the destination actions reachable while the list and route scroll. */
@media (max-width: 800px), (max-height: 530px) {
  .guide-body {
    height: calc(100dvh - 36px);
    display: flex;
    flex-direction: column;
    padding: 6px 9px;
  }
  header button { height: 34px; }
  .layout {
    flex: 1;
    min-height: 0;
    margin-top: 5px;
  }
  .sidebar {
    display: grid;
    gap: 5px;
    grid-template-rows: auto auto 1fr 1fr auto;
    min-height: 0;
  }
  .stops, .directions {
    max-height: none;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    align-content: start;
  }
  .directions { padding: 3px 0 0; }
  .plan { min-width: 0; }
  .destination { position: static; }
  .directions p { margin: 2px 0; }
  .directions small { font-size: 12px; }
  .actions button { padding: 7px; }
}
@media (max-height: 530px) and (min-width: 470px) {
  .layout {
    gap: 10px;
    grid-template-columns: minmax(0, 1fr) minmax(254px, 46%);
    grid-template-rows: minmax(0, 1fr);
  }
  canvas { max-height: calc(100dvh - 96px); }
  .sidebar { grid-template-rows: auto auto .8fr 1.2fr auto; gap: 4px; }
  nav button { min-height: 30px; padding-block: 3px; }
  .actions button { padding: 5px; }
  .empty-favorites { justify-content: center; padding: 0; }
  .empty-favorites svg { display: none; }
  .empty-favorites button { margin-top: 0; }
}
</style>
