<script setup lang="ts">
defineProps<{ headshot?: boolean }>()
</script>

<template>
  <svg :viewBox="headshot ? '0 0 32 28' : '0 4 24 24'" fill="currentColor" fill-rule="evenodd" aria-hidden="true">
    <path d="M12 5C5 5 1 9 1 15l1 6 4 1 1 5h2v-3h2v3h2v-3h2v3h2l1-5 4-1 1-6-4-2 2-3-4 1 .3-4Q15 5 12 5ZM4 13l6.6 2.4C10 21 3.2 20 4 13Zm16 0c.8 7-6 8-6.6 2.4ZM12 18l-2 4h4Z" />
    <path v-if="headshot" d="m20 9 1.2-8 2.4 5L30 1l-3.6 6L32 8l-7 2 4 4-7.5-2.4L24 8Z" />
    <path v-else d="M16 6q6 1.7 7 9l-3-1-4-2Z" />
  </svg>
</template>
