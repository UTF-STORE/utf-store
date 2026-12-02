import type { RouteRecordRaw } from 'vue-router'

export default [
  {
    path: 'listings',
    name: 'client.listings',
    redirect: { name: 'client.home' },
    meta: { role: 'client' },
  },
  {
    path: 'listings/:id',
    name: 'client.listing.detail',
    component: () => import('@/views/PrivateView/ListingDetail/index.vue'),
    meta: { role: 'client' },
  },
] as Array<RouteRecordRaw>
