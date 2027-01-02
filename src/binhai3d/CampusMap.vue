<script setup lang="ts">
import CampusGlyph from '../campus/CampusGlyph.vue'
import { campusPhoto } from '../campus/photographs'
import CityPlan from '../machang3d/CityPlan.vue'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import type { CampusPlan } from './tour'
import type { XZ } from './model'
import type { View } from './routes'
import { findPlaces } from '../campus/views'
import { mapLandmark } from './lettering'
import PlanBase from './PlanBase.vue'

const props = defineProps<{
  plan: CampusPlan
  initial: string
  driving: boolean
  cartoon: boolean
  readOnly?: boolean
}>()
const emit = defineEmits<{ close: []; go: [place: View, action: 'see' | 'stand' | 'drive' | 'navigate'] }>()
const { places, campus } = props.plan
const city = !!campus
const campusName = city ? '马场道校区' : '滨海校区'
const selected = shallowRef(places.find((p) => p.name === props.initial) ?? places[0])
const photograph = computed(() => campusPhoto(city ? 'machangdao' : 'binhai', selected.value.name))
const preview = ref(false)
const route = computed(() => (preview.value ? props.plan.preview(selected.value) : []))
const distance = computed(() =>
  Math.round(
    route.value.slice(1).reduce((len, [x, z], i) => {
      const [a, b] = route.value[i]
      return len + Math.hypot(x - a, z - b)
    }, 0),
  ),
)
const dialog = useTemplateRef('dialog')
const area = useTemplateRef('area')
const search = useTemplateRef('search')
const query = ref('')
const results = computed(() => findPlaces(places, query.value, city ? 'machangdao' : 'binhai'))
const focused = ref(false)
const suggestion = ref(0)
watch(query, () => {
  suggestion.value = 0
})
const searching = computed(() => focused.value && !!query.value.trim())
function pick(p: View, locate = false) {
  selected.value = p
  preview.value = true
  query.value = ''
  search.value?.blur()
  if (locate) {
    zoom.value = Math.max(1.85, zoom.value)
    const [x, y] = offset(p.at)
    move(-x, -y)
  }
}
function searchKeys(e: KeyboardEvent) {
  if (e.isComposing || !searching.value || !results.value.length) return
  if (e.key === 'Enter') pick(results.value[suggestion.value], true)
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    suggestion.value =
      (suggestion.value + (e.key === 'ArrowDown' ? 1 : -1) + results.value.length) % results.value.length
    dialog.value?.querySelectorAll('.matches button')[suggestion.value]?.scrollIntoView({ block: 'nearest' })
  }
}
const width = ref(0),
  height = ref(0)
const searchHint = computed(() => {
  if (props.cartoon && width.value < 330) return '搜地点'
  if (width.value < (props.cartoon ? 745 : 590)) return '搜地点或教室'
  return city ? '搜地点或教室，如 E101' : '搜地点或教室，如 BM403'
})
const wide = computed(() => !city && width.value > height.value)
const zoom = ref(1)
const pan = ref<XZ>([0, 0])
// Keep the street along the south edge above the legend on tall maps.
const legendSpace = computed(() => (props.cartoon && !city && !wide.value && height.value > 385 ? 28 : 0))
const scale = computed(
  () =>
    zoom.value *
    Math.min(
      (width.value - 30) / (city ? 425 : wide.value ? 965 : 484),
      (height.value - legendSpace.value - 26) / (city ? 355 : wide.value ? 484 : 965),
    ),
)
const scaleMeters = computed(() => {
  if (props.cartoon && scale.value * 50 < 30) return 100
  return zoom.value > 2 && (!props.cartoon || scale.value * 20 >= 30) ? 20 : 50
})
const scaleWidth = computed(() => scaleMeters.value * scale.value)
const heading = computed(() => (wide.value ? -90 : 0))
const cx = computed(() => width.value / 2 + pan.value[0])
const cy = computed(() => (height.value - legendSpace.value) / 2 + pan.value[1])
function offset([x, z]: XZ): XZ {
  return wide.value
    ? [(z + 240) * scale.value, (10 - x) * scale.value]
    : [(x - 10) * scale.value, (z + 240) * scale.value]
}
function point(at: XZ): XZ {
  const [x, y] = offset(at)
  return [cx.value + x, cy.value + y]
}
function position(at: XZ) {
  const [x, y] = point(at)
  return { left: x + 'px', top: y + 'px' }
}
function move(x: number, y: number) {
  const limit = (delta: number, extent: number) => Math.max(-extent, Math.min(extent, delta))
  pan.value = [
    limit(x, Math.max(0, (city ? 214 : wide.value ? 490 : 255) * scale.value - width.value / 2 + 42)),
    limit(y, Math.max(0, (city ? 180 : wide.value ? 255 : 490) * scale.value - height.value / 2 + 42)),
  ]
}
function fit() {
  zoom.value = 1
  pan.value = [0, 0]
}
function magnify(factor: number, anchor = point(selected.value.at)) {
  const before = zoom.value
  zoom.value = Math.max(1, Math.min(6, before * factor))
  if (zoom.value === 1) return fit()
  const change = zoom.value / before - 1
  move(pan.value[0] + (cx.value - anchor[0]) * change, pan.value[1] + (cy.value - anchor[1]) * change)
}
function wheel(e: WheelEvent) {
  const rect = area.value!.getBoundingClientRect()
  magnify(Math.exp(-e.deltaY * 0.002), [e.clientX - rect.left, e.clientY - rect.top])
}
const pointers = new Map<number, XZ>()
let pressedLabel: string | undefined
let down: XZ = [0, 0],
  drag = false
function startPan(e: PointerEvent) {
  if (e.button !== 0) return
  pressedLabel = (e.target as HTMLElement).dataset.place
  down = [e.clientX, e.clientY]
  pointers.set(e.pointerId, down)
  drag = pointers.size > 1
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
}
function panMap(e: PointerEvent) {
  const prev = pointers.get(e.pointerId)
  if (!prev) return
  const x = e.clientX,
    y = e.clientY
  if (!drag && Math.hypot(x - down[0], y - down[1]) < 5) return
  drag = true
  pointers.set(e.pointerId, [x, y])
  if (pointers.size === 2) {
    const [a, b] = [...pointers.entries()].find(([id]) => id !== e.pointerId)![1]
    const rect = area.value!.getBoundingClientRect()
    magnify(Math.hypot(x - a, y - b) / Math.max(1, Math.hypot(prev[0] - a, prev[1] - b)), [
      (a + x) / 2 - rect.x,
      (b + y) / 2 - rect.y,
    ])
  }
  move(pan.value[0] + (x - prev[0]) / pointers.size, pan.value[1] + (y - prev[1]) / pointers.size)
}
function tap(e: MouseEvent) {
  if (e.detail && drag) return
  const label = e.detail ? pressedLabel : (e.target as HTMLElement).dataset.place
  if (label !== undefined) return pick(places[Number(label)])
  const rect = area.value!.getBoundingClientRect()
  const x = e.clientX - rect.x,
    y = e.clientY - rect.y
  let radius = Math.max(17, scale.value * 24),
    nearest: View | undefined
  for (const p of places) {
    const [a, b] = point(p.at),
      d = Math.hypot(x - a, y - b)
    if (d < radius) {
      nearest = p
      radius = d
    }
  }
  if (nearest) pick(nearest)
}
// On tall screens the city fits across the short axis. Keep the gates
// tappable without covering the courtyard or the south-side ball courts.
const callouts: Record<string, [number, number]> = {
  钟楼前喷泉门: [0.29, -1],
  马场道门: [0.7, -1],
  南门球场: [0.24, 1],
  绍兴道门: [0.57, 1],
  校车站: [0.85, 1],
}
const shortNames: Record<string, string> = {
  大学生活动中心: '活动中心',
  逸夫教学楼: '逸夫楼',
  国际交流中心: '交流中心',
  钟楼前喷泉: '喷泉',
  行政楼东侧停车区: '停车区',
  体育馆东侧停车场: '停车场',
  '图书馆 A 区': '图书馆A',
  '图书馆 B 区': '图书馆B',
}
// Allow a little space either side of the anchor before hiding a label.
// Nested destinations (such as the three courtyards) appear as we zoom in.
type Box = { x: number; y: number; w: number; h: number }
const controls = shallowRef<Box[]>([])
const labels = computed(() => {
  const boxes = [...controls.value]
  const room = height.value - 350 * scale.value
  const extend = city && room >= 130 && zoom.value === 1
  function priority(p: View) {
    if (p === selected.value) return 0
    if (props.cartoon && p.name.startsWith('教师公寓')) return 1
    if (props.cartoon && mapLandmark(p.name)) return 1.5
    if (/大厅|内院|南岸|南入口|教师|停车|侧门|配楼|主席台/.test(p.name)) return 3
    if (/宿舍|^第\d+学生公寓|^钟楼$|^校车站$|^(马场道|绍兴道|钟楼前喷泉)门$/.test(p.name)) return 1
    return extend && callouts[p.name] ? 1 : 2
  }
  const small = width.value < 740 || height.value < 360
  const badge = props.cartoon ? Math.min(21, Math.max(16, Math.floor(39 * scale.value) - 1)) : 21
  const here = props.plan.position && point(props.plan.position)
  if (here) boxes.push({ x: here[0], y: here[1], w: 19, h: 19 })
  // For tightly spaced dormitories, prefer the nearest free point
  // along the row. The same offsets apply to all the number markers.
  const shifts: XZ[] = []
  if (props.cartoon && scale.value < 0.75) {
    for (let d = 1; d <= badge; d++) {
      if (wide.value) shifts.push([-d, 0], [d, 0])
      else shifts.push([0, -d], [0, d])
    }
  }
  return [...places]
    .sort((a, b) => priority(a) - priority(b))
    .flatMap((p) => {
      const [ax, ay] = point(p.at)
      const active = selected.value === p
      const out = extend ? callouts[p.name] : undefined
      const gate = p.name.endsWith('门') || !!out
      const staff = p.name.startsWith('教师公寓')
      const compact = (staff || p.name.includes('宿舍') || /^第\d+学生公寓/.test(p.name)) && scale.value < 2.6
      const text = compact
        ? p.name.match(/\d+/)![0]
        : active || scale.value > 2.6
          ? p.name
          : (shortNames[p.name] ??
            p.name.replace('号教学楼', '教').replace('学府路南门', '南门').replace('体育场南入口', '南入口'))
      const landmark = mapLandmark(p.name)
      const water = p.name.startsWith('映清湖')
      // The map face uses 0.94em per Han character. Budget one em including
      // tracking, and keep a little extra room for the light outline.
      const size = small ? 14 : 15
      const normal = gate ? (width.value < 330 ? 13 : 14) : landmark ? size + 2 : size
      const px = props.cartoon ? (active ? 17 : normal) : active ? 14 : 13
      const w = compact ? badge : text.length * px + (active ? 26 : gate ? 16 : props.cartoon ? 6 : 4)
      const h = compact ? badge : active ? 30 : props.cartoon ? 22 : 21
      const offsets: XZ[] = [
        [0, 0],
        ...(compact ? shifts : []),
        [0, -4],
        [0, 4],
        [-5, 0],
        [5, 0],
      ]
      if (!compact) offsets.push([0, -10], [0, 10], [-10, 0], [10, 0], [-14, 0], [14, 0])
      if (p.name === '博语广场' || p.name === '看台商铺') offsets.push([0, -18], [0, 18], [-16, 0], [16, 0])
      // At phone scale these two anchors are closer than one row of
      // text. Keep both, with a leader back to the shifted destination.
      const parcelLabel = p.name === '快递站' || p.name === '老北门'
      if (parcelLabel) offsets.push([0, -24], [0, 24], [-29, -24], [-29, 24], [-51, 0])
      if (active || (zoom.value > 1.4 && priority(p) === 3))
        offsets.push([0, -24], [0, 24], [0, -31], [0, 31])
      for (const [dx, dy] of offsets) {
        let x = out ? width.value * out[0] : ax + dx,
          y = out ? cy.value + out[1] * (175 * scale.value + Math.min(65, room * 0.25)) : ay + dy
        if (props.cartoon && out) {
          // On short phones the callouts share corners with the map controls.
          y = Math.max(60, Math.min(height.value - 61, y))
          if (y < 137) x = Math.min(x, width.value - 54 - w / 2)
        }
        if (active && ax >= 0 && ax <= width.value && ay >= 0 && ay <= height.value) {
          x = Math.max(w / 2 + 2, Math.min(width.value - w / 2 - 2, x))
          y = Math.max(h / 2 + 2, Math.min(height.value - h / 2 - 3, y))
        }
        if (x < 0 || y < 0 || x > width.value || y > height.value) continue
        if (props.cartoon && (x < w / 2 || x > width.value - w / 2 || y < h / 2 + 1 || y > height.value - h / 2 - 1))
          continue
        if (boxes.some((b) => Math.abs(b.x - x) < (b.w + w) / 2 + 1 && Math.abs(b.y - y) < (b.h + h) / 2 + 1))
          continue
        boxes.push({ x, y, w, h })
        const leader = out
          ? { ax, ay, d: `M${ax} ${ay} L${x} ${y - out[1] * 18} V${y}` }
          : parcelLabel && Math.hypot(dx, dy) > 16
            ? { ax, ay, d: `M${ax} ${ay} L${x} ${y}` }
            : undefined
        const style = {
          left: x + 'px',
          top: y + 'px',
          '--name-size': px + 'px',
          '--badge': badge + 'px',
        }
        return [{ p, text, gate, compact, staff, active, landmark, water, leader, style }]
      }
      return []
    })
})
const transform = computed(
  () =>
    `translate(${cx.value} ${cy.value}) rotate(${heading.value}) scale(${scale.value}) translate(-10 240)`,
)
// Reserve the measured bounds of the compass, scale and other controls.
// Read them after Vue has applied the new scale, never during a pan.
if (props.cartoon) {
  watch([width, height, scaleWidth], () => {
    const items = dialog.value?.querySelectorAll<HTMLElement>('.north, .zoom, .scale, .legend, .credit')
    if (!items) return
    controls.value = [...items].filter((el) => el.offsetWidth).map((el) => ({
      x: el.offsetLeft + el.offsetWidth / 2,
      y: el.offsetTop + el.offsetHeight / 2,
      w: el.offsetWidth + 4,
      h: el.offsetHeight + 4,
    }))
  }, { flush: 'post' })
}
const observer = new ResizeObserver(([entry]) => {
  width.value = entry.contentRect.width
  height.value = entry.contentRect.height
  fit()
})
onMounted(() => {
  dialog.value!.showModal()
  observer.observe(area.value!)
})
onBeforeUnmount(() => {
  observer.disconnect()
  dialog.value?.close()
})
const mapActions = [
  ['see', '俯瞰', 'M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
  ['stand', props.plan.companion ? '直达' : '落地', 'M12 3v12m-5-5 5 5 5-5M3 16v4h18v-4'],
  ['drive', '驾驶', 'M3 10l3-6h12l3 6M3 10h18v8H3zM7 14h1m8 0h1M5 18v2m14-2v2'],
  ['navigate', '带路', 'M3 10 21 3l-7 18-3-8z'],
] as const
const actions = props.plan.companion
  ? mapActions.filter(([action]) => action === 'stand' || action === 'navigate')
  : mapActions
</script>

<template>
  <dialog
    ref="dialog"
    role="dialog"
    :aria-label="campusName + '平面地图'"
    @cancel.prevent="emit('close')"
    @click.self="emit('close')"
  >
    <div class="sheet">
      <header>
        <svg v-if="!cartoon" class="fold" viewBox="0 0 24 24">
          <path fill="#d5e9bf" d="M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2Z" />
          <path d="M9 3v15m6-12v15" />
        </svg>
        <h2 tabindex="-1" autofocus>
          <span>{{ campusName }}</span
          >平面地图
        </h2>
        <div class="search">
          <CampusGlyph name="search" />
          <input
            ref="search"
            v-model="query"
            type="search"
            :placeholder="searchHint"
            aria-label="搜索地点"
            @focus="focused = true"
            @blur="focused = false"
            @keydown="searchKeys"
          />
          <div v-if="searching" class="matches" @mousedown.prevent>
            <p v-if="!results.length" role="status">没找到，试试楼号或简称</p>
            <button
              v-for="(p, i) in results"
              :key="p.name"
              :class="{ highlight: i === suggestion }"
              @click="pick(p, true)"
            >
              {{ p.name }}
            </button>
          </div>
        </div>
        <button class="close" aria-label="关闭地图" @click="emit('close')">
          <CampusGlyph name="close" />
        </button>
      </header>
      <div class="frame" :class="{ portrait: !wide, city }">
        <div
          ref="area"
          class="area"
          @pointerdown="startPan"
          @pointermove="panMap"
          @lostpointercapture="pointers.delete($event.pointerId)"
          @wheel.prevent="wheel"
          @click="tap"
        >
          <svg
            class="plan"
            aria-hidden="true"
            width="100%"
            height="100%"
            :style="cartoon && scale > 0 ? { '--road-limit': 17 / scale + 'px' } : undefined"
          >
            <g :transform="transform">
              <CityPlan
                v-if="campus"
                :campus="campus"
                :blocks="plan.blocks"
                :trees="plan.trees"
                :scale="scale"
              />
              <PlanBase v-else :blocks="plan.blocks" :trees="plan.trees" />
              <g
                v-if="scale > 0 && route.length > 1"
                fill="none"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <polyline :points="route.join(' ')" stroke="#fffef2" :stroke-width="6 / scale" />
                <polyline :points="route.join(' ')" stroke="#007e77" :stroke-width="3.5 / scale" />
                <circle
                  :cx="route[0][0]"
                  :cy="route[0][1]"
                  :r="5 / scale"
                  fill="#007e77"
                  stroke="white"
                  :stroke-width="2 / scale"
                />
                <circle
                  :cx="route[route.length - 1][0]"
                  :cy="route[route.length - 1][1]"
                  :r="5 / scale"
                  fill="#e85526"
                  stroke="white"
                  :stroke-width="2 / scale"
                />
              </g>
            </g>
            <template v-for="{ leader, p, active } in labels" :key="p.name">
              <g v-if="leader" :stroke="active ? '#d95225' : '#20685f'" fill="none" stroke-linejoin="round">
                <path :d="leader.d" stroke="#fffbed" stroke-width="4" />
                <path :d="leader.d" stroke-width="1.6" />
                <circle :cx="leader.ax" :cy="leader.ay" r="3" stroke-width="2" fill="#fffbed" />
              </g>
            </template>
          </svg>
          <button
            v-for="{ p, text, compact, staff, gate, active, landmark, water, style } in labels"
            :key="p.name"
            :data-place="places.indexOf(p)"
            :aria-label="p.name"
            :title="p.name"
            :aria-pressed="active"
            class="label"
            :class="{ compact, staff, gate, active, landmark, water }"
            :style="style"
          >
            {{ text }}
          </button>
          <svg
            v-if="plan.position"
            class="here"
            :style="{ ...position(plan.position), rotate: plan.heading + (heading * Math.PI) / 180 + 'rad' }"
            viewBox="0 0 28 28"
            aria-label="当前位置"
          >
            <path d="M14 2 24 25 14 20 4 25Z" fill="#006b7b" stroke="white" />
          </svg>
        </div>
        <div class="north">
          <svg viewBox="0 0 24 24" :style="{ transform: 'rotate(' + heading + 'deg)' }">
            <path fill="#ce482b" stroke="none" d="M12 0 18 14 12 11 6 14Z" />
            <path fill="#225851" stroke="none" d="M12 24 18 14 12 11 6 14Z" /></svg
          >北
        </div>
        <div class="zoom">
          <button aria-label="放大地图" :disabled="zoom >= 6" @click="magnify(1.5)">
            <CampusGlyph name="plus" />
          </button>
          <button aria-label="缩小地图" :disabled="zoom <= 1" @click="magnify(1 / 1.5)">
            <CampusGlyph name="minus" />
          </button>
          <button aria-label="全校地图" title="全校地图" @click="fit">
            <CampusGlyph name="map" />
          </button>
        </div>
        <div v-if="zoom === 1" class="legend" :style="cartoon ? { left: 31 + scaleWidth + 'px' } : undefined">
          <b>1</b> 学生宿舍 <template v-if="!city"><b class="staff">1</b> 教师公寓</template>
        </div>
        <a
          v-if="city"
          class="credit"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          >© OpenStreetMap 贡献者</a
        >
        <div class="scale" :style="{ width: scaleWidth + 'px' }">
          {{ scaleMeters }} m
        </div>
      </div>
      <footer>
        <div class="dest" aria-live="polite">
          <div class="place-name">
            <strong
              ><svg viewBox="0 0 24 24">
                <path fill="#e85e36" stroke="none" d="M12 23S3 14 3 9a9 9 0 0 1 18 0c0 5-9 14-9 14" />
                <circle cx="12" cy="9" r="3" fill="white" stroke="none" /></svg
              >{{ selected.name }}</strong
            >
            <a
              v-if="photograph"
              class="photo"
              :href="photograph"
              :aria-label="'查看' + selected.name + '校方实景'"
              target="_blank"
              rel="noopener noreferrer"
              >实景 ↗</a
            >
          </div>
          <small>
            <span>{{ driving ? '下车后步行' : plan.position ? '从当前位置出发' : '从' + places[1].name + '出发' }}</span>
            <span class="divider"> · </span>
            <span>{{ distance ? '约 ' + distance + ' 米' : '点地图选地点' }}</span>
          </small>
        </div>
        <div v-if="!readOnly" class="actions">
          <button v-for="[action, name, path] in actions" :key="action" @click="emit('go', selected, action)">
            <svg v-if="!cartoon" viewBox="0 0 24 24"><path :d="path" /></svg>{{ name }}
          </button>
        </div>
      </footer>
    </div>
  </dialog>
</template>
<style scoped>
dialog {
  padding: 0;
  border: none;
  background: transparent;
  color: #f3faf8;
  width: min(1160px, 95vw);
  max-width: none;
  max-height: none;
  overflow: visible;
  font: inherit;
  user-select: none;
}
dialog::backdrop {
  background: #061d2482;
}
.sheet {
  display: flex;
  flex-direction: column;
  gap: 13px;
  padding: 16px;
  height: min(92dvh, calc(51vw + 160px));
  border: 2px solid transparent;
  border-radius: 19px;
  background: var(--pine);
  box-shadow: 0 0 0 1px #ffffff29, 0 16px 50px #00100f66;
}
button {
  appearance: none;
  background: none;
  font: inherit;
  color: inherit;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border: none;
  padding: 0;
  white-space: nowrap;
}
h2:focus {
  outline: none;
}
svg:not(.plan) {
  width: 21px;
  height: 21px;
  flex: none;
}
svg:not(.plan, .campus-glyph) {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
header,
footer,
.actions,
.dest strong,
.north {
  display: flex;
  align-items: center;
  gap: 10px;
}
header,
footer {
  padding: 0 4px;
}
header .fold {
  width: 29px;
  height: 29px;
  color: var(--mint);
}
h2 {
  font-size: 21px;
  line-height: 1.3;
  margin: 0;
  letter-spacing: 0.04em;
}
h2 span {
  color: var(--mint);
  margin-right: 9px;
}
.close {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #ffffff19;
}
.search {
  position: relative;
  width: min(34vw, 310px);
  margin-left: auto;
  z-index: 3;
}
.search svg {
  position: absolute;
  left: 12px;
  top: 10px;
  width: 18px;
  height: 18px;
  color: #b3c9c8;
}
input {
  outline-color: var(--mint);
  border-radius: 12px;
  border: 1px solid #ffffff30;
  padding: 0 9px 0 39px;
  background: #0f2527;
  color: inherit;
  height: 40px;
  font: inherit;
  width: 100%;
  font-size: 16px;
}
input::placeholder { color: #abc3bf; }
.matches {
  position: absolute;
  inset: calc(100% + 5px) 0 auto;
  background: #214143;
  border-radius: 12px;
  border: 1px solid #ffffff29;
  box-shadow: 0 6px 16px #0b1b224d;
  max-height: 36dvh;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 4px;
}
.matches button {
  width: 100%;
  border-radius: 8px;
  padding: 9px 11px;
  justify-content: start;
}
.matches p {
  padding: 7px;
  margin: 0;
  font-size: 13px;
}
.highlight,
.matches button:hover,
.close:hover,
.zoom button:enabled:hover {
  background: var(--mint, #e2edd8);
  color: #113b38;
}
.frame {
  position: relative;
  border: 1.5px solid #48716d;
  border-radius: 14px;
  overflow: hidden;
  flex: 1;
  min-height: 0;
  background: #d6e9b4;
  isolation: isolate;
}
.city {
  background: #96ae6f;
}
.area {
  position: absolute;
  inset: 0;
  touch-action: none;
  cursor: grab;
  overflow: clip;
}
.area:active {
  cursor: grabbing;
}
.plan {
  pointer-events: none;
  display: block;
}
.label {
  position: absolute;
  transform: translate(-50%, -50%);
  color: #303947;
  line-height: 1.2;
  font-size: 13px;
  font-weight: 800;
  text-shadow:
    0 1.5px #fffbee,
    0 -1.5px #fffbee,
    1.5px 0 #fffbee,
    -1.5px 0 #fffbee,
    1px 1px #fffbee,
    -1px -1px #fffbee,
    1px -1px #fffbee,
    -1px 1px #fffbee;
  min-height: 21px;
  border-radius: 7px;
}
.compact,
.gate,
.active,
.label:hover {
  color: #fffdf2;
  text-shadow: none;
  background: #1b6962;
  border: 1.5px solid #fffbee;
  box-shadow: 0 1px 3px #4b392955;
}
.gate {
  font-size: 12px;
  padding: 2px 6px;
}
.compact {
  border-radius: 50%;
  background: #fff7de;
  color: #864022;
  width: 21px;
  height: 21px;
  font-size: 12px;
  border: 1px solid #a45537;
}
.active,
.label:hover {
  background: #e5552a;
  color: white;
  z-index: 1;
}
.active.compact {
  border: 2px solid #fffbe8;
  box-shadow: 0 0 0 2px #df5227;
}
.active:not(.compact) {
  font-size: 14px;
  padding: 5px 10px;
  box-shadow:
    0 2px #a4371a,
    0 4px 7px #85442c4d;
  border-radius: 9px;
}
svg.here {
  position: absolute;
  translate: -50% -50%;
  width: 26px;
  height: 26px;
  pointer-events: none;
  filter: drop-shadow(0 2px 2px #29434555);
}
.north,
.zoom {
  position: absolute;
  background: #fffbedf5;
  color: #204d4b;
  border: 1px solid #526f6180;
  border-radius: 11px;
  box-shadow: 0 2px 4px #26443227;
  overflow: hidden;
}
.north {
  left: 12px;
  top: 12px;
  gap: 4px;
  font-weight: bold;
  padding: 5px 8px;
  font-size: 13px;
  pointer-events: none;
}
.zoom {
  bottom: 12px;
  right: 12px;
}
.zoom button {
  height: 37px;
  width: 37px;
}
.zoom button + button {
  border-top: 1px solid #526f6140;
}
button:disabled {
  cursor: default;
  color: #97a49f;
}
.credit {
  position: absolute;
  right: 5px;
  bottom: 4px;
  padding: 1px 4px;
  color: #4e5d57;
  background: #fffbedcd;
  font-size: 10px;
  border-radius: 3px;
}
@media (max-height: 660px) {
  .credit {
    right: 52px;
  }
}
.scale {
  position: absolute;
  bottom: 12px;
  left: 15px;
  font-size: 11px;
  color: #234b3e;
  text-shadow: 0 1px white;
  white-space: nowrap;
  text-align: center;
  font-weight: bold;
  pointer-events: none;
}
.scale:after {
  display: block;
  content: '';
  border: 2px solid currentColor;
  border-top: 0;
  height: 4px;
}
.place-name {
  display: flex;
  gap: 7px;
  align-items: center;
  flex-wrap: wrap;
}
.photo {
  font-size: 13px;
  color: var(--mint);
  font-weight: 650;
  text-underline-offset: 3px;
  white-space: nowrap;
  padding: 3px 1px;
}
.photo:focus-visible {
  outline: 2px solid currentColor;
}
@media (max-width: 640px) {
  .photo {
    font-size: 12px;
  }
  .place-name {
    gap: 4px;
  }
}
.dest strong {
  font-size: 18px;
  gap: 5px;
}
small {
  font-size: 12px;
  display: block;
  margin-top: 2px;
  color: var(--pencil, #c1d4d2);
}
.actions {
  margin-left: auto;
  gap: 8px;
}
.actions button {
  background: #2a494c;
  border-radius: 11px;
  gap: 6px;
  padding: 12px 16px;
  box-shadow: inset 0 0 0 1px #ffffff12;
}
.actions button:hover {
  background: #315758;
}
.actions button:last-child {
  background: var(--mint);
  color: #113832;
  box-shadow: none;
}
.actions button:last-child:hover {
  background: #c6f5e4;
}
@media (max-width: 760px) {
  .sheet {
    padding: 10px;
    gap: 10px;
  }
  h2 {
    font-size: 18px;
  }
  h2 span {
    display: none;
  }
  header,
  footer {
    gap: 6px;
    padding: 0 2px;
  }
  .actions {
    gap: 5px;
  }
  .actions button {
    font-size: 14px;
    padding: 11px;
    gap: 4px;
  }
  .actions svg {
    width: 17px;
    height: 17px;
  }
}
@media (max-width: 640px) and (orientation: portrait) {
  .sheet {
    height: 94dvh;
  }
  footer {
    display: block;
  }
  .dest {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    margin: 1px 0 9px;
  }
  .dest strong {
    font-size: 15px;
    gap: 2px;
    flex-shrink: 0;
  }
  .dest svg {
    width: 17px;
  }
  small {
    font-size: 11px;
    text-align: right;
  }
  .actions button {
    flex: 1;
    padding: 12px 0;
  }
  .search {
    width: auto;
    min-width: 0;
    flex: 1;
    margin-left: 5px;
  }
  .close {
    width: 39px;
    height: 39px;
    flex: none;
  }
  .matches {
    left: auto;
    width: max(100%, 205px);
  }
  .north {
    left: 7px;
    top: 7px;
  }
  .zoom {
    right: 6px;
    bottom: 6px;
  }
}
@media (max-height: 540px) {
  .sheet {
    height: 96dvh;
    padding: 7px;
    gap: 5px;
  }
  header,
  footer {
    gap: 5px;
  }
  .actions button {
    padding: 8px 11px;
  }
  input,
  .close {
    height: 34px;
  }
  .search svg {
    top: 7px;
  }
  small {
    font-size: 10px;
  }
  .dest strong {
    font-size: 14px;
  }
  .zoom button {
    height: 31px;
    width: 32px;
  }
}
@media (max-width: 370px), (max-height: 540px) and (max-width: 650px) {
  header .fold,
  .actions svg {
    display: none;
  }
  .actions button {
    padding-inline: 7px;
  }
}
.portrait .zoom {
  top: 8px;
  bottom: auto;
}
.legend {
  position: absolute;
  bottom: 11px;
  left: 85px;
  display: flex;
  align-items: center;
  gap: 5px;
  color: #3a4e3e;
  font-size: 12px;
  font-weight: 700;
  text-shadow: 0 1px #fffde4;
  pointer-events: none;
}
.legend b {
  background: #fff7de;
  color: #864022;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  border: 1px solid #a45537;
}
@media (max-height: 570px) {
  .legend {
    display: none;
  }
}
.legend .staff,
.compact.staff:not(.active):not(:hover) {
  border-radius: 5px;
  background: #e6f3ff;
  border: 1px solid #366284;
  color: #245677;
}
.legend .staff {
  margin-left: 6px;
}
@media (max-width: 350px) {
  .legend {
    font-size: 11px;
    left: 63px;
    gap: 3px;
  }
}
</style>

<style src="./campusMapSkin.css"></style>
