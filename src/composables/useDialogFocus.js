/**
 * @fileoverview Shared focus management, Tab trapping, and Escape dismissal for modal dialogs.
 */

import { nextTick, onBeforeUnmount, watch } from 'vue'

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Manages initial focus, Tab/Shift+Tab focus trapping, Escape handling, and
 * focus restoration for a modal dialog controlled by a reactive open state.
 * @param {{
 *   isOpen: () => boolean,
 *   dialogRef: import('vue').Ref<HTMLElement | null>,
 *   onClose: () => void,
 *   initialFocusRef?: import('vue').Ref<HTMLElement | null>
 * }} options
 */
export function useDialogFocus({ isOpen, dialogRef, onClose, initialFocusRef }) {
  /** @type {HTMLElement | null} */
  let previouslyFocused = null

  /**
   * Returns enabled focusable elements inside the dialog container.
   * @returns {HTMLElement[]}
   */
  function getFocusableElements() {
    const container = dialogRef.value
    if (!container) return []
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR))
  }

  /**
   * Restores focus to the element that was focused before the dialog opened.
   */
  function restoreFocus() {
    const target = previouslyFocused
    previouslyFocused = null
    if (target && typeof target.focus === 'function' && target.isConnected) {
      target.focus()
    }
  }

  /**
   * Handles Escape dismissal and Tab/Shift+Tab wrapping while open.
   * @param {KeyboardEvent} event
   */
  function handleKeydown(event) {
    if (!isOpen()) return

    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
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
    isOpen,
    async (open, wasOpen) => {
      if (typeof window !== 'undefined') {
        if (open) {
          previouslyFocused =
            document.activeElement instanceof HTMLElement ? document.activeElement : null
          window.addEventListener('keydown', handleKeydown)
        } else {
          window.removeEventListener('keydown', handleKeydown)
          if (wasOpen) restoreFocus()
        }
      }
      if (open) {
        await nextTick()
        if (!isOpen()) return
        const target = initialFocusRef?.value ?? getFocusableElements()[0]
        target?.focus?.()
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
}
