import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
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
const page = await browser.newPage({ viewport: { width: 800, height: 500 } })
const failures = []
page.on('pageerror', (err) => failures.push(err.message))
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) console.warn(m.type(), m.text().slice(0, 180))
  if (m.type() === 'error' || /no target node|cannot bind|not found/i.test(m.text()))
    failures.push(m.text().slice(0, 180))
})
try {
  await page.route('**/arsenal-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><body></body>' }),
  )
  await page.goto(website + '/arsenal-test')
  await page.evaluate(async () => {
    window.kit = await (await import('/scripts/arsenal.fixture.js')).start()
  })
  let count = 0,
    clips = 0
  const ids = process.argv.slice(2).map(Number)
  for (const { id, key } of weapons.filter((w) => !ids.length || ids.includes(w.id))) {
    try {
      const { still, inspect, action, ...info } = await page.evaluate(
        ([id, save]) => window.kit.check(id, save),
        [id, !!shots],
      )
      if (shots)
        for (const [name, data] of Object.entries({ still, inspect, action }))
          await writeFile(shots + '/' + id + '-' + name + '.jpg', Buffer.from(data.split(',')[1], 'base64'))
      console.log(id, JSON.stringify(info))
      if (!info.sounds) throw Error('No sound events')
      count++
      clips += info.clips
    } catch (e) {
      console.error(key, e.message)
      failures.push(key + ': ' + e.message.split('\n')[0])
    }
  }
  await page.evaluate(() => window.kit.dispose())
  console.log(count + ' weapons, ' + clips + ' takes')
  assert.deepEqual(failures, [])
} finally {
  await browser.close()
}
