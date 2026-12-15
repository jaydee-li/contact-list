/**
 * @fileoverview PWA service-worker update composable using `vite-plugin-pwa` (registerType: prompt).
 * Exposes update availability state and actions for a user-confirmed update flow.
 */

import { useRegisterSW } from 'virtual:pwa-register/vue'

/**
 * Wraps `useRegisterSW` for the app shell.
 * `immediate: true` registers the SW when supported (production build/preview).
 */
export function usePwaUpdate() {
  const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW({
    immediate: true,
    onRegisterError(error) {
      // Non-fatal: app remains usable online/offline based on existing cache state.
      console.error('Service worker registration failed:', error)
    },
  })

  function closeUpdatePrompt() {
    offlineReady.value = false
    needRefresh.value = false
  }

  async function applyUpdate() {
    await updateServiceWorker(true)
  }

  return {
    offlineReady,
    needRefresh,
    updateServiceWorker,
    applyUpdate,
    closeUpdatePrompt,
  }
}
