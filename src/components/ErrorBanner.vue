<script setup>
import { useI18n } from '../composables/useI18n.js'
import { useUiStore } from '../stores/useUiStore.js'

const uiStore = useUiStore()
const { t } = useI18n()
</script>

<template>
  <div v-if="uiStore.errorBanner" class="error-banner" role="alert">
    <div class="app-container error-banner__inner">
      <span class="error-banner__message">{{ uiStore.errorBanner }}</span>
      <button
        type="button"
        class="btn btn-icon error-banner__close"
        :aria-label="t('common.dismiss')"
        @click="uiStore.clearError()"
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  </div>
</template>
