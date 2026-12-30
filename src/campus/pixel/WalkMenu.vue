<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { PlayableMapInfo } from '../../api'
import { assetUrl } from '../../assetUrl'
import SceneSwitch from '../SceneSwitch.vue'
import PixelIcon from './PixelIcon.vue'

defineProps<{
  panel: 'menu' | 'scenes'
  campus: boolean
  places: PlayableMapInfo[]
  current: string
  links: { cartoon: RouteLocationRaw; real: RouteLocationRaw }
  location: string
  bridge: string
}>()
const mini = defineModel<boolean>('mini')
const pinned = defineModel<boolean>('pinned')
const emit = defineEmits<{ close: []; switch: [key: string] }>()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog ref="dialog" class="walk-menu wood" :class="{ pause: panel === 'menu' }" aria-labelledby="walk-title"
    @cancel.prevent="emit('close')" @click.self="emit('close')">
    <div class="menu-paper">
      <header>
        <img :src="assetUrl('/tower.svg')" alt="" width="46" height="46" />
        <div>
          <h2 id="walk-title">{{ panel === 'menu' ? '漫游菜单' : '切换场景' }}</h2>
          <small>{{ places.length === 1 ? places[0].label : '天津外国语大学' }}<span v-if="location"> · {{ location }}</span></small>
        </div>
        <button class="close-key" aria-label="关闭" @click="emit('close')"><PixelIcon name="close" /></button>
      </header>
      <label v-if="panel === 'menu' && places.length > 1" class="map-pick">
        {{ campus ? '所在校区' : '所在地图' }}
        <select aria-label="选择地图" :value="current" @change="emit('switch', ($event.target as HTMLSelectElement).value)">
          <option v-for="m in places" :key="m.mapKey" :value="m.mapKey">
            {{ m.mapKey === 'machangdao' ? '马场道校区' : m.label }}
          </option>
        </select>
      </label>
      <SceneSwitch current="pixel" :map-key="current" :links="links" />
      <template v-if="panel === 'menu'">
        <div v-if="campus" class="options">
          <label><input v-model="mini" type="checkbox" />常显小地图</label>
          <label><input v-model="pinned" type="checkbox" />固定快捷栏</label>
        </div>
        <div class="help">
          <p v-if="campus">点击地面移动，走近地标互动或打卡。</p>
          <p>点右上角可切换日期、天气和时间。</p>
          <div class="keys">
            <span><kbd>WASD</kbd> 移动</span>
            <span><kbd>E</kbd> 互动</span>
            <template v-if="campus">
              <span><kbd>M</kbd> 导览</span>
              <span><kbd>J</kbd> 收藏</span>
              <span><kbd>+ −</kbd> 缩放</span>
            </template>
            <span><kbd>V</kbd> 场景</span>
            <span v-if="bridge"><kbd>B</kbd> {{ bridge }}</span>
            <span v-if="bridge"><kbd>G</kbd> 海鸥</span>
          </div>
        </div>
      </template>
      <button class="resume" autofocus @click="emit('close')"><PixelIcon name="play" />继续漫游</button>
      <small v-if="panel === 'menu'" class="license">仅非商业学习</small>
    </div>
  </dialog>
</template>

<style scoped>
.walk-menu {
  width: min(436px, calc(100vw - 28px));
  max-height: calc(100dvh - 28px);
  padding: 6px;
  overscroll-behavior: contain;
}
.menu-paper {
  background: var(--paper);
  border: 2px solid var(--rim);
  padding: 14px 18px 8px;
  display: grid;
  gap: 13px;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr);
  font-size: 16px;
}
header, .map-pick, .options, label, .resume {
  display: flex;
  align-items: center;
  gap: 10px;
}
header { padding-bottom: 10px; border-bottom: 2px solid #c98a4b; }
img { image-rendering: pixelated; }
h2 { font-size: 24px; font-weight: normal; margin: 0 0 4px; }
small { display: block; font-size: 14px; color: #7d4329; }
.map-pick { justify-content: space-between; }
select {
  padding: 8px 10px;
  max-width: 68%;
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: #fff1c4;
  border: 2px solid var(--rim);
  border-radius: 3px;
}
.options { justify-content: space-around; }
.options label { cursor: pointer; gap: 6px; min-height: 36px; }
input { accent-color: #427341; width: 19px; height: 19px; margin: 0; cursor: pointer; }
.help { padding: 11px 12px; background: #ffedbc; border: 2px solid #d79d56; }
p { font: 14px/1.7 var(--font-sans); margin: 0; }
.keys { display: grid; grid-template-columns: repeat(3, auto); gap: 6px 10px; margin-top: 10px; }
.keys span { white-space: nowrap; font-size: 14px; }
.resume {
  justify-content: center;
  background: #84bd55;
  border: 2px solid #493025;
  border-radius: 4px;
  padding: 0 10px;
  height: 48px;
  color: #1f411b;
  box-shadow: inset 0 3px #c1ec7c, inset 0 -4px #55823c, 0 2px #ae723b;
  font-size: 18px;
  margin-bottom: 5px;
}
.resume svg { width: 20px; height: 20px; }
.license { margin: -8px 0 0; text-align: center; font-size: 12px; }
@media (pointer: coarse), (max-width: 440px), (max-height: 550px) {
  .keys { display: none; }
}
@media (max-width: 440px), (max-height: 620px) {
  .menu-paper { padding: 10px; gap: 9px; font-size: 14px; }
  header { gap: 6px; }
  img { width: 34px; height: 34px; }
  h2 { font-size: 20px; }
  small { font-size: 12px; }
  .options label { min-height: 38px; }
  .help { padding: 6px; }
  p { font-size: 13px; }
}
@media (max-height: 500px) and (min-width: 440px) {
  .pause { width: min(96vw, 710px, 200dvh); }
  .pause .menu-paper { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: center; }
  .menu-paper { gap: 7px 13px; font-size: 14px; padding-block: 6px; }
  header { grid-column: 1 / -1; padding-bottom: 5px; }
  .resume { height: 42px; }
  .license { margin: 0; }
  .options { justify-content: space-between; }
  .help { grid-row: span 2; }
  .options label { min-height: 29px; }
}
@media (max-height: 500px) and (min-width: 440px) and (max-width: 539px) {
  .pause .menu-paper { grid-template-columns: minmax(0, .91fr) minmax(0, 1.09fr); }
  .pause .scene-links { gap: 4px; }
  .menu-paper { gap: 5px 8px; font-size: 13px; padding-inline: 6px; }
  .options { gap: 4px; font-size: 12px; }
  .options label { gap: 3px; }
  select { padding-inline: 4px; }
}
</style>
