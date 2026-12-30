// Share the application's Vite-resolved Three instance. An unbundled Three
// import gives materials different constructors and bypasses applySky.
export * from 'three'
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import * as T from 'three'
import { barkDetail, libraryDetail, treeStorage } from '../src/real3d/treeMaps.ts'

// Exercise the same linear channels, UV wrapping and frame filtering as
// the live renderer. In particular, the alpha bytes also carry directions.
export async function treeTextures(library = false) {
  const files = {
    bark: 'bark_platanus',
    barkNormal: 'bark_platanus_nor_gl',
    ...barkDetail,
    ...(library
      ? {
          ...libraryDetail,
          leaves: 'jacaranda_tree_leaves_diff',
          alpha: 'jacaranda_tree_leaves_alpha',
        }
      : {
          branches: 'binhai-branches.webp',
          branchlets: 'branchlets-v1.png',
          frames: 'leaf-frames-v1.png',
          veins: 'leaf-veins-v1.png',
        }),
  }
  const loader = new T.TextureLoader()
  const maps = {}
  await Promise.all(
    Object.entries(files).map(async ([key, name]) => {
      const file = name.includes('.') ? name : name + '.jpg'
      const map = await loader.loadAsync('/game/real/' + file)
      treeStorage(key, map)
      if (['bark', 'jacaranda', 'limbs', 'leaves', 'branches'].includes(key))
        map.colorSpace = T.SRGBColorSpace
      if (file.endsWith('.jpg')) map.wrapS = map.wrapT = T.RepeatWrapping
      if (key === 'frames') {
        map.minFilter = T.LinearFilter
        map.generateMipmaps = false
      } else if (!key.startsWith('leaves') && key !== 'alpha')
        map.anisotropy = key.startsWith('branch') ? 2 : 4
      maps[key] = map
    }),
  )
  return maps
}
