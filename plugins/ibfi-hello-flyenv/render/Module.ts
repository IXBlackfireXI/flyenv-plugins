import { defineAsyncComponent } from 'vue'
import type { AppModuleItem } from '@/core/type'
import { HelloT } from './lang'

export default {
  moduleType: 'other',
  typeFlag: 'ibfi-hello-flyenv',
  label: () => HelloT('title'),
  icon: import('@/svg/chat-new.svg?raw'),
  index: defineAsyncComponent(() => import('./Index.vue')),
  aside: defineAsyncComponent(() => import('./aside.vue')),
  asideIndex: 100,
  isService: false,
  isTray: false,
  platform: ['Windows', 'macOS', 'Linux']
} as unknown as AppModuleItem
