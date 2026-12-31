<script setup>
import { onMounted, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import BottomNav from './components/BottomNav.vue'
import ErrorBanner from './components/ErrorBanner.vue'
import FirstRunTourModal from './components/FirstRunTourModal.vue'
import InstallToast from './components/InstallToast.vue'
import IosInstallModal from './components/IosInstallModal.vue'
import PwaUpdateModal from './components/PwaUpdateModal.vue'
import { useFirstRunTour } from './composables/useFirstRunTour.js'
import { useI18n } from './composables/useI18n.js'
import { useTheme } from './composables/useTheme.js'
import { usePwaInstall } from './composables/usePwaInstall.js'
import { usePwaUpdate } from './composables/usePwaUpdate.js'

const route = useRoute()
const { locale, t } = useI18n()

watch(
  [() => route.meta.titleKey, locale],
  ([titleKey]) => {
    if (typeof document === 'undefined') return
    document.title = titleKey ? `${t(String(titleKey))} — ${t('app.title')}` : t('app.title')
  },
  { immediate: true },
)

const { applyTheme } = useTheme()
applyTheme()

const {
  isIos,
  isIosGuideOpen,
  canPromptInstall,
  showInstallToast,
  promptInstall,
  dismissInstall,
  openIosGuide,
  closeIosGuide,
} = usePwaInstall()

const { needRefresh, applyUpdate, closeUpdatePrompt } = usePwaUpdate()
const {
  showFirstRunModal,
  isStartingTour,
  initFirstRunPrompt,
  acceptFirstRunPrompt,
  dismissFirstRunPrompt,
} = useFirstRunTour()

onMounted(() => {
  initFirstRunPrompt()
})

async function handleInstall() {
  if (isIos.value) {
    openIosGuide()
    return
  }
  const result = await promptInstall()
  if (result?.outcome === 'unavailable') {
    // Keep toast visible; user can use browser menu instructions.
    // (No-op: message already explains how to install.)
  }
}
</script>

<template>
  <div class="app-shell">
    <ErrorBanner />
    <main class="app-main app-container">
      <RouterView />
    </main>

    <InstallToast
      :show="showInstallToast && !needRefresh"
      :is-ios="isIos"
      :can-prompt-install="canPromptInstall"
      @install="handleInstall"
      @dismiss="dismissInstall"
      @show-ios-guide="openIosGuide"
    />

    <FirstRunTourModal
      :show="showFirstRunModal"
      :is-starting="isStartingTour"
      @accept="acceptFirstRunPrompt"
      @dismiss="dismissFirstRunPrompt"
    />

    <IosInstallModal :show="isIosGuideOpen" @close="closeIosGuide" />
    <PwaUpdateModal :show="needRefresh" @update="applyUpdate" @close="closeUpdatePrompt" />

    <BottomNav />
  </div>
</template>
