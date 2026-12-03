import type { RouteRecordRaw } from 'vue-router'

export default [
  {
    path: 'chat',
    name: 'admin.chat',
    component: () => import('@/views/PrivateView/Chat/index.vue'),
    meta: { role: 'admin' },
  },
  {
    path: 'chat/:listingId/:contactId',
    name: 'admin.chat.conversation',
    component: () => import('@/views/PrivateView/Chat/index.vue'),
    meta: { role: 'admin' },
  },
] as Array<RouteRecordRaw>
