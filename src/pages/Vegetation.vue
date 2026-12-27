<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import { studio, type View, type Feature } from '../vegetation/studio'
import Glyph from '../vegetation/Glyph.vue'

const scene = useTemplateRef('scene')
const views = [
  ['hill', '合景'],
  ['tree', '树冠'],
  ['grass', '草浪'],
] as const
const labels: Record<Feature, string> = {
  transfer: '树冠法线',
  tone: '三阶明暗',
  transmission: '逆光透叶',
  flutter: '叶片轻颤',
  variety: '五种草形',
  comb: '草叶倒向',
  shine: '草尖高光',
}
const groups = [
  { title: '树冠', view: 'grass', items: ['transfer', 'tone', 'transmission', 'flutter'] },
  { title: '草地', view: 'tree', items: ['variety', 'comb', 'shine'] },
] as const
const options = reactive<Record<Feature, boolean>>({
  transfer: true,
  tone: true,
  transmission: true,
  flutter: true,
  variety: true,
  comb: true,
  shine: true,
})
const selected = ref<View>('hill')
const originalTitle = document.title
const offline = location.protocol === 'file:'
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
const paused = ref(reduced.matches),
  open = ref(false),
  hidden = ref(false),
  compare = ref(false),
  error = ref(false)
const wind = ref(96),
  angle = ref(-63)
let render: ReturnType<typeof studio> | undefined
watch(wind, (value) => render?.wind(value / 100))
watch(angle, (value) => render?.light(value))
function choose(view: View) {
  selected.value = view
  showBefore(false)
  render?.select(view)
  open.value = false
}
function change(key: Feature) {
  showBefore(false)
  options[key] = !options[key]
  render?.setFeature(key, options[key])
}
function toggle() {
  paused.value = !paused.value
  render?.pause(paused.value)
}
function showBefore(value: boolean) {
  compare.value = value
  render?.compare(value)
}
function showControls() {
  hidden.value = !hidden.value
  open.value = false
}
function reset() {
  render?.reset()
  open.value = false
}
function clearSettings() {
  for (const entry of groups)
    for (const key of entry.items) {
      options[key] = true
      render?.setFeature(key, true)
    }
  wind.value = 96
  angle.value = -63
  showBefore(false)
}
function onMotion() {
  paused.value = reduced.matches
}
function keydown(e: KeyboardEvent) {
  if (e.metaKey || e.altKey || e.ctrlKey || e.repeat || e.isComposing) return
  if (e.code === 'Escape') {
    open.value = hidden.value = false
    showBefore(false)
  }
  if (e.code === 'KeyH') showControls()
  if (
    e.code === 'Space' &&
    !(e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement)
  ) {
    e.preventDefault()
    toggle()
  }
  if (e.code === 'KeyR') reset()
  if (e.code === 'KeyC') showBefore(!compare.value)
  if (['1', '2', '3'].includes(e.key)) choose(views[Number(e.key) - 1][0])
}
onMounted(() => {
  document.title = '草木随风'
  try {
    render = studio(scene.value!)
    const mode = new URLSearchParams(location.search).get('show')
    if (mode === 'tree' || mode === 'grass') choose(mode)
    window.addEventListener('keydown', keydown)
    reduced.addEventListener('change', onMotion)
  } catch (err) {
    console.error(err)
    error.value = true
  }
})
onBeforeUnmount(() => {
  document.title = originalTitle
  window.removeEventListener('keydown', keydown)
  reduced.removeEventListener('change', onMotion)
  render?.dispose()
})
</script>

<template>
  <main class="wind-study" :class="{ dusk: selected === 'tree', leafy: selected === 'grass' }">
    <canvas ref="scene" aria-label="拖动旋转视角，滚轮或双指缩放" @pointerdown="open = false" />
    <div v-if="error" class="wind-error">场景加载失败，请开启硬件加速后刷新。</div>
    <template v-else-if="!hidden">
      <header>
        <h1>草木随风</h1>
        <nav aria-label="视角">
          <button v-for="[id, name] in views" :key="id" :aria-pressed="selected === id" @click="choose(id)">
            {{ name }}
          </button>
        </nav>
        <div class="view-tools">
          <a
            v-if="!offline"
            class="campus-link"
            aria-label="进入校园"
            title="进入校园"
            href="/game/3d?map=binhai&amp;view=meadow"
            target="_blank"
            rel="noopener"
          >
            进入校园
          </a>
          <button
            class="round"
            title="隐藏控件 H"
            aria-keyshortcuts="H"
            aria-label="隐藏控件"
            @click="showControls"
          >
            <Glyph icon="hide" />
          </button>
        </div>
      </header>
      <div v-if="compare" role="status" class="before">
        {{
          selected === 'grass'
            ? '单一草形 · 无倒向和高光'
            : selected === 'tree'
              ? '按面片方向受光'
              : '面片受光 · 单一草形'
        }}
      </div>
      <div class="floor-controls">
        <section v-if="open" class="switches" aria-label="效果调节">
          <div class="sheet-head">效果调节<button @click="clearSettings">恢复默认</button></div>
          <div class="option-cols">
            <template v-for="group in groups" :key="group.title">
              <div v-if="selected !== group.view" class="option-col">
                <button
                  v-for="id in group.items"
                  :key="id"
                  role="switch"
                  :aria-checked="options[id]"
                  @click="change(id)"
                >
                  {{ labels[id] }}<i />
                </button>
              </div>
            </template>
          </div>
        </section>
        <div class="bar" role="group" aria-label="播放和光照">
          <button
            class="transport"
            :title="paused ? '播放' : '暂停'"
            :aria-label="paused ? '播放' : '暂停'"
            @click="toggle"
          >
            <Glyph :icon="paused ? 'play' : 'pause'" />
          </button>
          <label>
            风力
            <input
              v-model.number="wind"
              aria-label="风力"
              type="range"
              min="0"
              max="160"
              :style="{ '--p': wind / 1.6 + '%' }"
            />
          </label>
          <label>
            光向
            <input
              v-model.number="angle"
              aria-label="光向"
              type="range"
              min="-180"
              max="180"
              :style="{ '--p': (angle + 180) / 3.6 + '%' }"
            />
          </label>
          <span class="rule" />
          <button
            class="compare"
            :aria-pressed="compare"
            title="切换对比 C"
            aria-keyshortcuts="C"
            @click="showBefore(!compare)"
          >
            {{ compare ? '返回' : '对比' }}
          </button>
          <button class="round" aria-label="重置视角" title="重置视角 R" aria-keyshortcuts="R" @click="reset">
            <Glyph icon="reset" />
          </button>
          <button
            class="round"
            aria-label="效果调节"
            title="效果调节"
            :aria-expanded="open"
            @click="open = !open"
          >
            <Glyph icon="options" />
          </button>
        </div>
      </div>
    </template>
    <button v-else class="round unhide" title="显示控件 H" aria-label="显示控件" @click="showControls">
      <Glyph icon="show" />
    </button>
  </main>
</template>
<style scoped src="../vegetation/controls.css"></style>
