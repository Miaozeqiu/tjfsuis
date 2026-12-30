<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import farm from './scenes/farm.svg'
import friends from './scenes/friends.webp'
// The same P36 campus photo credited in game/real/credits.txt, and a still
// from our Machangdao clock tower. Keep the full 3D assets lazy.
import binhai from './scenes/binhai.jpg'
const machangdao = new URL('./scenes/machangdao.webp', import.meta.url).href

type Scene = 'pixel' | 'cartoon' | 'real'
const props = defineProps<{
  current: Scene
  mapKey: string
  links: Partial<Record<Scene, RouteLocationRaw>>
}>()
const emit = defineEmits<{ switch: [] }>()
function choice(key: Scene, name: string, mode: string, image: string) {
  const to = props.links[key]
  const item = { key, name, image, title: name + ' · ' + mode }
  if (key === props.current) return { ...item, tag: 'span', attrs: { 'aria-current': 'page' } }
  if (to) return {
    ...item, tag: RouterLink,
    attrs: { to, 'aria-label': key === 'pixel' ? name + '（返回 2D 地图）' : undefined },
  }
  return { ...item, tag: 'button', attrs: { type: 'button', onClick: () => emit('switch') } }
}
const scenes = computed(() => [
  choice('pixel', '星露谷物语', '像素 2D', farm),
  choice('cartoon', '猛兽派对', '动漫 3D', friends),
  choice('real', '天外实景', '实景 3D', props.mapKey === 'machangdao' ? machangdao : binhai),
])
</script>

<template>
  <nav class="scene-links" :class="current" aria-label="切换场景">
    <component
      :is="scene.tag" v-for="scene in scenes" :key="scene.key"
      v-bind="scene.attrs" :title="scene.title" class="choice"
      :class="{ 'visit-3d': scene.key === 'cartoon' && current === 'pixel' }"
    >
      <img :src="scene.image" :class="scene.key" alt="" width="128" height="80" draggable="false" />
      <span>{{ scene.name }}</span>
      <svg v-if="scene.key === current" class="check" aria-hidden="true" viewBox="0 0 20 20">
        <path v-if="current === 'pixel'" fill="currentColor" d="M3 9h3v2h2v2h1v-2h2V9h2V7h2V5h2v5h-2v2h-2v2h-2v2H7v-2H5v-2H3z" />
        <path v-else fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="m5 10 3.5 3.5L15 6.5" />
      </svg>
    </component>
  </nav>
</template>

<style scoped>
.scene-links {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(5px, 2vw, 10px);
  container-type: inline-size;
}
.choice {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 0;
  padding: 0;
  border: 2px solid var(--edge);
  border-radius: var(--corners);
  box-shadow: var(--relief, none);
  background: var(--tile);
  color: inherit;
  font: inherit;
  text-decoration: none;
  white-space: nowrap;
}
a, button { cursor: pointer; }
img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 8 / 5;
  object-fit: cover;
  border-radius: calc(var(--corners) - 2px) calc(var(--corners) - 2px) 0 0;
}
img.pixel { image-rendering: pixelated; }
.choice > span {
  line-height: 1.3;
  padding: 6px 0 7px;
}
.choice[aria-current] {
  background: var(--selected);
  border-color: var(--selected-edge);
  color: var(--selected-ink);
}
.check {
  position: absolute;
  top: 4px;
  left: 4px;
  width: 21px;
  height: 21px;
  color: white;
  background: var(--badge);
  border-radius: 50%;
  box-shadow: 0 0 0 1.5px white, 0 2px 4px #32211080;
}
.scene-links.pixel {
  --tile: #ffedab;
  --edge: #a45d2c;
  --relief: 0 2px #be762f;
  --corners: 4px;
  --selected: #77351a;
  --selected-edge: #622910;
  --selected-ink: #fff4bc;
  --badge: #509121;
  color: #54270e;
  font: 16px/1.3 var(--pixel);
}
.pixel .check {
  border-radius: 2px;
  box-shadow: 0 0 0 2px #47301b, inset 0 2px #94d73a, inset 0 -2px #376220;
}
.scene-links.cartoon {
  --tile: var(--ivory);
  --edge: #fff0c0;
  --relief: var(--key);
  --corners: 13px;
  --selected: var(--blue);
  --selected-edge: var(--blue);
  --selected-ink: white;
  --badge: var(--blue);
  color: var(--ink);
  font: 400 17px/1.3 var(--campus-display);
}
.scene-links.real {
  --tile: #294748;
  --edge: #456261;
  --corners: 10px;
  --selected: var(--mint);
  --selected-edge: var(--mint);
  --selected-ink: #103a34;
  --badge: #0f5d4f;
  color: #eff7f4;
  font: 600 14px/1.3 var(--font-sans);
}
@container (max-width: 330px) {
  .choice { font-size: 14px; }
  .choice > span { padding-block: 5px; }
  .check { width: 17px; height: 17px; }
}
@container (max-width: 275px) {
  .choice { font-size: 13px; }
}
@container (max-width: 238px) {
  .choice { font-size: 12px; }
}
@media (max-height: 550px) and (min-width: 440px) {
  :is(.cartoon, .real) .choice {
    flex-direction: row;
    gap: 5px;
    min-height: 45px;
    font-size: 14px;
  }
  :is(.cartoon, .real) img { width: min(10vw, 55px); height: 35px; border-radius: 6px; }
  :is(.cartoon, .real) .check { width: 15px; height: 15px; top: -4px; left: -3px; }
}
@media (hover: hover) and (pointer: fine) {
  .pixel a:hover { background: #fff8db; border-color: var(--selected-edge); }
  .real :is(a, button):hover { border-color: var(--mint); }
}
@media (prefers-reduced-motion: no-preference) {
  .pixel a { transition: background-color .14s, transform .12s ease-out; }
  .pixel a:active { transform: scale(.97); }
}
</style>
