<template>
  <li
    v-if="showItem !== false"
    :class="['non-draggable', { active: currentPage === '/ibfi-hello-flyenv' }]"
    @click="nav"
  >
    <div class="left">
      <div class="icon-block">
        <yb-icon
          :svg="import('@/svg/chat-new.svg?raw')"
          style="padding: 6px"
          width="30"
          height="30"
        />
      </div>
      <span class="title">{{ HelloT('title') }}</span>
    </div>
  </li>
</template>

<script lang="ts" setup>
  import { AsideSetup } from '@/core/ASide'
  import type { AllAppModule } from '@/core/type'
  import { HelloT } from './lang'

  const { showItem, currentPage, nav } = AsideSetup('ibfi-hello-flyenv' as AllAppModule)
</script>
