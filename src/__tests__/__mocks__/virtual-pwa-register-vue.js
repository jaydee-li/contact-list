import { ref } from 'vue'

export function useRegisterSW() {
  return {
    offlineReady: ref(false),
    needRefresh: ref(false),
    updateServiceWorker: async () => {},
  }
}
