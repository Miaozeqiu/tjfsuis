<script setup lang="ts">
import { useTemplateRef, onMounted, onBeforeUnmount, watch } from 'vue'
import type { Paint } from './kit/wardrobe'
const props = defineProps<{ choices: Paint[]; active: string; pending?: string }>()
defineEmits<{ equip: [id: string] }>()
const strip = useTemplateRef('strip')
function reveal() {
  const box = strip.value
  if (!box || box.scrollWidth <= box.clientWidth) return
  const current = box.querySelector<HTMLElement>('button[aria-pressed=true]')
  if (current) box.scrollLeft = current.offsetLeft + (current.offsetWidth - box.clientWidth) / 2
}
watch(() => props.active, reveal, { flush: 'post' })
const resize = new ResizeObserver(reveal)
onMounted(() => resize.observe(strip.value!))
onBeforeUnmount(() => resize.disconnect())
</script>
<template>
  <div ref="strip" class="finishes" role="group" aria-label="武器皮肤">
    <button
      v-for="entry in choices"
      :key="entry.id"
      :aria-pressed="entry.id === active"
      :aria-busy="pending === entry.id"
      @click="$emit('equip', entry.id)"
    >
      <img v-if="entry.image" :src="entry.image" alt="" draggable="false" />
      <span>{{ entry.name }}</span>
    </button>
  </div>
</template>
<style scoped>
.finishes {
  display: grid;
  position: relative;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
button {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 5px 6px 6px;
  gap: 1px;
  border-radius: 6px;
  border: 1px solid transparent;
  font: 500 13px/1.3 var(--font-sans);
  color: #c9dce2;
  cursor: pointer;
  background: linear-gradient(155deg, #39525c, #203640 74%);
  touch-action: manipulation;
  white-space: nowrap;
}
button:hover,
button:focus-visible {
  border-color: #7bb5c2;
}
button[aria-pressed='true'] {
  color: #a4ffe6;
  background: linear-gradient(155deg, #31645f, #173e3f);
  border-color: #8af4d6;
  font-weight: 700;
}
button[aria-pressed='true']::after {
  position: absolute;
  right: 6px;
  bottom: 8px;
  width: 11px;
  height: 8px;
  background: currentColor;
  clip-path: polygon(0 48%, 17% 28%, 39% 54%, 85% 0, 100% 22%, 39% 100%);
  content: '';
}
button[aria-busy='true'] {
  color: white;
  cursor: progress;
  border-style: dashed;
  border-color: #fff8;
}
img {
  display: block;
  width: 100%;
  height: clamp(39px, 5.9dvh, 58px);
  object-fit: contain;
  filter: drop-shadow(0 3px 2px #020b1280);
}
@media (max-width: 740px), (max-height: 650px) {
  .finishes {
    display: flex;
    overflow-x: auto;
    scrollbar-color: #71a9a9 transparent;
    scrollbar-width: thin;
    scroll-snap-type: x proximity;
    overscroll-behavior-x: contain;
    margin: 0 -2px;
    padding: 2px;
  }
  button {
    flex: 0 0 39%;
    min-width: 96px;
    scroll-snap-align: center;
    font-size: 12px;
    padding: 3px 4px 5px;
  }
  button[aria-pressed='true']::after {
    right: 4px;
    width: 9px;
    height: 7px;
  }
  img {
    height: 36px;
  }
}
@media (max-width: 600px) and (orientation: portrait) {
  button {
    flex-basis: 30%;
  }
}
</style>
