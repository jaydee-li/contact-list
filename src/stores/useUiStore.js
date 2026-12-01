/**
 * @fileoverview Pinia Setup Store for UI navigation state, filters, modals, and error banners.
 */

import { ref } from 'vue'
import { defineStore } from 'pinia'
import { loadSettings } from '../services/settingsStorage.js'
import { normalizeTagKey } from '../utils/contactSearch.js'

/** @typedef {'home' | 'tags' | 'add' | 'transfer' | 'settings'} NavTabId */

export const useUiStore = defineStore('ui', () => {
  const initialSettings = loadSettings()

  /** @type {import('vue').Ref<NavTabId>} */
  const activeTab = ref('home')
  /** @type {import('vue').Ref<string | null>} */
  const selectedContactId = ref(null)
  /** @type {import('vue').Ref<string | null>} */
  const editingContactId = ref(null)
  const searchQuery = ref('')
  const selectedTagFilter = ref(initialSettings.defaultGroup)
  /** @type {import('vue').Ref<string | null>} */
  const errorBanner = ref(null)

  /**
   * Updates the active tab identifier.
   * @param {NavTabId} tab
   */
  function navigateToTab(tab) {
    activeTab.value = tab
  }

  /**
   * Switches active tag filter and navigates to the Home tab.
   * @param {string} tag
   */
  function jumpToHomeWithTag(tag) {
    selectedTagFilter.value = normalizeTagKey(tag)
    activeTab.value = 'home'
  }

  /**
   * Opens the Contact Detail modal for the given contact ID.
   * @param {string} id
   */
  function openContactDetail(id) {
    selectedContactId.value = id
  }

  /**
   * Closes the Contact Detail modal.
   */
  function closeContactDetail() {
    selectedContactId.value = null
  }

  /**
   * Sets the contact ID currently being edited.
   * @param {string | null} id
   */
  function startEditContact(id) {
    editingContactId.value = id
    if (id) {
      activeTab.value = 'add'
    }
  }

  /**
   * Updates the active tag filter.
   * @param {string} tag
   */
  function setSelectedTagFilter(tag) {
    selectedTagFilter.value = tag
  }

  /**
   * Displays a visible error message in the global ErrorBanner.
   * @param {string} message
   */
  function showError(message) {
    errorBanner.value = message || 'An unexpected storage error occurred.'
  }

  /**
   * Dismisses the global ErrorBanner.
   */
  function clearError() {
    errorBanner.value = null
  }

  return {
    activeTab,
    selectedContactId,
    editingContactId,
    searchQuery,
    selectedTagFilter,
    errorBanner,
    navigateToTab,
    jumpToHomeWithTag,
    openContactDetail,
    closeContactDetail,
    startEditContact,
    setSelectedTagFilter,
    showError,
    clearError,
  }
})
