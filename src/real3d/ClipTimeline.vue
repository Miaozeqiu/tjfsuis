<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'

const props = defineProps<{ duration: number }>()
const emit = defineEmits<{ sample: [seconds: number]; listen: [playing: boolean] }>()
const seconds = ref(0)
const playing = ref(false)
let frame = 0
function pause() {
  cancelAnimationFrame(frame)
  playing.value = false
  emit('listen', false)
}
function reset() {
  pause()
  seconds.value = 0
}
function sample(s: number) {
  seconds.value = Math.max(0, Math.min(s, props.duration))
  emit('sample', seconds.value)
}
function seekTo(value: number) {
  pause()
  sample(value)
}
function seek(e: Event) {
  seekTo(+(e.currentTarget as HTMLInputElement).value)
}
function play() {
  if (playing.value) {
    pause()
    return
  }
  if (!props.duration) return
  if (seconds.value >= props.duration) seconds.value = 0
  playing.value = true
  emit('sample', seconds.value)
  emit('listen', true)
  const start = performance.now() - seconds.value * 1000
  const tick = (t: number) => {
    sample((t - start) * 0.001)
    emit('listen', true)
    if (seconds.value >= props.duration) pause()
    else frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

onBeforeUnmount(pause)
defineExpose({ reset, seekTo })
</script>
<template>
  <div class="scrub">
    <button @click="play">{{ playing ? '暂停' : '播放' }}</button>
    <input
      type="range"
      min="0"
      :max="duration"
      :value="seconds"
      step=".001"
      aria-label="动作进度"
      :aria-valuetext="seconds.toFixed(2) + ' 秒'"
      @input="seek"
    />
    <span>{{ seconds.toFixed(2) }} / {{ duration.toFixed(2) }} s</span>
  </div>
</template>
<style scoped>
.scrub {
  display: grid;
  align-items: center;
  gap: 8px;
  grid-template-columns: auto minmax(48px, 1fr) auto;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
button {
  font: inherit;
  border: 0;
  min-height: 36px;
  min-width: 48px;
  border-radius: 5px;
  padding: 5px 9px;
  color: #a2f8de;
  background: #233e47;
  cursor: pointer;
}
button:hover,
button:focus-visible {
  background: #34535c;
}
input {
  width: 100%;
  min-width: 0;
  min-height: 32px;
  margin: 0;
  cursor: ew-resize;
  accent-color: #83efd1;
}
</style>
