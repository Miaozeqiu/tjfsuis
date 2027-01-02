<script setup lang="ts">
import { computed, ref } from 'vue'
import { roomPattern } from './protocol'
import type { RoomState } from './session'

const props = defineProps<{ hud: RoomState; real: boolean; invite: string; busy: boolean; online: boolean }>()
const emit = defineEmits<{ join: [room: string, bots?: number]; leave: []; cancel: [] }>()
const code = ref(props.invite)
const bots = ref(0)
const valid = computed(() => roomPattern.test(code.value.trim().toUpperCase()))
const hint = ref('')
const capacity = computed(() => props.real ? 24 : 12)
async function copy() {
  const url = new URL('/game/3d', location.origin)
  url.searchParams.set('map', 'binhai')
  if (props.real) url.searchParams.set('scene', 'real')
  url.searchParams.set('mode', props.real ? 'cs2' : 'walk')
  url.searchParams.set('room', props.hud.room)
  try {
    await navigator.clipboard.writeText(url.href)
    hint.value = '邀请链接已复制'
  } catch {
    hint.value = '请长按房间码复制，发给好友'
  }
}
</script>

<template>
  <section class="room-panel" :class="{ real, joined: online }">
    <template v-if="online">
      <div class="invite-row">
        <div><small>房间码</small><strong class="code">{{ hud.room }}</strong></div>
        <button class="invite-copy" @click="copy">复制邀请链接</button>
      </div>
      <p class="info" role="status">{{ hint || (hud.status === 'retrying' ? '正在重新连接…' : '打开菜单时，联机游戏仍会继续。') }}</p>
      <div class="subhead"><b>{{ hud.bots ? (hud.count - hud.bots) + ' 位玩家 · ' + hud.bots + ' 个机器人' : '在线 ' + hud.count + ' / ' + capacity }}</b><span>你是 {{ String(hud.id).padStart(2, '0') }} 号</span></div>
      <ol v-if="real" class="scores" aria-label="本局战绩">
        <li v-for="s in hud.standings" :key="s.id" :class="{ self: s.id === hud.id }">
          <span>{{ s.bot ? 'BOT' : '玩家' }} {{ String(s.id).padStart(2, '0') }} {{ s.id === hud.id ? '· 你' : '' }}</span>
          <span>{{ s.kills }} 淘汰　{{ s.deaths }} 阵亡</span>
        </li>
      </ol>
      <button class="leave" @click="emit('leave')">退出房间，返回单人</button>
    </template>
    <template v-else>
      <div class="subhead"><b>{{ real ? 'CS2 自由对战' : '猛兽派对' }}</b><span>最多 {{ capacity }} 人</span></div>
      <p class="rules">{{ real ? '快速加入时，机器人会补足 6 人，玩家加入后自动让位。每局 10 分钟，阵亡后随机复活。' : '和伙伴一起逛校园，靠近后可以挥拳、踢腿，也可以抓住对方再抛出去。' }}</p>
      <template v-if="busy">
        <p class="busy" role="status">{{ real && hud.status !== 'joining' ? '正在准备装备…' : '正在加入房间…' }}</p>
        <button class="leave" @click="emit('cancel')">取消加入</button>
      </template>
      <template v-else>
        <p v-if="hud.error" class="failure" role="alert">{{ hud.error }}</p>
        <div class="options" :class="{ invited: !!invite }">
          <button class="join" @click="emit('join', '')">快速加入</button>
          <button class="create" @click="emit('join', 'new', bots)">创建好友房</button>
          <label v-if="real" class="bot-count">
            <span>好友房机器人</span>
            <select v-model.number="bots" aria-label="好友房机器人数量">
              <option v-for="i in 24" :key="i" :value="i-1">{{ i === 1 ? '不添加' : (i - 1) + ' 个' }}</option>
            </select>
          </label>
          <form @submit.prevent="valid && emit('join', code.trim().toUpperCase())">
            <input v-model.trim="code" maxlength="10" autocomplete="off" autocorrect="off" autocapitalize="characters"
              :spellcheck="false" aria-label="房间码" placeholder="输入 10 位房间码" />
            <button type="submit" :disabled="!valid">加入好友房</button>
          </form>
        </div>
        <p v-if="code && !valid" class="info">请检查房间码，只能包含字母和数字 2 到 7。</p>
      </template>
    </template>
  </section>
</template>

<style scoped>
.room-panel { display: grid; gap: 12px; font: 500 14px/1.6 var(--font-sans, system-ui); min-width: 0; }
.room-panel p { margin: 0; }
.room-panel .rules { text-wrap: pretty; }
.subhead, .invite-row, li { display: flex; justify-content: space-between; gap: 6px; align-items: center; }
.subhead b { font: var(--menu-font); font-size: 19px; }
.subhead span { font-size: 13px; }
.options { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px 10px; }
button, input {
  padding: 0 10px;
  font: var(--menu-font);
  border: 0;
  border-radius: 11px;
  min-width: 0;
  color: var(--menu-key-ink);
  background: var(--menu-key);
  min-height: 46px;
  box-shadow: var(--key);
}
button { cursor: pointer; white-space: nowrap; }
button:disabled { opacity: .52; cursor: default; }
button:not(:disabled):active { transform: translateY(2px); }
button:focus-visible, input:focus-visible { outline: 3px solid currentColor; outline-offset: 2px; }
.options:not(.invited) .join, .invite-copy, .invited button[type=submit] {
  color: var(--menu-primary-ink);
  background: var(--menu-primary);
}
form {
  border-top: 1px solid var(--divider);
  padding-top: 13px;
  grid-column: 1/-1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 9px;
}
.bot-count { grid-column: 1/-1; display:flex; align-items:center; justify-content:space-between; gap:12px; }
.bot-count select { color:inherit; color-scheme:dark; border:1px solid var(--divider); font:inherit; min-height:38px; min-width:105px; border-radius:6px; padding-inline:12px; background:#122432; cursor:pointer; }
.invited form { grid-row: 1; padding: 0 0 13px; border: 0; border-bottom: 1px solid var(--divider); }
input, .code {
  font: 700 17px/1.3 ui-monospace, monospace;
  letter-spacing: .04em;
  text-transform: uppercase;
}
input {
  color: inherit;
  background: var(--menu-fill);
  box-shadow: inset 0 0 0 1px var(--divider);
  user-select: text;
}
input::placeholder { font: 500 14px var(--font-sans); color: inherit; opacity: .73; letter-spacing: 0; }
.code { display: block; user-select: all; cursor: text; font-size: clamp(16px, 4.7vw, 21px); }
.invite-row small, .info { font-size: 13px; }
.info { text-align: center; }
.leave { color: #9a3518; }
.real .leave { color: #ffb2a8; }
.failure { color: #a93612; }
.real .failure { color: #ffb2a8; }
.busy { text-align: center; padding: 12px; }
.scores {
  max-height: min(196px, 25dvh);
  overflow-y: auto;
  margin: 0;
  padding: 4px;
  background: var(--menu-fill);
  font-variant-numeric: tabular-nums;
  border-radius: 9px;
}
.scores li { padding: 5px 9px; }
.scores .self { color: var(--mint); background: #9de6da16; border-radius: 5px; }
@media (max-height: 550px) and (min-width: 530px) {
  .room-panel.joined { grid-column: 1 / -1; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px 15px; }
  .joined .invite-row { grid-area: 1 / 1 / 3 / 2; }
  .joined .info { grid-area: 3 / 1; font-size: 12px; text-align: start; }
  .joined .leave { grid-area: 4 / 1; }
  .joined .subhead { grid-area: 1 / 2; }
  .joined .scores { grid-area: 2 / 2 / 5 / 3; min-height: 72px; max-height: min(26dvh, 120px); }
  .joined:not(.real) .subhead { grid-area: 1 / 2 / 3 / 3; }
  .joined:not(.real) .leave { grid-area: 3 / 2; }
  .joined .invite-copy { font-size: 13px; min-height: 40px; padding: 0 8px; }
  .joined .code { font-size: clamp(14px, 2.8vw, 18px); }
  .joined .subhead b { font-size: 15px; }
}
@media (max-width: 360px), (max-height: 454px) {
  .room-panel { gap: 7px; font-size: 13px; }
  .options { gap: 9px; }
  button, input { font-size: 14px; min-height: 40px; padding-inline: 7px; }
  .invite-copy { font-size: 13px; }
  .subhead b { font-size: 16px; }
  .code { font-size: 15px; }
}
</style>
