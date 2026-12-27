const visits = {
  binhai: {
    cartoon: ['主楼', '/game/3d?map=binhai&mode=walk', '和校园伙伴一起穿过喷泉广场，沿映清湖走到教学楼。'],
    pixel: ['主楼', '/game?map=binhai&at=主楼', '从主楼旁的小路走到映清湖，沿途收集校园印章。'],
    real: ['阅新广场', '/game/3d?map=binhai&at=阅新广场&mode=walk&scene=real', '从阅新广场看主楼立面，再走近看看拱窗与门廊。'],
  },
  machangdao: {
    cartoon: ['钟楼', '/game/3d?map=machangdao&at=钟楼&mode=walk', '沿着林荫道走进钟楼前的广场，切到俯瞰视角看看五大道。'],
    pixel: ['钟楼', '/game?map=machangdao&at=钟楼', '绕着钟楼逛一圈，打开导览，收藏沿途喜欢的建筑。'],
    real: ['钟楼', '/game/3d?map=machangdao&at=钟楼&mode=walk&scene=real', '从钟楼台阶出发，沿着柱廊和红砖墙慢慢走。'],
  },
}
const find = id => document.getElementById(id)
const areas = [...document.querySelectorAll('[data-area]')]
const modes = [...document.querySelectorAll('[data-scene]')]
const picture = (area, scene) => 'preview/' + area + (scene === 'cartoon' ? '' : '-' + scene) + '.jpg'
const url = new URL(location.href)
let area = areas.find(b => b.dataset.area === url.searchParams.get('map')) || areas[0]
let mode = modes.find(b => b.dataset.scene === url.searchParams.get('scene')) || modes[0]

function show() {
  const campus = area.dataset.area
  const scene = mode.dataset.scene
  const [name, route, caption] = visits[campus][scene]
  const label = area.textContent + ' · ' + name
  const index = areas.indexOf(area) * modes.length + modes.indexOf(mode) + 1
  for (const b of areas) b.setAttribute('aria-pressed', b === area)
  for (const b of modes) {
    b.setAttribute('aria-pressed', b === mode)
    const image = b.querySelector('img'), src = picture(campus, b.dataset.scene)
    if (image.getAttribute('src') !== src) image.src = src
  }
  find('place').textContent = label
  find('number').textContent = '0' + index + ' / 06'
  find('hero').src = picture(campus, scene)
  find('hero').alt = '进入' + label + ' · ' + mode.textContent
  find('description').textContent = caption
  find('photo-link').href = find('enter').href = 'https://tjfsu.is' + route
}
function choose(button) {
  if (button.dataset.area) area = button
  else mode = button
  show()
  if (/^https?:$/.test(location.protocol)) {
    const next = new URL(location.href)
    next.searchParams.set('map', area.dataset.area)
    next.searchParams.set('scene', mode.dataset.scene)
    history.replaceState(null, '', next)
  }
}
for (const buttons of [areas, modes]) {
  buttons.forEach((button, i) => {
    button.addEventListener('click', () => choose(button))
    button.addEventListener('keydown', e => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!step) return
      e.preventDefault()
      const next = buttons[(i + step + buttons.length) % buttons.length]
      next.focus()
      choose(next)
    })
  })
}
show()
