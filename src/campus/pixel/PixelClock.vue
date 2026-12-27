<script setup lang="ts">
import { computed } from 'vue'
import PixelIcon from './PixelIcon.vue'

const props = defineProps<{
  season: string
  day: string
  weather: string
  clock: string
  time: number
  count: number
  total: number
}>()
defineEmits<{ season: []; day: []; weather: []; time: []; stamps: [] }>()
const night = computed(() => props.time >= 1900 || props.time < 600)
const dusk = computed(() => props.time === 1800 || props.time === 600)
const foliage = computed(() => {
  if (props.weather === '雪' || props.season === '冬') return ['#3a7479', '#8cc0c3', '#f1f8ef']
  if (props.season === '秋') return ['#904627', '#e8732f', '#ffd057']
  return props.season === '夏' ? ['#21583a', '#46993b', '#a3c948'] : ['#376b42', '#84b62c', '#d5e866']
})
</script>

<template>
  <div class="calendar wood" role="group" aria-label="日期与天气" :class="{ night, dusk, overcast: weather !== '晴' }">
    <div class="clock-face">
      <button class="sky" :title="'切换天气 (R) · ' + weather" :aria-label="'切换天气，当前' + weather" aria-keyshortcuts="R" @click="$emit('weather')">
        <!-- The sky over the campus clock tower changes with the walk. -->
        <svg viewBox="0 0 36 32" width="72" height="64" shape-rendering="crispEdges" aria-hidden="true">
          <path fill="var(--sky)" d="M0 0h36v32H0z"/>
          <path fill="var(--haze)" d="M0 12h36v20H0z"/>
          <path fill="var(--horizon)" d="M0 17h36v10H0z"/>
          <g v-if="weather === '晴' && night">
            <path fill="#fff7c3" d="M6 3h3v1H8v5h1v1h5v1h-1v1h-2v1H6v-1H4v-2H3V6h1V4h2zM16 5h1v1h-1zm11 2h1v1h-1zm3 6h1v1h-1z"/>
            <path fill="#b7e7ff" d="M21 1h1v1h-1zM2 15h1v1H2zm30-12h2v1h-2z"/>
          </g>
          <g v-else-if="weather === '晴'">
            <path fill="#fff4a0" d="M6 4h6v1h1v1h1v5h-1v1h-1v1H6v-1H5v-1H4V6h1V5h1zM8 1h2v2H8zm0 13h2v2H8zM1 8h2v1H1zm14 0h2v1h-2zM3 2h1v1h1v1H3zm10 11h2v2h-1v-1h-1zM3 13h2v1H4v1H3zM14 2h1v2h-2V3h1z"/>
            <path fill="#ffcb25" d="M7 5h4v1h2v5h-2v1H7v-1H5V6h2z"/>
            <path fill="#ffffe8" d="M6 6h3v1H7v2H6zM25 7h1V5h2V4h4v2h2v1h2v2H22V8h3zM0 15h2v-1h3v2H0z"/>
          </g>
          <g v-else>
            <path fill="#697b9e" d="M2 9h2V6h4V4h5V3h4v1h3v3h3v2h2v3H2zM27 6h3V3h4V1h2v7h-9z"/>
            <path fill="#eff7fa" d="M2 8h3V6h3V4h2V3h4V2h3v1h2v2h1v1h3v2h2v2H2zM27 5h2V3h2V1h5v5h-9z"/>
            <path v-if="weather === '雨'" fill="#e4f6ff" d="M6 13h1v3H6zm5 2h1v3h-1zm5-2h1v2h-1zM30 9h1v3h-1zm-3 6h1v2h-1zm7-2h1v3h-1z"/>
            <path v-else fill="white" d="M5 13h1v3H5zm-1 1h3v1H4zm8 2h2v2h-2zm16-6h1v3h-1zm-1 1h3v1h-3zm5 4h2v2h-2zM2 18h1v1H2z"/>
          </g>
          <g :opacity="night ? .76 : 1">
            <path fill="#6b483c" d="M3 24h1v-3h10v-5h2v-2h2v-1h2V8h1v5h2v1h2v2h2v5h8v10H3z"/>
            <path fill="#ec6141" d="M21 8h5v2h-2v1h-3z"/>
            <path fill="#d04c32" d="M16 16h2v-1h2v-1h1v1h2v1h2v1h-9zM5 22h29v2H5z"/>
            <path fill="#ffd29a" d="M5 24h29v7H5zm10-6h11v12H15z"/>
            <path fill="#c27342" d="M5 25h29v1H5zm11-6h9v12h-9z"/>
            <path fill="#ffedc0" d="M15 18h11v1H15zm4 1h3v1h1v3h-1v1h-3v-1h-1v-3h1zM15 25h11v1H15z"/>
            <path fill="#492f34" d="M20 20h1v1h1v1h-2z"/>
            <path :fill="night ? '#ffec66' : '#4b5862'" d="M7 26h2v4H7zm4 0h2v4h-2zm17 0h2v4h-2zm-9 1h3v4h-3z"/>
            <path :fill="foliage[0]" d="M0 21h3v-2h4v2h2v3h2v3h3v2h3v2h8v-2h3v-1h2v-6h2v-2h4v12H0z"/>
            <path :fill="foliage[1]" d="M0 20h2v-1h5v2h2v5H7v2H0zM7 28h2v-2h4v2h2v2H7zm24-5h1v-3h4v8h-5zm-4 6h2v-2h5v3h-7z"/>
            <path :fill="foliage[2]" d="M0 22h2v-2h4v1H4v2H2v2H0zm8 6h1v-1h3v1h-2v1H8zm24-5h1v-2h3v2h-2v2h-2z"/>
          </g>
        </svg>
      </button>
      <div class="almanac">
        <div class="date">
          <button title="切换季节 (Y)" aria-keyshortcuts="Y" @click="$emit('season')">{{ season }}</button>
          <button title="切换日期 (N)" aria-keyshortcuts="N" @click="$emit('day')">{{ day }}</button>
          <button title="切换天气 (R)" aria-keyshortcuts="R" @click="$emit('weather')">{{ weather }}</button>
        </div>
        <button class="time" title="切换时间 (T)" aria-keyshortcuts="T" @click="$emit('time')">{{ clock }}</button>
      </div>
    </div>
    <button v-if="total" class="progress" aria-haspopup="dialog" title="查看打卡地点" @click="$emit('stamps')">
      <PixelIcon name="stamp" />校园印章 <b>{{ count }} / {{ total }}</b>
    </button>
  </div>
</template>

<style scoped>
.calendar {
  --sky: #4fafe4;
  --haze: #90d8fa;
  --horizon: #d2f3f6;
  padding: 5px;
}
.overcast { --sky: #6985a7; --haze: #94b9d5; --horizon: #b5d8e2; }
.dusk { --sky: #d78275; --haze: #ffa660; --horizon: #ffd580; }
.night { --sky: #222449; --haze: #444f8c; --horizon: #806e9e; }
.clock-face, .date, .progress { display: flex; align-items: center; }
.clock-face { gap: 4px; }
.sky, .almanac, .progress {
  background: var(--paper);
  box-shadow: inset 0 2px #dba057, inset 0 -2px #fff1ac, 0 2px #ffcf72;
  border: 2px solid var(--rim);
}
.sky { display: block; }
.sky svg { display: block; width: 72px; height: 64px; }
.almanac { width: 110px; }
.date { border-bottom: 2px solid #c78845; font-size: 17px; }
.date button { min-width: 30px; flex: 1; height: 29px; }
.date button:nth-child(2) { flex: 1.35; }
.date button:first-child { color: #416329; }
.date button:last-child { color: #8e3f21; }
.time {
  display: block;
  width: 100%;
  height: 33px;
  font-size: 26px;
  text-shadow: 0 2px #fff2bf;
  letter-spacing: 1px;
}
.progress {
  margin-top: 4px;
  width: 100%;
  padding: 0 10px 0 6px;
  gap: 7px;
  height: 33px;
  font-size: 16px;
}
.progress b { font-size: 18px; font-weight: 400; margin-left: auto; color: #803623; }
.progress svg { width: 22px; height: 22px; }
@media (max-width: 720px), (max-height: 510px) {
  .calendar { padding: 3px; }
  .clock-face { gap: 2px; }
  .sky svg { width: 54px; height: 48px; }
  .almanac { width: 96px; }
  .date { font-size: 14px; border-bottom: 0; }
  .date button { height: 24px; min-width: 26px; }
  .time { height: 24px; font-size: 20px; }
  .progress { height: 29px; margin-top: 2px; font-size: 14px; gap: 4px; }
  .progress svg { width: 18px; height: 18px; }
  .progress b { font-size: 15px; }
}
</style>
