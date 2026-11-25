<template>
  <div class="soft-index-panel main-right-panel">
    <div class="flex flex-shrink-0 items-center justify-between gap-4 py-3">
      <div class="min-w-0">
        <h2 class="text-xl font-semibold">{{ HelloT('title') }}</h2>
        <p class="text-sm text-zinc-500">{{ HelloT('subtitle') }}</p>
      </div>
    </div>
    <div class="main-block">
      <el-form label-position="top" class="max-w-md" @submit.prevent="greet">
        <el-form-item :label="HelloT('nameLabel')">
          <el-input
            v-model="name"
            :placeholder="HelloT('namePlaceholder')"
            maxlength="100"
            clearable
          />
        </el-form-item>
        <el-button type="primary" native-type="submit" :loading="manager.busy">{{
          HelloT('greet')
        }}</el-button>
      </el-form>
      <el-alert
        v-if="manager.error"
        class="mt-4"
        type="error"
        :closable="false"
        :title="manager.error"
      />
      <el-alert
        v-else-if="manager.answer"
        class="mt-4"
        type="success"
        :closable="false"
        :title="manager.answer.message"
        :description="HelloT('forkNode', { version: manager.answer.node })"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
  import { ref } from 'vue'
  import { HelloManager as manager } from './controller'
  import { HelloT } from './lang'

  // Input is view state and belongs to the page; the request belongs to the controller.
  const name = ref('')
  const greet = () => manager.greet(name.value)
</script>
