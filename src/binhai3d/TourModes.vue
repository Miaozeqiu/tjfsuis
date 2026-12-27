<script setup lang="ts">
import { computed } from 'vue'
import type { State } from './tour'
import CampusGlyph from '../campus/CampusGlyph.vue'

const modes = [
  ['drive', 'car', '驾驶'],
  ['walk', 'walk', '步行'],
  ['cod', 'sight', 'COD'],
  ['cs2', 'sight', 'CS2'],
  ['see', 'eye', '俯瞰'],
  ['overview', 'overview', '全景'],
] as const
export type TourMode = typeof modes[number][0]
const props = defineProps<{ state: State; compact?: boolean; real?: boolean }>()
const kit = (mode: TourMode) => mode === 'cod' || mode === 'cs2'
const available = computed(() => modes.filter(([action]) => props.real || !kit(action)))
const emit = defineEmits<{ select: [mode: TourMode] }>()
const current = computed(() => {
  const s = props.state
  if (s.tactical) return s.cs2 ? 'cs2' : 'cod'
  if (s.driving) return 'drive'
  if (s.overview) return 'overview'
  return s.walking ? 'walk' : 'see'
})
</script>

<template>
  <div :class="compact ? 'mode' : 'switcher'" role="group" aria-label="漫游方式">
    <button
      v-for="[action, icon, label] in available"
      :key="action"
      :aria-label="kit(action) ? label + ' 模式' : label"
      :title="action === 'cod' ? 'COD 模式 · 战术漫游 (T)' : action === 'cs2' ? 'CS2 模式 · 身法练习 (Y)' : label"
      :class="{ active: action === current }"
      :aria-pressed="action === current"
      @click="emit('select', action)"
    >
      <CampusGlyph v-if="compact && !kit(action)" :name="icon" />
      <span :class="{ 'mode-name': kit(action) }">{{ label }}</span>
    </button>
  </div>
</template>

<style scoped>
.mode, .switcher {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 5px;
}
button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: 9px;
  cursor: pointer;
  padding: 0 12px;
  min-height: 38px;
}
.mode svg { display: none; }
.switcher button {
  flex-direction: column;
  padding-inline: 3px;
  gap: 4px;
  min-height: 48px;
  border-radius: 12px;
  background: var(--mode-surface);
  font: var(--mode-font, 600 14px/1.5 var(--font-sans));
}
button.active {
  color: var(--mode-active-ink);
  background: var(--mode-active);
  box-shadow: var(--mode-highlight);
}
@media (max-width: 780px), (max-height: 530px) {
  .mode { gap: 1px; }
  .mode button { padding: 0; width: 40px; min-height: 40px; }
  .mode span:not(.mode-name) { display: none; }
  .mode .mode-name { font: 750 12px/1 Arial, sans-serif; }
  .mode svg { display: block; width: 19px; height: 19px; }
}
@media (max-width: 365px) {
  .mode button { width: 35px; }
  .switcher button { padding: 0 5px; }
}
@media (max-height: 550px) and (min-width: 440px) {
  .switcher button { min-height: 46px; padding: 0 2px; flex-direction: row; gap: 4px; }
}
@media (max-height: 550px) and (max-width: 490px) {
  .switcher button { padding-inline: 0; font-size: 13px; }
}
</style>
