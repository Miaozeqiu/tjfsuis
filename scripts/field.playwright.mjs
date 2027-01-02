import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import weapons from '../src/real3d/arsenal.json' with { type: 'json' }
const website = process.env.ONLINE_SITE || 'http://127.0.0.1:5276'
const shots = process.env.ONLINE_SHOTS
if (shots) await mkdir(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: [
    '--no-proxy-server',
    ...(process.platform === 'darwin'
      ? ['--enable-gpu', '--use-angle=metal']
      : ['--enable-unsafe-swiftshader']),
  ],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const save = (img, key) =>
  shots && writeFile(shots + '/' + key + '.jpg', Buffer.from(img.split(',')[1], 'base64'))
try {
  await page.route('**/field-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><body></body>' }),
  )
  await page.goto(website + '/field-test')
  await page.evaluate(async () => {
    window.field = await (await import('/scripts/field.fixture.js')).fieldTest()
  })
  for (const w of weapons) {
    const { img, ...detail } = await page.evaluate((id) => window.field.check(id, id % 4), w.id)
    await save(img, '' + w.id)
    console.log(w.key, detail.height.toFixed(2), detail.parts)
  }
  for (const id of [0, 1, 4, 9, 28, 29, 47, 57])
    for (const mode of [
      'run',
      'duck',
      'shoot',
      'dead',
      ...(id < 35 ? ['reload'] : []),
      ...([4, 28].includes(id) ? ['bare'] : []),
    ]) {
      const { img } = await page.evaluate(([id, m]) => window.field.check(id, id % 4, m), [id, mode])
      await save(img, id + '-' + mode)
    }
  const fall = (...params) => page.evaluate(args => window.field.victim(...args), params)
  const body = await fall(false, false, 10)
  const head = await fall(true, false, 10)
  assert(head[0][3] > body[0][3] + 3, 'Head and body impacts should have distinct camera impulses')
  assert(Math.abs(head[1][2] - body[1][2]) > .08, 'Head and body impacts should have distinct motion')
  for (const trace of [body, head, await fall(true, true, 33), await fall(false, false, 16, true)]) {
    const resting = trace.at(-2), end = trace.at(-1)
    assert(end[1] < .82, 'Body still upright')
    assert(Math.hypot(...end.slice(0, 3).map((v, i) => v - resting[i])) < .04, 'Body sliding after settling')
  }
  assert.deepEqual(await fall(true, false, 50), head, 'Ragdoll must not depend on rendering FPS')
  assert(await page.evaluate(() => window.field.paired()), 'Peers agree on the same lethal tick')
  if (process.argv.includes('--motion')) {
    const stats = await page.evaluate(() => window.field.motion())
    console.log(stats)
    assert.equal(stats.cases, 256)
    assert(stats.lowVertices / stats.vertices < .001, 'Frequent equipment clipping through the ground')
  }
  const { img, ...result } = await page.evaluate(() => window.field.stress())
  await save(img, 'stress')
  console.log(result)
  assert.equal(result.left, 0)
  assert.equal(errors.length, 0, errors.join('\n'))
} finally {
  await browser.close()
}
