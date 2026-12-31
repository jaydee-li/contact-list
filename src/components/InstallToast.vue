<script setup>
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n.js'

const props = defineProps({
  show: { type: Boolean, default: false },
  isIos: { type: Boolean, default: false },
  canPromptInstall: { type: Boolean, default: false },
})

const emit = defineEmits(['install', 'dismiss', 'show-ios-guide'])
const { t } = useI18n()

const title = computed(() => (props.isIos ? t('pwa.install.iosTitle') : t('pwa.install.title')))
const message = computed(() =>
  props.isIos ? t('pwa.install.iosMessage') : t('pwa.install.message'),
)
const primaryLabel = computed(() => {
  if (props.isIos) return t('pwa.install.showSteps')
  if (props.canPromptInstall) return t('pwa.install.install')
  return t('pwa.install.howToInstall')
})
</script>

<template>
  <div v-if="show" class="pwa-install-banner">
    <span class="sr-only" role="status">{{ title }} — {{ message }}</span>
    <div class="pwa-install-banner__inner card">
      <div class="pwa-install-banner__content">
        <p class="pwa-install-banner__title">{{ title }}</p>
        <p class="pwa-install-banner__message">{{ message }}</p>
      </div>
      <div class="pwa-install-banner__actions">
        <button
          type="button"
          class="btn btn-primary btn-sm"
          @click="isIos ? emit('show-ios-guide') : emit('install')"
        >
          {{ primaryLabel }}
        </button>
        <button type="button" class="btn btn-secondary btn-sm" @click="emit('dismiss')">
          {{ t('common.dismiss') }}
        </button>
      </div>
    </div>
  </div>
</template>
