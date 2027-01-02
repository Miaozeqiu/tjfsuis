import { createApp, h, nextTick, ref } from 'vue'
import KillMedal from '../../src/real3d/KillMedal.vue'

// Exercise the rendered cards with the same component and transitions as the game.
export async function checkMedal(check) {
  const host = document.createElement('div')
  host.style.setProperty('--coin', '44px')
  document.body.append(host)
  const kills = ref(0)
  const app = createApp(() => h(KillMedal, { online: true, kills: kills.value }))
  app.mount(host)
  try {
    for (const [score, cards, gold] of [
      [0, '', ''],
      [1, '1', ''],
      [5, '1,2,3,4,5', '5'],
      [6, '2,3,4,5,6', '5'],
      [10, '6,7,8,9,10', '10'],
      [101, '97,98,99,100,101', '100'],
      [0, '', ''],
    ]) {
      kills.value = score
      await nextTick()
      // TransitionGroup keeps outgoing elements until its leave callback.
      // The callback can run after the next paint even for a zero duration.
      const deadline = performance.now() + 1000
      while (host.querySelector('.deal-leave-active') && performance.now() < deadline) {
        await new Promise(requestAnimationFrame)
      }
      const values = sel => Array.from(host.querySelectorAll(sel), el => el.textContent).join()
      check(values('.face b') === cards, 'card window at ' + score)
      check(values('.milestone b') === gold, 'gold card at ' + score)
      check(host.querySelector('.medal').ariaLabel === '本局击杀 ' + score, 'score label at ' + score)
    }
  } finally {
    app.unmount()
    host.remove()
  }
}
