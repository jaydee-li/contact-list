/**
 * @fileoverview Driver.js wrapper for localized, cross-route guided tutorials.
 *
 * Shared driver.js tour runtime. Never mutates contact/tag data.
 */

import { computed, nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import { driver } from 'driver.js'
import { useI18n } from './useI18n.js'
import { usePwaInstall } from './usePwaInstall.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { useUiStore } from '../stores/useUiStore.js'
import { TUTORIAL_DEFINITIONS, isTutorialId } from '../tutorials/definitions.js'

/** @typedef {import('../tutorials/definitions.js').TutorialId} TutorialId */
/** @typedef {import('../tutorials/definitions.js').TutorialStepDefinition} TutorialStepDefinition */
/** @typedef {import('../tutorials/definitions.js').ImportStage} ImportStage */

const POPOVER_CLASS = 'ocm-tour-popover'
const TARGET_WAIT_MS = 2500
const TARGET_POLL_MS = 50
const IMPORT_STAGE_ORDER = /** @type {Record<ImportStage, number>} */ ({
  idle: 0,
  review: 1,
  summary: 2,
})

/** @type {import('vue').Ref<boolean>} */
const isRunning = ref(false)
/** @type {import('vue').Ref<TutorialId | ''>} */
const activeTutorialId = ref('')

/** @type {ReturnType<typeof driver> | null} */
let activeDriver = null
/** @type {TutorialStepDefinition[]} */
let activeSteps = []
/** @type {Set<string>} */
let visitedStepIds = new Set()
let activeStepIndex = 0
let activeToken = 0
let navToken = 0
let transitionDepth = 0
let isTransitioning = false
let allowedRouteName = ''
let lastImportStage = ''
/** @type {MutationObserver | null} */
let importStageObserver = null
let importStageCheckQueued = false
/** @type {((event: KeyboardEvent) => void) | null} */
let keydownListener = null
const guardedRouters = new WeakSet()

/** @type {{ openedContactDetail: boolean, openedByStepId: string, savedFilters: { searchQuery: string, selectedTagFilter: string } | null, filtersClearedByTour: boolean }} */
let cleanupState = {
  openedContactDetail: false,
  openedByStepId: '',
  savedFilters: null,
  filtersClearedByTour: false,
}

/**
 * @returns {boolean}
 */
function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

/**
 * @param {string | undefined} selector
 * @returns {Element | null}
 */
function querySelector(selector) {
  if (!selector || typeof selector !== 'string') return null
  try {
    return document.querySelector(selector)
  } catch {
    return null
  }
}

/**
 * @param {string | undefined} selector
 * @param {number} [timeoutMs]
 * @returns {Promise<Element | null>}
 */
async function waitForSelector(selector, timeoutMs = TARGET_WAIT_MS) {
  if (!selector) return null
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const found = querySelector(selector)
    if (found) return found
    await sleep(TARGET_POLL_MS)
  }
  return querySelector(selector)
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function asRouteName(value) {
  return typeof value === 'string' ? value : ''
}

/**
 * @returns {void}
 */
function resetRuntimeState() {
  if (importStageObserver) {
    importStageObserver.disconnect()
    importStageObserver = null
  }
  if (keydownListener && typeof document !== 'undefined') {
    document.removeEventListener('keydown', keydownListener, true)
    keydownListener = null
  }
  activeDriver = null
  activeSteps = []
  visitedStepIds = new Set()
  activeStepIndex = 0
  transitionDepth = 0
  isTransitioning = false
  allowedRouteName = ''
  lastImportStage = ''
  importStageCheckQueued = false
  isRunning.value = false
  activeTutorialId.value = ''
  cleanupState = {
    openedContactDetail: false,
    openedByStepId: '',
    savedFilters: null,
    filtersClearedByTour: false,
  }
}

/**
 * Keeps popovers clear of the fixed/sticky bottom navigation bar on all viewports,
 * pinning footer buttons and hiding the arrow whenever the popover is shifted/scrolled.
 * @param {import('driver.js').PopoverDOM | undefined} popover
 */
function clampPopoverAboveBottomNav(popover) {
  const wrapper = popover?.wrapper
  if (!wrapper || typeof window === 'undefined') return
  const nav = document.querySelector('.bottom-nav')
  if (!nav) return
  const navStyle = window.getComputedStyle(nav)
  if (navStyle.position !== 'fixed' && navStyle.position !== 'sticky') return
  const navRect = nav.getBoundingClientRect()
  if (navRect.height <= 0) return

  const gap = 8
  const maxBottom = navRect.top - gap
  const availableHeight = Math.max(120, maxBottom - gap)
  const needsScroll = wrapper.scrollHeight > availableHeight

  wrapper.style.maxHeight = needsScroll ? `${Math.round(availableHeight)}px` : ''
  wrapper.style.overflowY = needsScroll ? 'auto' : ''
  wrapper.classList.toggle('ocm-tour-popover--scrollable', needsScroll)

  const rect = wrapper.getBoundingClientRect()
  let shifted = false
  if (rect.bottom > maxBottom) {
    shifted = true
    const overflow = rect.bottom - maxBottom
    const currentTop = Number.isFinite(rect.top) ? rect.top : 0
    const nextTop = Math.max(gap, currentTop - overflow)
    wrapper.style.bottom = 'auto'
    wrapper.style.top = `${Math.round(nextTop)}px`

    // On very short viewports the clamped top may still overlap the nav; anchor above it.
    const finalRect = wrapper.getBoundingClientRect()
    if (finalRect.bottom > maxBottom) {
      wrapper.style.top = `${Math.round(Math.max(gap, maxBottom - finalRect.height))}px`
    }
  }
  wrapper.classList.toggle('ocm-tour-popover--shifted', shifted)
}

/**
 * Wraps the active UI store with cleanup tracking (no data mutation).
 * @param {ReturnType<typeof useUiStore>} uiStore
 * @param {string} [stepId]
 */
function createUiStoreProxy(uiStore, stepId = '') {
  return {
    ...uiStore,
    openContactDetail(contactId) {
      if (typeof uiStore.openContactDetail === 'function') {
        const wasOpen = Boolean(uiStore.selectedContactId)
        uiStore.openContactDetail(contactId)
        if (!wasOpen && uiStore.selectedContactId) {
          cleanupState.openedContactDetail = true
          cleanupState.openedByStepId = stepId
        }
      }
    },
    closeContactDetail() {
      if (typeof uiStore.closeContactDetail === 'function') {
        uiStore.closeContactDetail()
      }
    },
  }
}

/**
 * @param {ReturnType<typeof useUiStore>} uiStore
 */
function cleanupAfterTour(uiStore) {
  if (cleanupState.openedContactDetail && typeof uiStore.closeContactDetail === 'function') {
    uiStore.closeContactDetail()
  }
  cleanupState.openedContactDetail = false
  cleanupState.openedByStepId = ''
}

/**
 * Clears active Home filters for data-dependent tours and remembers them for restoration.
 * @param {ReturnType<typeof useUiStore>} uiStore
 */
function prepareTemporaryFilters(uiStore) {
  if (uiStore.searchQuery?.trim() || uiStore.selectedTagFilter) {
    cleanupState.savedFilters = {
      searchQuery: uiStore.searchQuery ?? '',
      selectedTagFilter: uiStore.selectedTagFilter ?? '',
    }
    uiStore.searchQuery = ''
    uiStore.setSelectedTagFilter?.('')
    cleanupState.filtersClearedByTour = true
  }
}

/**
 * Restores Home filters only if the tour cleared them and the user left them cleared.
 * @param {ReturnType<typeof useUiStore>} uiStore
 */
function restoreTemporaryFilters(uiStore) {
  const saved = cleanupState.savedFilters
  const clearedByTour = cleanupState.filtersClearedByTour
  cleanupState.savedFilters = null
  cleanupState.filtersClearedByTour = false
  if (!saved || !clearedByTour) return
  if (uiStore.searchQuery?.trim() || uiStore.selectedTagFilter) return
  uiStore.searchQuery = saved.searchQuery
  uiStore.setSelectedTagFilter?.(saved.selectedTagFilter)
}

/**
 * @returns {{
 *   startTutorial: (id: string) => Promise<boolean>,
 *   stopTutorial: () => void,
 *   isRunning: import('vue').ComputedRef<boolean>,
 *   activeTutorialId: import('vue').ComputedRef<TutorialId | ''>
 * }}
 */
export function useTutorial() {
  const router = useRouter()
  const { t } = useI18n()
  const { isStandalone } = usePwaInstall()
  const contactsStore = useContactsStore()
  const tagsStore = useTagsStore()
  const uiStore = useUiStore()

  // Attach a single external-navigation guard per router instance so clicking
  // Edit/Delete or bottom tabs during a tour closes it instead of orphaning it.
  if (router && !guardedRouters.has(router)) {
    guardedRouters.add(router)
    router.afterEach((to) => {
      if (!isRunning.value || !activeDriver) return
      const routeName = asRouteName(to?.name)
      if (allowedRouteName && routeName === allowedRouteName) return
      stopTutorial()
    })
  }

  /**
   * @returns {import('../tutorials/definitions.js').TutorialContext}
   */
  function createContext() {
    return {
      router,
      t,
      contactsStore,
      tagsStore,
      uiStore: createUiStoreProxy(uiStore),
      isOnline: typeof navigator === 'undefined' ? true : Boolean(navigator.onLine),
      isStandalone: Boolean(isStandalone.value),
    }
  }

  /**
   * @param {TutorialStepDefinition} step
   * @param {import('../tutorials/definitions.js').TutorialContext} context
   * @returns {boolean}
   */
  function isStepAllowed(step, context) {
    if (typeof step.when !== 'function') return true
    try {
      return Boolean(step.when(context))
    } catch {
      return false
    }
  }

  /**
   * Freezes eligibility once at launch (after stores are loaded) so `1 of N`
   * progress stays contiguous for the entire run.
   * @param {TutorialId} id
   * @returns {TutorialStepDefinition[]}
   */
  function buildSteps(id) {
    const def = TUTORIAL_DEFINITIONS[id]
    const rawSteps = typeof def.getSteps === 'function' ? def.getSteps() : []
    const context = createContext()
    return rawSteps
      .filter((step) => {
        // The `diff` step is inserted dynamically when the review stage appears.
        if (id === 'import-data' && step.stage === 'review') return false
        return isStepAllowed(step, context)
      })
      .map((step) => ({ ...step }))
  }

  /**
   * @param {number} token
   * @param {number} expectedNavToken
   * @returns {boolean}
   */
  function isStaleNavigation(token, expectedNavToken) {
    return !activeDriver || token !== activeToken || expectedNavToken !== navToken
  }

  /**
   * @returns {void}
   */
  function beginTransition() {
    transitionDepth += 1
    isTransitioning = true
  }

  /**
   * @returns {void}
   */
  function endTransition() {
    transitionDepth = Math.max(0, transitionDepth - 1)
    if (transitionDepth !== 0) return
    isTransitioning = false
    if (activeTutorialId.value === 'import-data' && activeToken > 0) {
      scheduleImportStageCheck(activeToken)
    }
  }

  /**
   * @param {number} token
   * @returns {Promise<void>}
   */
  async function ensureStoresForTour(id, token) {
    if (id !== 'find-contact' && id !== 'add-contact') return
    if (!contactsStore.hasLoaded) {
      try {
        await contactsStore.loadContacts()
      } catch {
        // Proceed with whatever data is already available.
      }
    }
    if (token !== activeToken) return
    if (!tagsStore.hasLoaded) {
      try {
        await tagsStore.loadTags()
      } catch {
        // Proceed with whatever tags are already available.
      }
    }
  }

  /**
   * @param {number} index
   * @param {1 | -1} direction
   * @param {number} token
   * @returns {Promise<void>}
   */
  async function showStep(index, direction, token) {
    if (!activeDriver || token !== activeToken) return
    navToken += 1
    const currentNavToken = navToken

    beginTransition()
    try {
      const runnableIndex = index
      if (runnableIndex < 0 || runnableIndex >= activeSteps.length) {
        stopTutorial()
        return
      }

      const step = activeSteps[runnableIndex]

      // Close any modal opened by a previous step when moving away from it.
      if (cleanupState.openedContactDetail && cleanupState.openedByStepId !== step.id) {
        cleanupAfterTour(uiStore)
      }

      if (step.routeName && asRouteName(router.currentRoute.value.name) !== step.routeName) {
        allowedRouteName = asRouteName(step.routeName)
        try {
          await router.push({ name: step.routeName })
        } catch {
          // Ignore navigation errors (e.g. duplicate navigation) and continue.
        }
        if (isStaleNavigation(token, currentNavToken)) return
      }
      allowedRouteName = asRouteName(step.routeName)
      await nextTick()
      if (isStaleNavigation(token, currentNavToken)) return

      let ranBeforeShow = false
      let target = querySelector(step.selector)

      // Run beforeShow immediately when the target doesn't exist yet (e.g. opening a detail modal)
      // so we don't stall waiting for the full selector timeout before creating it.
      if (!target && typeof step.beforeShow === 'function') {
        ranBeforeShow = true
        try {
          await step.beforeShow({
            ...createContext(),
            uiStore: createUiStoreProxy(uiStore, step.id),
          })
        } catch {
          // Never fail the tour because of optional UI prep.
        }
        if (isStaleNavigation(token, currentNavToken)) return
        await nextTick()
        if (isStaleNavigation(token, currentNavToken)) return
        target = await waitForSelector(step.selector)
        if (isStaleNavigation(token, currentNavToken)) return
      } else if (!target) {
        target = await waitForSelector(step.selector)
        if (isStaleNavigation(token, currentNavToken)) return
      }

      if (!target) {
        // Target absent/optional in current state. Remove it from the frozen list and
        // continue to the nearest valid step; when none remains ahead, re-render the
        // previous step (now labelled Done) instead of abruptly stopping the tour.
        activeSteps.splice(runnableIndex, 1)
        const fallbackIndex =
          direction === -1
            ? runnableIndex - 1
            : runnableIndex < activeSteps.length
              ? runnableIndex
              : runnableIndex - 1
        if (fallbackIndex < 0 || fallbackIndex >= activeSteps.length) {
          stopTutorial()
          return
        }
        await showStep(fallbackIndex, direction, token)
        return
      }

      // For steps whose target already existed, run optional prep once (no-op for most steps).
      if (typeof step.beforeShow === 'function' && !ranBeforeShow) {
        try {
          await step.beforeShow({
            ...createContext(),
            uiStore: createUiStoreProxy(uiStore, step.id),
          })
        } catch {
          // Never fail the tour because of optional UI prep.
        }
        if (isStaleNavigation(token, currentNavToken)) return
        await nextTick()
        if (isStaleNavigation(token, currentNavToken)) return
        target = (await waitForSelector(step.selector, 1200)) || target
        if (isStaleNavigation(token, currentNavToken)) return
      }

      if (isStaleNavigation(token, currentNavToken)) return

      // Capture rendered navigation metadata in the popover closures so rapid
      // double-clicks or pending transitions cannot skip steps.
      const renderedIndex = runnableIndex
      const renderedIsLast = renderedIndex === activeSteps.length - 1
      activeStepIndex = renderedIndex
      visitedStepIds.add(step.id)

      activeDriver.highlight({
        element: step.selector,
        disableActiveInteraction: !step.allowInteraction,
        popover: {
          title: t(step.titleKey),
          description: t(step.descriptionKey),
          side: step.side || 'bottom',
          align: step.align || 'start',
          showButtons: ['previous', 'next', 'close'],
          disableButtons: renderedIndex === 0 ? ['previous'] : [],
          nextBtnText: renderedIsLast ? t('tutorials.common.done') : t('tutorials.common.next'),
          prevBtnText: t('tutorials.common.prev'),
          doneBtnText: t('tutorials.common.done'),
          closeBtnLabel: t('tutorials.common.close'),
          showProgress: true,
          progressText: t('tutorials.common.progress', {
            current: renderedIndex + 1,
            total: activeSteps.length,
          }),
          onPopoverPositioned: (popover) => {
            clampPopoverAboveBottomNav(popover)
          },
          onPrevClick: () => {
            if (isStaleNavigation(token, currentNavToken) || isTransitioning) return
            if (renderedIndex <= 0) return
            void showStep(renderedIndex - 1, -1, token)
          },
          onNextClick: () => {
            if (isStaleNavigation(token, currentNavToken) || isTransitioning) return
            if (renderedIsLast) {
              stopTutorial()
              return
            }
            void showStep(renderedIndex + 1, 1, token)
          },
          onCloseClick: () => {
            stopTutorial()
          },
        },
      })
    } finally {
      endTransition()
    }
  }

  /**
   * Detects which mutually exclusive import stage is currently rendered.
   * @returns {ImportStage | ''}
   */
  function detectImportStage() {
    if (querySelector('[data-tour="json-import-diff"]')) return 'review'
    if (querySelector('[data-tour="json-import-summary"]')) return 'summary'
    if (querySelector('[data-tour="json-import-file"]')) return 'idle'
    return ''
  }

  /**
   * @param {number} token
   * @returns {void}
   */
  function scheduleImportStageCheck(token) {
    if (importStageCheckQueued) return
    importStageCheckQueued = true
    queueMicrotask(() => {
      importStageCheckQueued = false
      if (token !== activeToken || activeTutorialId.value !== 'import-data') return
      if (!activeDriver || isTransitioning) return
      const stage = detectImportStage()
      if (!stage || stage === lastImportStage) return
      if (IMPORT_STAGE_ORDER[stage] < IMPORT_STAGE_ORDER[lastImportStage]) {
        // Returning to idle means the user cancelled the review or saved the import.
        if (stage !== 'idle') return
        lastImportStage = 'idle'
        if (visitedStepIds.has('confirm')) {
          stopTutorial()
        } else {
          void showStep(0, -1, token)
        }
        return
      }
      lastImportStage = stage
      void syncImportStage(stage, token)
    })
  }

  /**
   * Advances the import tour as the user moves through idle → review → summary.
   * @param {ImportStage} stage
   * @param {number} token
   * @returns {Promise<void>}
   */
  async function syncImportStage(stage, token) {
    if (token !== activeToken || activeTutorialId.value !== 'import-data' || !activeDriver) return

    const definitions = TUTORIAL_DEFINITIONS['import-data'].getSteps()
    let targetId = 'choose-file'

    if (stage === 'review') {
      const diffDef = definitions.find((step) => step.stage === 'review')
      if (diffDef && !activeSteps.some((step) => step.id === diffDef.id)) {
        const summaryIndex = activeSteps.findIndex((step) => step.stage === 'summary')
        activeSteps.splice(summaryIndex >= 0 ? summaryIndex : activeSteps.length, 0, { ...diffDef })
      }
      targetId = 'diff'
    } else if (stage === 'summary') {
      // No modified contacts → skip diff entirely.
      if (!visitedStepIds.has('diff')) {
        activeSteps = activeSteps.filter((step) => step.id !== 'diff')
      }
      targetId = 'summary'
    }

    const targetIndex = activeSteps.findIndex((step) => step.id === targetId)
    if (targetIndex < 0) return
    const targetStep = activeSteps[targetIndex]
    if (visitedStepIds.has(targetStep.id) && activeStepIndex === targetIndex) return
    await showStep(targetIndex, 1, token)
  }

  /**
   * @param {KeyboardEvent} event
   * @returns {void}
   */
  function onDocumentKeyDown(event) {
    if (event.key === 'Escape' && isRunning.value) {
      event.stopPropagation?.()
      stopTutorial()
    }
  }

  /**
   * @param {string} id
   * @returns {Promise<boolean>}
   */
  async function startTutorial(id) {
    if (!isTutorialId(id)) return false

    stopTutorial()
    activeToken += 1
    navToken += 1
    const token = activeToken

    isRunning.value = true
    activeTutorialId.value = id

    // Driver.js attaches its keyboard listeners on first highlight(); handle
    // Escape from the moment the tour starts, including during store preloading.
    keydownListener = onDocumentKeyDown
    document.addEventListener('keydown', keydownListener, true)

    await ensureStoresForTour(id, token)
    if (token !== activeToken) return false

    const steps = buildSteps(id)
    if (steps.length === 0) {
      resetRuntimeState()
      return false
    }

    cleanupState = {
      openedContactDetail: false,
      openedByStepId: '',
      savedFilters: null,
      filtersClearedByTour: false,
    }
    if (id === 'find-contact') {
      prepareTemporaryFilters(uiStore)
    }
    activeSteps = steps
    visitedStepIds = new Set()
    activeStepIndex = 0
    lastImportStage = id === 'import-data' ? detectImportStage() || 'idle' : ''

    const reduceMotion = prefersReducedMotion()
    activeDriver = driver({
      animate: !reduceMotion,
      smoothScroll: !reduceMotion,
      allowClose: true,
      overlayClickBehavior: 'close',
      overlayOpacity: 0.58,
      stagePadding: 6,
      stageRadius: 10,
      popoverClass: POPOVER_CLASS,
      nextBtnText: t('tutorials.common.next'),
      prevBtnText: t('tutorials.common.prev'),
      doneBtnText: t('tutorials.common.done'),
      closeBtnLabel: t('tutorials.common.close'),
      showProgress: true,
      allowKeyboardControl: false,
      steps: [],
      onDestroyed: () => {
        if (token !== activeToken) return
        cleanupAfterTour(uiStore)
        restoreTemporaryFilters(uiStore)
        resetRuntimeState()
      },
    })

    if (id === 'import-data' && typeof MutationObserver !== 'undefined') {
      importStageObserver = new MutationObserver(() => scheduleImportStageCheck(token))
      importStageObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-tour'],
      })
    }

    await showStep(0, 1, token)
    if (token === activeToken && id === 'import-data') {
      scheduleImportStageCheck(token)
    }
    return isRunning.value
  }

  function stopTutorial() {
    activeToken += 1
    navToken += 1
    const driverInstance = activeDriver
    activeDriver = null

    // Cleanup runtime first so onDestroyed (if fired) is a no-op for this token.
    const ui = uiStore
    const hadState = isRunning.value || activeTutorialId.value || activeSteps.length > 0
    cleanupAfterTour(ui)
    restoreTemporaryFilters(ui)
    resetRuntimeState()

    if (driverInstance && hadState) {
      try {
        driverInstance.destroy()
      } catch {
        // Ignore driver teardown errors.
      }
    }
  }

  return {
    startTutorial,
    stopTutorial,
    isRunning: computed(() => isRunning.value),
    activeTutorialId: computed(() => activeTutorialId.value),
  }
}
