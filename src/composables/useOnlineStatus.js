/**
 * @fileoverview Reactive online/offline connectivity composable using `navigator.onLine`
 * and browser `online`/`offline` window events.
 */

import { onMounted, onUnmounted, ref } from 'vue'

/**
 * Tracks live browser network connectivity status.
 * @returns {{ isOnline: import('vue').Ref<boolean> }}
 */
export function useOnlineStatus() {
  const readOnlineState = () =>
    typeof navigator !== 'undefined' ? Boolean(navigator.onLine) : true
  const isOnline = ref(readOnlineState())

  function handleOnline() {
    isOnline.value = true
  }

  function handleOffline() {
    isOnline.value = false
  }

  onMounted(() => {
    isOnline.value = readOnlineState()
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline)
      window.addEventListener('offline', handleOffline)
    }
  })

  onUnmounted(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  })

  return {
    isOnline,
  }
}
