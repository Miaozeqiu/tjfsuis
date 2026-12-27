import { createRouter, createWebHistory } from 'vue-router'
import PixelWalkPage from './pages/PixelWalkPage.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/game' },
    { path: '/game/foliage', component: () => import('./pages/Vegetation.vue') },
    { path: '/game/3d', component: () => import('./pages/Binhai3D.vue') },
    { path: '/game', component: PixelWalkPage },
  ],
})

export default router
