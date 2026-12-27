// Produce a portable copy of the same Vue page with no server or asset URLs.
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'

const root = fileURLToPath(new URL('..', import.meta.url))
const output = resolve(process.argv[2] ?? resolve(root, 'dist/foliage.html'))
const input = 'virtual:wind-study'
const result = await build({
  root,
  configFile: false,
  publicDir: false,
  plugins: [
    vue(),
    {
      name: 'wind-study-entry',
      resolveId(id) {
        if (id === input) return '\0' + id
      },
      load(id) {
        if (id === '\0' + input)
          return `
      import {createApp} from 'vue'
      import WindStudy from '/src/pages/Vegetation.vue'
      createApp(WindStudy).mount('#app')
    `
      },
    },
  ],
  build: {
    write: false,
    cssCodeSplit: false,
    rolldownOptions: { input, output: { format: 'iife', codeSplitting: false } },
  },
})
const scripts = result.output.filter((item) => item.type === 'chunk')
const styles = result.output.filter((item) => item.type === 'asset' && item.fileName.endsWith('.css'))
if (scripts.length !== 1 || styles.length !== 1 || scripts[0].imports.length || result.output.length !== 2) {
  throw new Error('Standalone bundle contains external files')
}
const code = scripts[0].code.replace(/<\/script/gi, '<\\/script')
const page = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>草木随风</title>
<style>*{box-sizing:border-box}html,body{margin:0}${styles[0].source}</style>
</head>
<body>
<div id="app"></div>
<script>${code}</script>
</body>
</html>`
await mkdir(dirname(output), { recursive: true })
await writeFile(output, page)
console.log(output)
