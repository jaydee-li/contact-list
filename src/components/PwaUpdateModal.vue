<script setup>
import { useI18n } from '../composables/useI18n.js'

defineProps({
  show: { type: Boolean, default: false },
  offlineReady: { type: Boolean, default: false },
})

const emit = defineEmits(['update', 'close'])
const { t } = useI18n()
</script>

<template>
  <Teleport to="body">
    <div v-if="show" class="modal-overlay" role="dialog" aria-modal="true" :aria-label="t('pwa.update.title')" @click.self="emit('close')">
      <div class="modal-panel modal-panel--sm">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">{{ t('pwa.update.title') }}</h2>
            <p class="modal-subtitle">
              {{ offlineReady ? t('pwa.update.offlineReady') : t('pwa.update.message') }}
            </p>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="emit('close')">{{ t('pwa.update.later') }}</button>
          <button v-if="!offlineReady" type="button" class="btn btn-primary" @click="emit('update')">{{ t('pwa.update.updateNow') }}</button>
          <button v-else type="button" class="btn btn-primary" @click="emit('close')">{{ t('common.dismiss') }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
