<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<template>
  <RouterView
    :key="$route.path === '/game/3d' ? [$route.query.map, $route.query.scene, $route.query.view].join('/') : undefined"
  />
</template>

<style>
html,
body,
#app {
  margin: 0;
  min-height: 100%;
}
</style>
