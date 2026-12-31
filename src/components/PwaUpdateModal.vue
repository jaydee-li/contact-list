<script setup>
import { useI18n } from '../composables/useI18n.js'

defineProps({
  show: { type: Boolean, default: false },
})

const emit = defineEmits(['update', 'close'])
const { t } = useI18n()
</script>

<template>
  <div v-if="show" class="pwa-install-banner">
    <span class="sr-only" role="status">{{
      `${t('pwa.update.title')} — ${t('pwa.update.message')}`
    }}</span>
    <div class="pwa-install-banner__inner card">
      <div class="pwa-install-banner__content">
        <p class="pwa-install-banner__title">{{ t('pwa.update.title') }}</p>
        <p class="pwa-install-banner__message">
          {{ t('pwa.update.message') }}
        </p>
      </div>
      <div class="pwa-install-banner__actions">
        <button type="button" class="btn btn-primary btn-sm" @click="emit('update')">
          {{ t('pwa.update.updateNow') }}
        </button>
        <button type="button" class="btn btn-secondary btn-sm" @click="emit('close')">
          {{ t('pwa.update.later') }}
        </button>
      </div>
    </div>
  </div>
</template>
