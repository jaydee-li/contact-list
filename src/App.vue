<script setup>
import { RouterView } from 'vue-router'
import BottomNav from './components/BottomNav.vue'
import ErrorBanner from './components/ErrorBanner.vue'
import InstallToast from './components/InstallToast.vue'
import IosInstallModal from './components/IosInstallModal.vue'
import PwaUpdateModal from './components/PwaUpdateModal.vue'
import { useTheme } from './composables/useTheme.js'
import { usePwaInstall } from './composables/usePwaInstall.js'
import { usePwaUpdate } from './composables/usePwaUpdate.js'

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

const { needRefresh, offlineReady, applyUpdate, closeUpdatePrompt } = usePwaUpdate()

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
      :show="showInstallToast"
      :is-ios="isIos"
      :can-prompt-install="canPromptInstall"
      @install="handleInstall"
      @dismiss="dismissInstall"
      @show-ios-guide="openIosGuide"
    />

    <IosInstallModal :show="isIosGuideOpen" @close="closeIosGuide" />
    <PwaUpdateModal
      :show="needRefresh || offlineReady"
      :offline-ready="offlineReady"
      @update="applyUpdate"
      @close="closeUpdatePrompt"
    />

    <BottomNav />
  </div>
</template>
