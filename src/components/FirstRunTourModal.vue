<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from '../composables/useI18n.js'

const props = defineProps({
  show: { type: Boolean, default: false },
  isStarting: { type: Boolean, default: false },
})

const emit = defineEmits(['accept', 'dismiss'])
const { t } = useI18n()

const dialogRef = ref(null)
const acceptButtonRef = ref(null)
/** @type {HTMLElement | null} */
let previouslyFocused = null
let restoreFocusOnClose = true

/**
 * Returns enabled focusable elements inside the dialog.
 * @returns {HTMLElement[]}
 */
function getFocusableElements() {
  const container = dialogRef.value
  if (!container) return []
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  )
}

function handleAccept() {
  if (props.isStarting) return
  restoreFocusOnClose = false
  emit('accept')
}

function handleDismiss() {
  if (props.isStarting) return
  restoreFocusOnClose = true
  emit('dismiss')
}

/**
 * Restores focus to the element that triggered the modal (when dismissed).
 */
function restoreFocus() {
  const target = previouslyFocused
  previouslyFocused = null
  if (restoreFocusOnClose && target && typeof target.focus === 'function' && target.isConnected) {
    target.focus()
  }
  restoreFocusOnClose = true
}

/**
 * Handles Escape dismissal and traps Tab focus while the modal is open.
 * @param {KeyboardEvent} event
 */
function handleKeydown(event) {
  if (!props.show) return

  if (event.key === 'Escape') {
    if (props.isStarting) return
    event.preventDefault()
    handleDismiss()
    return
  }

  if (event.key === 'Tab') {
    const focusables = getFocusableElements()
    if (focusables.length === 0) {
      event.preventDefault()
      return
    }
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    const active = document.activeElement
    if (event.shiftKey) {
      if (active === first || !dialogRef.value?.contains(active)) {
        event.preventDefault()
        last.focus()
      }
    } else if (active === last || !dialogRef.value?.contains(active)) {
      event.preventDefault()
      first.focus()
    }
  }
}

watch(
  () => props.show,
  async (isOpen, wasOpen) => {
    if (typeof window !== 'undefined') {
      if (isOpen) {
        previouslyFocused =
          document.activeElement instanceof HTMLElement ? document.activeElement : null
        restoreFocusOnClose = true
        window.addEventListener('keydown', handleKeydown)
      } else {
        window.removeEventListener('keydown', handleKeydown)
        if (wasOpen) restoreFocus()
      }
    }
    if (isOpen) {
      await nextTick()
      acceptButtonRef.value?.focus?.()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown)
  }
  restoreFocus()
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="show"
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-run-tour-title"
      aria-describedby="first-run-tour-message"
      @click.self="handleDismiss"
    >
      <div ref="dialogRef" class="modal-dialog first-run-modal__dialog">
        <header class="modal-header">
          <h2 id="first-run-tour-title" class="detail-header__display-name">
            {{ t('firstRunTour.title') }}
          </h2>
          <button
            type="button"
            class="btn btn-icon btn-ghost"
            :aria-label="t('firstRunTour.dismiss')"
            :disabled="isStarting"
            @click="handleDismiss"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </header>

        <div class="modal-body">
          <p id="first-run-tour-message" class="field-hint first-run-modal__message">
            {{ t('firstRunTour.message') }}
          </p>
        </div>

        <footer class="modal-footer">
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isStarting"
            @click="handleDismiss"
          >
            {{ t('firstRunTour.dismiss') }}
          </button>
          <button
            ref="acceptButtonRef"
            type="button"
            class="btn btn-primary"
            :disabled="isStarting"
            @click="handleAccept"
          >
            {{ t('firstRunTour.accept') }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.first-run-modal__dialog {
  max-width: 480px;
}

.first-run-modal__message {
  font-size: var(--text-base);
  line-height: 1.5;
  color: var(--text-muted);
}
</style>
