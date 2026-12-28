const visits = {
  cartoon: ['主楼', '/game/3d?map=binhai&mode=walk', '和校园伙伴一起穿过喷泉广场，沿映清湖走到教学楼。'],
  pixel: ['主楼', '/game?map=binhai&at=主楼', '从主楼旁的小路走到映清湖，沿途收集校园印章。'],
  real: ['阅新广场', '/game/3d?map=binhai&at=阅新广场&mode=walk&scene=real', '从阅新广场看主楼立面，再走近看看拱窗与门廊。'],
}
const find = id => document.getElementById(id)
const modes = [...document.querySelectorAll('[data-scene]')]
const url = new URL(location.href)

function choose(mode, updateUrl = true) {
  const scene = mode.dataset.scene
  const [name, route, caption] = visits[scene]
  const label = '滨海校区 · ' + name
  for (const button of modes) button.setAttribute('aria-pressed', button === mode)
  find('place').textContent = label
  find('number').textContent = '0' + (modes.indexOf(mode) + 1) + ' / 03'
  find('hero').src = mode.querySelector('img').src
  find('hero').alt = '进入' + label + ' · ' + mode.textContent
  find('description').textContent = caption
  find('photo-link').href = find('enter').href = 'https://tjfsu.is' + route
  if (updateUrl && /^https?:$/.test(location.protocol)) {
    const next = new URL(location.href)
    next.searchParams.set('map', 'binhai')
    next.searchParams.set('scene', scene)
    history.replaceState(null, '', next)
  }
}

modes.forEach((button, i) => {
  button.addEventListener('click', () => choose(button))
  button.addEventListener('keydown', e => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = modes[(i + step + modes.length) % modes.length]
    next.focus()
    choose(next)
  })
})

choose(modes.find(b => b.dataset.scene === url.searchParams.get('scene')) || modes[0], url.searchParams.has('map'))
