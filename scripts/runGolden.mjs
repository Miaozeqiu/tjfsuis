// Run browser fixtures against a private Vite server.
import { readFile } from 'node:fs/promises'
import { runInThisContext } from 'node:vm'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const effects = ['real-smoke', 'real-smoke-memory', 'real-player-light', 'real-practice-smoke']
const firstPerson = process.argv.includes('--first-person')
  ? [
      'real-movement',
      'real-strafe',
      'real-hop',
      'real-view-bob',
      'real-wrist',
      'real-project-rig',
      'real-kit-audio',
      'real-firing-clock',
      ...effects,
      'real-motion-depth',
      'real-motion-bounds',
      'real-handheld',
      'real-weapon-actions',
      'real-inspect',
      'real-file-clips',
      'real-campus-light',
      'real-light-atlas',
      'real-visibility',
      'real-tactical',
      'real-cs2',
      'real-hop-input',
      'real-weapon-input',
      'real-firing',
      'real-wardrobe',
      'real-tactical-touch',
      'real-kit-loading',
      'real-local-props',
    ]
  : []
const defaults = process.argv.includes('--campus')
  ? ['campus-entry', 'pixel-ui', 'binhai-menu', 'binhai-map', 'campus-ui', 'campus-fittings', 'campus-lobby', 'real-water']
  : process.argv.includes('--effects') ? effects
  : firstPerson.length ? firstPerson : ['real-water', 'real-water-optics', 'real-water-input']
const mobile = process.argv.includes('--mobile')
const fixtures = mobile ? ['real-mobile', 'real-mobile-recovery', 'real-mobile-low', 'real-mobile-shaders', 'real-canopy-shadow'] : process.argv.includes('--landscape')
  ? [
      'real-landscape',
      'real-lawn',
      'real-hedges',
      'real-foliage',
      'real-canopy',
      'real-canopy-shadow',
      'real-facade-lod',
      'real-sycamore',
      'real-grove-light',
      'real-reflection-bounds',
      'real-reconstruction',
      'real-motion-layers',
      'real-frame-budget',
      'real-campus-aa',
      'real-motion-targets',
      'real-lower-lens',
      'real-field-layer',
      'real-shadow-programs',
      'real-interiors',
      'real-visibility',
      'real-grove',
      'real-paving',
      'real-ground-finish',
      'real-square',
      'real-entrance',
      'real-matte',
      'real-finish',
      'real-light-atlas',
      'real-daylight',
      'real-3d',
    ]
  : defaults
const vite = await createServer({
  server: { host: '127.0.0.1', port: 0, strictPort: false, open: false, hmr: false, watch: null },
})
let browser
try {
  await vite.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
  })
  const checks = process.argv.includes('--companions')
    ? [
        'binhai-contact',
        'binhai-stride',
        'binhai-locomotion',
        'binhai-paws',
        'binhai-ragdoll',
        'binhai-grip',
        'binhai-grip-contact',
        'binhai-combat',
        'binhai-friends',
      ]
    : fixtures
  for (const name of checks) {
    const fixture = new URL(`./${name}.playwright.js`, import.meta.url)
    const check = runInThisContext(await readFile(fixture, 'utf8'), { filename: fixture.pathname })
    const page = await browser.newPage({
      locale: 'zh-CN',
      serviceWorkers: 'block',
      ...(mobile && {
        isMobile: true,
        hasTouch: true,
        viewport: { width: 874, height: 402 },
        deviceScaleFactor: 3,
      }),
    })
    try {
      // Start each fixture on the right origin without booting an extra campus.
      await page.route('**/__graphics_check', route =>
        route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Graphics test</title>' }),
      )
      await page.goto(new URL('/__graphics_check', vite.resolvedUrls.local[0]).href)
      console.log(name, await check(page))
    } finally {
      await page.close()
    }
  }
} finally {
  await browser?.close()
  await vite.close()
}
