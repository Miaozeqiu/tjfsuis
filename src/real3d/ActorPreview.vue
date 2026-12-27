<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { agentScene } from './kit/agentScene'
import type { Agent, Wardrobe } from './kit/wardrobe'

const props = defineProps<{ agent: Agent; wardrobe: Wardrobe }>()
const canvas = useTemplateRef('canvas')
const status = ref<'loading' | 'ready' | 'failed'>('loading')
const closer = ref(false)
let scene: ReturnType<typeof agentScene> | undefined
let revision = 0
async function open() {
  const id = ++revision
  status.value = 'loading'
  try {
    scene ??= agentScene(canvas.value!, props.wardrobe)
    if ((await scene.load(props.agent)) && id === revision) status.value = 'ready'
  } catch {
    if (id === revision) status.value = 'failed'
  }
}
let start = 0
function begin(e: PointerEvent) {
  if (!e.isPrimary) return
  canvas.value!.setPointerCapture(e.pointerId)
  start = e.clientX
}
function turn(e: PointerEvent) {
  const el = canvas.value!
  if (!el.hasPointerCapture(e.pointerId)) return
  scene?.rotate(((e.clientX - start) * 5) / el.clientWidth)
  start = e.clientX
}
function zoom() {
  closer.value = !closer.value
  scene?.zoom(closer.value)
}
watch(() => props.agent.id, open)
onMounted(open)
onBeforeUnmount(() => {
  revision++
  scene?.dispose()
})
</script>
<template>
  <section
    class="studio"
    :class="{ closer }"
    :aria-busy="status === 'loading'"
    :aria-label="agent.unit + ' · ' + agent.name"
  >
    <canvas
      ref="canvas"
      tabindex="0"
      :aria-label="agent.name + '，拖动或按左右键旋转'"
      @pointerdown.left.prevent="begin"
      @pointermove="turn"
      @keydown.left.prevent="scene?.rotate(-0.22)"
      @keydown.right.prevent="scene?.rotate(0.22)"
      @dblclick="zoom"
    ></canvas>
    <div v-if="status !== 'ready'" class="notice" role="status">
      <img v-if="agent.image" :src="agent.image" alt="" />
      <span v-if="status === 'loading'">正在载入人物…</span>
      <button v-else @click="open">重新载入人物</button>
    </div>
    <footer v-else>
      <span>拖动旋转</span>
      <button @click="zoom">{{ closer ? '查看全身' : '查看细节' }}</button>
    </footer>
  </section>
</template>
<style scoped>
.studio {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  min-height: 0;
  border-radius: 8px;
  background: radial-gradient(ellipse at 54% 33%, #4c6974 0%, #273f4c 48%, #132a34 81%);
  box-shadow: inset 0 0 0 1px #bde8ec21;
}
.studio::before,
.studio::after {
  position: absolute;
  pointer-events: none;
  content: '';
  z-index: -1;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 26%;
  background: linear-gradient(transparent, #66889252 37%, #294349);
}
.studio::after {
  height: 9%;
  bottom: 3.1%;
  left: 15%;
  width: 70%;
  background: radial-gradient(ellipse, #040f18aa, transparent 66%);
}
.closer::after,
.closer::before {
  display: none;
}
canvas {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
}
canvas:active {
  cursor: grabbing;
}
canvas:focus-visible {
  outline: 2px solid #9ceedd;
  outline-offset: -3px;
}
footer {
  position: absolute;
  left: 12px;
  right: 10px;
  bottom: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
  font-size: 12px;
  font-weight: 500;
  color: #e0eef0;
  text-shadow: 0 1px 3px #122;
}
button {
  border: 1px solid #c2ffff42;
  color: white;
  background: #091e29cf;
  padding: 0 11px;
  min-height: 34px;
  font: inherit;
  font-size: 13px;
  border-radius: 5px;
  pointer-events: auto;
  cursor: pointer;
}
button:hover {
  color: #95ffe0;
}
.notice {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 16px;
}
.notice img {
  height: clamp(68px, 18vh, 160px);
  opacity: 0.75;
  mask-image: linear-gradient(#000 74%, transparent);
}
@media (max-width: 600px), (max-height: 560px) {
  footer {
    top: 7px;
    right: 7px;
    left: 8px;
    bottom: auto;
  }
  footer span {
    align-self: flex-end;
  }
  button {
    min-height: 32px;
    padding: 0 7px;
  }
}
</style>
