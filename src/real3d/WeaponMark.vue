<script setup lang="ts">
import { arsenalURL } from './arsenal'
import { computed } from 'vue'
const marks = arsenalURL('marks.webp')
const props = defineProps<{ weapon: number; compact?: boolean }>()
const symbol = computed(() => ({
  maskImage: 'url("' + marks + '")',
  maskPosition: ((props.weapon % 8) * 100) / 7 + '% ' + (Math.floor(props.weapon / 8) * 100) / 7 + '%',
}))
const boxes = ['0 3 136 38', '54 5 66 36', '20 9 116 25']
</script>

<template>
  <span v-if="marks" class="weapon-mark" :style="symbol" aria-hidden="true"></span>
  <svg
    v-else
    class="weapon-mark"
    :viewBox="compact ? boxes[weapon] : '0 0 136 44'"
    fill="currentColor"
    fill-rule="evenodd"
    aria-hidden="true"
  >
    <path
      v-if="weapon === 0"
      d="M2 18h9l1-2h3l2-8h2v7l6 2h8v-3l6-4h9l2-1h15l3-2h5v2l23 1 2 2 8 2 25 1 2 2v15h-4l-21-10-10-1-1-2h-5l2 14-7 2-4-11h-8l-2-4h-1q-3 12-11 19l-7-5q7-6 8-14H39l-1-1H3Zm21-1-3-2v2Zm14-2h10v-3h-7Zm40 5v3h6v-3h-2v2l-2-2ZM4 16H2v-1h4v1Z"
    />
    <path
      v-else-if="weapon === 1"
      d="M56 11h3l2-3h3l1 2h40V8h4l2 3 6 1 1 7-4 3h-6l7 15-1 2H98l-4-13-2 2H81l-4-6H62v-2l-6-1Zm24 11 2 4h10l-2-4h-4l1 3-3-1-1-2Zm21-9v5h1v-5Zm4 0v5h1v-5Z"
    />
    <path
      v-else
      d="M22 14q12 2 26 0l18 1 7 3 4-1h10c9 0 23 5 31 5l13-3 2 5-6 4-24 1-27-3-5-3H53l-7 1Q33 24 22 14Zm10 4 16 3 16-2Zm46 2v2h5v-2Zm9 0v3l9 1v-2Zm13 3v2l8 1v-2Zm13 2v2l10-1v-2Z"
    />
  </svg>
</template>

<style scoped>
span.weapon-mark {
  display: inline-block;
  background: currentColor;
  mask-size: 800% 800%;
  mask-repeat: no-repeat;
}
</style>
