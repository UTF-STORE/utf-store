import type { RouteRecordRaw } from 'vue-router'
import ClientPlaceholder from '@/views/PrivateView/ClientPlaceholder/index.vue'
import ClientExplore from '@/views/PrivateView/Explore/index.vue'
import ClientProfile from '@/views/PrivateView/Profile/index.vue'

export default [
  {
    path: 'home',
    name: 'client.home',
    component: ClientExplore,
    meta: { role: 'client' },
  },
  {
    path: 'ads/create',
    name: 'client.ads.create',
    component: () => import('@/views/PrivateView/CreateAdView.vue'),
    meta: { role: 'client' },
  },
  {
    path: 'ads/:id/edit',
    name: 'client.ads.edit',
    component: () => import('@/views/PrivateView/CreateAdView.vue'),
    meta: { role: 'client' },
  },
  {
    path: 'favorites',
    name: 'client.favorites',
    component: ClientPlaceholder,
    meta: { role: 'client' },
  },
  {
    path: 'profile',
    name: 'client.profile',
    component: ClientProfile,
    meta: { role: 'client' },
  },
] as Array<RouteRecordRaw>
