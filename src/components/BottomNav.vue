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
 * @property {boolean} [isPrimary]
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
    isPrimary: true,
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
  <nav class="bottom-nav" :aria-label="t('nav.ariaLabel')">
    <div class="app-container">
      <ul class="bottom-nav__list">
        <li v-for="tab in tabs" :key="tab.id" class="bottom-nav__item">
          <RouterLink
            :to="tab.to"
            class="bottom-nav__btn"
            :class="{
              'bottom-nav__btn--active': isTabActive(tab),
              'bottom-nav__btn--primary': tab.isPrimary,
            }"
            :aria-current="isTabActive(tab) ? 'page' : undefined"
          >
            <span class="bottom-nav__icon" aria-hidden="true">
              <!-- Home -->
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
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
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

              <!-- Add Contact (Center Primary Action) -->
              <svg
                v-else-if="tab.id === 'add'"
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                stroke-width="2.25"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M12 5v14" />
                <path d="M5 12h14" />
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
