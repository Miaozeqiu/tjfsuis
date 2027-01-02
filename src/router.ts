import { createRouter, createWebHistory } from 'vue-router'
import { campusFor } from './campus/access'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    // Only the site entrance chooses a default. /game remains the direct
    // pixel route, including the fallback when a device cannot start WebGL.
    {
      path: '/',
      redirect: ({ query, hash }) => ({
        path: '/game/3d',
        query: { map: 'binhai', mode: 'walk', ...query },
        hash,
      }),
    },
    { path: '/game/foliage', component: () => import('./pages/Vegetation.vue') },
    { path: '/game/3d', meta: { campus: true }, component: () => import('./pages/Binhai3D.vue') },
    { path: '/game', meta: { campus: true }, component: () => import('./pages/PixelWalkPage.vue') },
  ],
})

// Resolve old bookmarks before importing either renderer. Positions and
// camera presets are local to a map, but scene, mode and quality can travel.
router.beforeEach((to) => {
  if (!to.meta.campus || to.query.map === undefined) return
  const map = campusFor(to.query.map)
  if (to.query.map !== map) {
    return {
      path: to.path,
      query: { ...to.query, map, at: undefined, view: undefined },
      hash: to.hash,
      replace: true,
    }
  }
})

export default router
