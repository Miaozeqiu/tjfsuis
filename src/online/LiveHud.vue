<script setup lang="ts">
import { computed } from 'vue'
import KillFeed from './KillFeed.vue'
import DeathNote from './DeathNote.vue'
import type { RoomState } from './session'
const props = defineProps<{ real: boolean; hud: RoomState }>()
const emit = defineEmits<{ menu: [] }>()
const pad = (v: number) => String(v).padStart(2, '0')
const timer = computed(() => pad(Math.floor(props.hud.left / 60)) + ':' + pad(props.hud.left % 60))
const winner = computed(() => {
  const first = props.hud.standings[0]
  if (!first?.kills) return '本局平局'
  const top = props.hud.standings.filter(p => p.kills === first.kills)
  if (top.length > 1) return '并列第一 · ' + first.kills + ' 淘汰'
  return (
    (first.id === props.hud.id ? '你' : (first.bot ? 'BOT ' : '玩家 ') + pad(first.id)) +
    ' 获胜 · ' +
    first.kills +
    ' 淘汰'
  )
})
</script>

<template>
  <div class="live" :class="{ party: !real }">
    <button class="room-bar" aria-label="联机房间" aria-haspopup="dialog" @click="emit('menu')">
      <span class="population">{{ hud.count }} / {{ real ? 24 : 12 }}</span>
      <template v-if="real">
        <strong class="timer" :class="{ ending: hud.phase === 1 && hud.left < 31 }">
          {{ hud.phase === 0 ? '等待加入' : timer }}
        </strong>
        <span class="seat">#{{ pad(hud.id) }}</span>
      </template>
      <template v-else><b>联机中</b><span>你是 {{ pad(hud.id) }} 号</span></template>
    </button>
    <KillFeed v-if="real" :feed="hud.feed" :self="hud.id" />
    <div v-if="real && hud.flash" class="flash" :style="{ opacity: Math.min(.94, hud.flash * 1.3) }"></div>
    <div v-if="hud.damaged" v-show="!real || hud.hp" :key="'hurt' + hud.damaged" class="hurt"></div>
    <div v-if="hud.hit && real" :key="'hit' + hud.hit" class="hit" aria-hidden="true"></div>
    <div v-if="hud.status === 'retrying'" role="status" class="message">正在重新连接…</div>
    <div v-else-if="real && hud.phase === 2" class="message summary" role="status">
      <b>{{ winner }}</b>
      <span>本局 {{ hud.kills }} 淘汰 · {{ hud.deaths }} 阵亡</span>
      <small>{{ hud.left }} 秒后进入下一局</small>
    </div>
    <DeathNote v-else-if="real && !hud.hp" :key="hud.deaths" :hud="hud" />
    <div v-else-if="hud.held || hud.stunned" class="note">
      {{ hud.held ? '被玩家 ' + pad(hud.by) + ' 抓住了' : '被击退' }}
    </div>
    <div v-else-if="hud.count === 1 && (!real || !hud.phase)" class="note invite">在菜单里复制链接，邀请好友加入</div>
  </div>
</template>

<style scoped>
.flash {
  position: absolute;
  inset: 0;
  background: #e9edee;
  transition: opacity 0.1s;
  z-index: -1;
}
@media (prefers-reduced-motion: reduce) {
  .flash {
    background: #73787e;
  }
}
.live {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  font: 600 14px/1.4 var(--font-sans, system-ui);
  font-variant-numeric: tabular-nums;
  color: white;
  --bar: #0b1924e8;
  --accent: #badcff;
}
.live.party { --bar: #462332ed; --accent: #ffe58d; font: 400 17px/1.3 var(--campus-display); }
.room-bar, .note, .message {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  gap: 12px;
  background: var(--bar);
  color: white;
  border-radius: 6px;
  box-shadow: inset 0 0 0 1px #fff2, 0 3px 10px #0002;
}
.room-bar {
  top: var(--top);
  pointer-events: auto;
  cursor: pointer;
  min-height: 44px;
  padding: 5px 16px;
  border: 0;
  font: inherit;
}
.room-bar b, .population, .message b { color: var(--accent); }
.party .room-bar, .party .note { border-radius: 18px; }
.live:not(.party) .room-bar {
  gap: 0;
  border-radius: 2px;
  padding: 0;
  font: 700 14px/1 var(--font-sans);
  background: #0c1726ba;
}
.live:not(.party) .population, .seat { width: 4.35em; text-align: center; }
.seat { color: #ffce76; }
.timer {
  display: grid;
  place-items: center;
  align-self: stretch;
  min-width: 4em;
  padding: 0 .5em;
  background: #09101ae0;
  box-shadow: 0 1px 0 #ffffff70;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: .025em;
}
.ending { color: #ff9785; }
.note { top: calc(var(--top) + 48px); min-height: 28px; padding: 2px 12px; }
.note.invite { top: calc(var(--top) + 52px); font-size: 13px; }
.party .note.invite { top: calc(var(--top) + 52px); font-family: var(--campus-text); }
.message { top: 37%; flex-direction: column; padding: 15px 26px; gap: 4px; }
.message b { font-size: 21px; }
.summary small { font-size: 13px; margin-top: 7px; }
.hurt { position: absolute; inset: 0; box-shadow: inset 0 0 11vmin #e63b24ab; animation: fade .48s both; }
.hit {
  position: absolute;
  top: 50%; left: 50%; width: 30px; height: 30px;
  transform: translate(-50%, -50%) rotate(45deg);
  background: linear-gradient(white 0 0) center/100% 2px, linear-gradient(white 0 0) center/2px 100%;
  background-repeat: no-repeat;
  mask-image: radial-gradient(transparent 7px, black 8px);
  animation: fade .31s both;
}
@keyframes fade { 0%, 48% { opacity: 1; } 100% { opacity: 0; } }
@media (max-width: 680px), (max-height: 490px) {
  .live:not(.party) .room-bar { font-size: 12px; min-height: 36px; }
  .live.party .room-bar { font-size: 12px; padding: 4px 9px; gap: 8px; min-height: 36px; }
  .timer { font-size: 15px; }
  .note { top: calc(var(--top) + 39px); }
  .live .note.invite { top: calc(var(--top) + 44px); font-size: 11px; }
  .party .note.invite { top: calc(var(--top) + 44px); }
}
@media (max-width: 510px) {
  .live:not(.party) .invite { display: none; }
}
/* The portrait touch map occupies 108 px at the upper left. Centre
   the button in the space between it and the 45 px pause button. */
@media (pointer: coarse) and (max-width: 479px) and (min-height: 531px) {
  .live.party .room-bar { left: calc(50% + 31px); }
  .live.party .note {
    left: calc(50% + 54px);
    max-width: calc(100% - 144px);
    width: max-content;
    white-space: normal;
    text-align: center;
    font-size: 13px;
  }
}
@media (pointer: coarse) and (max-width: 345px) and (min-height: 531px) {
  .live.party .room-bar b { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .hurt { box-shadow: inset 0 0 2vmin #e63b2480; }
}
</style>
