<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from '../composables/useI18n.js'

const route = useRoute()
const { t } = useI18n()

/**
 * @typedef {Object} NavTab
 * @property {'home' | 'tags' | 'add' | 'transfer' | 'settings'} id
 * @property {string} to
 * @property {string} labelKey
 * @property {string[]} matchNames
 */

/** @type {NavTab[]} */
const tabs = [
  {
    id: 'home',
    to: '/',
    labelKey: 'nav.home',
    matchNames: ['home'],
  },
  {
    id: 'tags',
    to: '/tags',
    labelKey: 'nav.tags',
    matchNames: ['tags'],
  },
  {
    id: 'add',
    to: '/add',
    labelKey: 'nav.add',
    matchNames: ['add', 'edit-contact'],
  },
  {
    id: 'transfer',
    to: '/transfer',
    labelKey: 'nav.transfer',
    matchNames: ['transfer'],
  },
  {
    id: 'settings',
    to: '/settings',
    labelKey: 'nav.settings',
    matchNames: ['settings'],
  },
]

const activeRouteName = computed(() => String(route.name || ''))

/**
 * Determines whether a bottom navigation tab matches the active route.
 * @param {NavTab} tab
 * @returns {boolean}
 */
function isTabActive(tab) {
  return tab.matchNames.includes(activeRouteName.value)
}
</script>

<template>
  <nav class="bottom-nav" :aria-label="t('nav.ariaLabel')" data-tour="bottom-nav">
    <div class="app-container">
      <ul class="bottom-nav__list">
        <li v-for="tab in tabs" :key="tab.id" class="bottom-nav__item">
          <RouterLink
            :to="tab.to"
            class="bottom-nav__btn"
            :class="{
              'bottom-nav__btn--active': isTabActive(tab),
            }"
            :aria-current="isTabActive(tab) ? 'page' : undefined"
            :data-tour="`nav-${tab.id}`"
          >
            <span class="bottom-nav__icon" aria-hidden="true">
              <!-- Search (Home) -->
              <svg
                v-if="tab.id === 'home'"
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>

              <!-- Tags -->
              <svg
                v-else-if="tab.id === 'tags'"
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  d="M12 2H4a2 2 0 0 0-2 2v8l9.29 9.29a2 2 0 0 0 2.83 0l7.17-7.17a2 2 0 0 0 0-2.83L12 2Z"
                />
                <circle cx="7" cy="7" r="1.5" fill="currentColor" stroke="none" />
              </svg>

              <!-- Add Contact -->
              <svg
                v-else-if="tab.id === 'add'"
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M19 8v6" />
                <path d="M16 11h6" />
              </svg>

              <!-- Import / Export -->
              <svg
                v-else-if="tab.id === 'transfer'"
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M8 3 4 7l4 4" />
                <path d="M4 7h16" />
                <path d="m16 21 4-4-4-4" />
                <path d="M20 17H4" />
              </svg>

              <!-- Settings -->
              <svg
                v-else
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <circle cx="12" cy="12" r="3" />
                <path
                  d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
                />
              </svg>
            </span>
            <span class="bottom-nav__label">{{ t(tab.labelKey) }}</span>
          </RouterLink>
        </li>
      </ul>
    </div>
  </nav>
</template>
