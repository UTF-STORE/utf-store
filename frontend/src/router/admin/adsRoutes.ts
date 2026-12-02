import type { RouteRecordRaw } from 'vue-router'
import PrivateAds from '@/views/PrivateView/Ads/index.vue'

export default [
  {
    path: 'ads',
    name: 'admin.ads',
    component: PrivateAds,
    meta: { role: 'admin' },
  },
  {
    path: 'ads/create',
    name: 'admin.ads.create',
    component: () => import('@/views/PrivateView/CreateAdView.vue'),
  },
  {
    path: 'ads/:id',
    name: 'admin.ads.detail',
    component: () => import('@/views/PrivateView/ListingDetail/index.vue'),
  },
  {
    path: 'ads/:id/edit',
    name: 'admin.ads.edit',
    component: () => import('@/views/PrivateView/CreateAdView.vue'),
  },
] as Array<RouteRecordRaw>
