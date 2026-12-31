/**
 * @fileoverview PWA install prompt/installability composable.
 * Handles `beforeinstallprompt`, standalone detection, iOS install guidance state,
 * and dismissal persistence in localStorage (device UI preference).
 */

import { computed, onMounted, onUnmounted, ref } from 'vue'
import { getPwaInstallDismissed, setPwaInstallDismissed } from '../services/settingsStorage.js'

/** @type {import('vue').Ref<BeforeInstallPromptEvent | null>} */
const deferredPrompt = ref(null)
const isStandalone = ref(false)
const isIos = ref(false)
const isInstallDismissed = ref(getPwaInstallDismissed())
const isIosGuideOpen = ref(false)

let listenersAttached = false

/**
 * Detects whether the app is currently running in standalone/installed mode.
 * @returns {boolean}
 */
function detectStandalone() {
  if (typeof window === 'undefined') return false
  const mediaStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches === true
  // @ts-ignore - iOS Safari non-standard standalone flag
  const iosStandalone = window.navigator?.standalone === true
  return mediaStandalone || iosStandalone
}

/**
 * Detects iOS/iPadOS devices where `beforeinstallprompt` is not available.
 * @returns {boolean}
 */
function detectIos() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const ua = String(navigator.userAgent || '')
  const iOSDevice = /iPad|iPhone|iPod/.test(ua)
  // iPadOS can present as Macintosh with touch support.
  const iPadOs = navigator.platform === 'MacIntel' && Number(navigator.maxTouchPoints || 0) > 1
  return iOSDevice || iPadOs
}

/**
 * Syncs standalone status from current browser state.
 */
function refreshStandalone() {
  isStandalone.value = detectStandalone()
}

/** @param {Event} event */
function handleBeforeInstallPrompt(event) {
  event.preventDefault?.()
  deferredPrompt.value = /** @type {BeforeInstallPromptEvent} */ (event)
}

function handleAppInstalled() {
  deferredPrompt.value = null
  isStandalone.value = true
  isIosGuideOpen.value = false
}

function attachListeners() {
  if (listenersAttached || typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
  window.addEventListener('appinstalled', handleAppInstalled)
  window.matchMedia?.('(display-mode: standalone)')?.addEventListener?.('change', refreshStandalone)
  listenersAttached = true
}

function detachListeners() {
  if (!listenersAttached || typeof window === 'undefined') return
  window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
  window.removeEventListener('appinstalled', handleAppInstalled)
  window
    .matchMedia?.('(display-mode: standalone)')
    ?.removeEventListener?.('change', refreshStandalone)
  listenersAttached = false
}

/**
 * Composable for PWA install UI state and actions.
 */
export function usePwaInstall() {
  onMounted(() => {
    isInstallDismissed.value = getPwaInstallDismissed()
    isIos.value = detectIos()
    refreshStandalone()
    attachListeners()
  })

  onUnmounted(() => {
    // Keep global listeners attached across mounted consumers; safe no-op for this singleton-style state.
    // (App shell mounts once.)
    void detachListeners
  })

  const canPromptInstall = computed(() => Boolean(deferredPrompt.value) && !isStandalone.value)
  const showInstallToast = computed(
    () => !isStandalone.value && !isInstallDismissed.value && (isIos.value || true),
  )

  async function promptInstall() {
    const promptEvent = deferredPrompt.value
    if (!promptEvent) {
      return { outcome: 'unavailable' }
    }
    promptEvent.prompt?.()
    let outcome = 'dismissed'
    try {
      const choice = await promptEvent.userChoice
      outcome = choice?.outcome || 'dismissed'
    } catch {
      // Ignore; treat as dismissed.
    }
    // Browsers typically allow one use per beforeinstallprompt event.
    deferredPrompt.value = null
    if (outcome === 'accepted') {
      isStandalone.value = true
    }
    return { outcome }
  }

  function dismissInstall() {
    isInstallDismissed.value = true
    setPwaInstallDismissed(true)
  }

  function resetInstallDismissal() {
    isInstallDismissed.value = false
    setPwaInstallDismissed(false)
  }

  function openIosGuide() {
    isIosGuideOpen.value = true
  }

  function closeIosGuide() {
    isIosGuideOpen.value = false
  }

  return {
    isStandalone,
    isIos,
    isInstallDismissed,
    isIosGuideOpen,
    canPromptInstall,
    showInstallToast,
    promptInstall,
    dismissInstall,
    resetInstallDismissal,
    openIosGuide,
    closeIosGuide,
  }
}
