/**
 * @fileoverview Coordinates the once-per-install first-run tutorial welcome modal.
 * Never creates or mutates contact/tag data.
 */

import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  clearFirstRunTourPromptSeen,
  getFirstRunTourPromptSeen,
  setFirstRunTourPromptSeen,
} from '../services/settingsStorage.js'
import { useTutorial } from './useTutorial.js'

const isFirstRunOpen = ref(false)
const isStartingTour = ref(false)
let initialized = false

/**
 * Shared state and actions for the first-run welcome modal.
 * Reused by SettingsView.vue ("Show welcome again").
 *
 * @returns {{
 *   showFirstRunModal: import('vue').ComputedRef<boolean>,
 *   isStartingTour: import('vue').ComputedRef<boolean>,
 *   initFirstRunPrompt: () => void,
 *   acceptFirstRunPrompt: () => Promise<boolean>,
 *   dismissFirstRunPrompt: () => void,
 *   reopenFirstRunPrompt: () => void
 * }}
 */
export function useFirstRunTour() {
  const router = useRouter()
  const { startTutorial, isRunning } = useTutorial()

  /**
   * Shows the welcome modal once per install when the persisted flag is unset.
   * Shown regardless of whether contacts already exist.
   */
  function initFirstRunPrompt() {
    if (initialized) return
    initialized = true
    isFirstRunOpen.value = getFirstRunTourPromptSeen() === ''
  }

  /**
   * Persists dismissal and closes the welcome modal.
   */
  function dismissFirstRunPrompt() {
    if (isStartingTour.value) return
    setFirstRunTourPromptSeen('dismissed')
    isFirstRunOpen.value = false
  }

  /**
   * Persists acceptance, closes the welcome modal, navigates to Settings if needed,
   * and starts the App Overview tour once (guarded against double starts).
   *
   * @returns {Promise<boolean>}
   */
  async function acceptFirstRunPrompt() {
    if (isStartingTour.value || isRunning.value) return false
    isStartingTour.value = true
    setFirstRunTourPromptSeen('accepted')
    isFirstRunOpen.value = false

    try {
      if (router.currentRoute.value.name !== 'settings') {
        try {
          await router.push({ name: 'settings' })
        } catch {
          // Ignore navigation errors (e.g. duplicate navigation) and proceed.
        }
      }
      return await startTutorial('overview')
    } finally {
      isStartingTour.value = false
    }
  }

  /**
   * Clears the persisted flag and re-opens the welcome modal.
   */
  function reopenFirstRunPrompt() {
    if (isRunning.value || isStartingTour.value) return
    clearFirstRunTourPromptSeen()
    isFirstRunOpen.value = true
  }

  return {
    showFirstRunModal: computed(() => isFirstRunOpen.value),
    isStartingTour: computed(() => isStartingTour.value),
    initFirstRunPrompt,
    acceptFirstRunPrompt,
    dismissFirstRunPrompt,
    reopenFirstRunPrompt,
  }
}
