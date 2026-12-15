<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import { useI18n } from '../composables/useI18n.js'

defineProps({
  show: { type: Boolean, default: false },
})

const emit = defineEmits(['close'])
const { t } = useI18n()

function handleKeydown(event) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <Teleport to="body">
    <div v-if="show" class="modal-overlay" role="dialog" aria-modal="true" :aria-label="t('pwa.ios.title')" @click.self="emit('close')">
      <div class="modal-panel">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">{{ t('pwa.ios.title') }}</h2>
            <p class="modal-subtitle">{{ t('pwa.ios.subtitle') }}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-icon" :aria-label="t('common.dismiss')" @click="emit('close')">
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div class="modal-body stack-sm">
          <ol class="pwa-ios-steps">
            <li>{{ t('pwa.ios.step1') }}</li>
            <li>{{ t('pwa.ios.step2') }}</li>
            <li>{{ t('pwa.ios.step3') }}</li>
          </ol>
          <p class="field-hint">{{ t('pwa.ios.note') }}</p>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-primary" @click="emit('close')">{{ t('pwa.ios.done') }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
