<script>
import { ref as moduleRef } from 'vue'

// Session-only in-memory flag (resets on reload; never persisted to localStorage).
const emptyOnboardingSkipped = moduleRef(false)
</script>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import ContactDetailModal from '../components/ContactDetailModal.vue'
import ContactQuickCard from '../components/ContactQuickCard.vue'
import ScrollToTopButton from '../components/ScrollToTopButton.vue'
import { useFirstRunTour } from '../composables/useFirstRunTour.js'
import { useI18n } from '../composables/useI18n.js'
import { useTutorial } from '../composables/useTutorial.js'
import { loadSettings } from '../services/settingsStorage.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { useUiStore } from '../stores/useUiStore.js'
import {
  UNTAGGED_FILTER,
  filterContacts,
  formatTagLabel,
  normalizeTagKey,
} from '../utils/contactSearch.js'
import { buildContactsById } from '../utils/emergencyContactResolver.js'
import { buildCallLink } from '../utils/phoneFormat.js'

const router = useRouter()
const { t } = useI18n()
const contactsStore = useContactsStore()
const tagsStore = useTagsStore()
const uiStore = useUiStore()
const { startTutorial, isRunning } = useTutorial()
const { isStartingTour } = useFirstRunTour()

const defaultCountryCode = ref(loadSettings().defaultCountryCode)
const isStartingOnboardingTour = ref(false)
const onboardingDisabled = computed(
  () => isRunning.value || isStartingTour.value || isStartingOnboardingTour.value,
)

const tagStats = computed(() => {
  const counts = new Map()
  let untagged = 0

  for (const contact of contactsStore.contacts) {
    const tags = Array.isArray(contact.tags)
      ? contact.tags.map(normalizeTagKey).filter(Boolean)
      : []

    if (tags.length === 0) {
      untagged += 1
      continue
    }

    for (const tag of new Set(tags)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }

  return { counts, untagged }
})

const contactsById = computed(() => buildContactsById(contactsStore.contacts))

const filteredContacts = computed(() => {
  const matched = filterContacts(
    contactsStore.contacts,
    uiStore.searchQuery,
    uiStore.selectedTagFilter,
    { contactsById: contactsById.value },
  )
  return matched
    .slice()
    .sort((a, b) => a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }))
})

const firstContactWithPhoneId = computed(() => {
  const match = filteredContacts.value.find(
    (contact) =>
      Array.isArray(contact.phones) &&
      contact.phones.some((entry) => Boolean(buildCallLink(entry, defaultCountryCode.value))),
  )
  return match?.id ?? null
})

const hasActiveFilters = computed(() =>
  Boolean(uiStore.searchQuery.trim() || uiStore.selectedTagFilter),
)

const selectedContact = computed(() => {
  if (!uiStore.selectedContactId) return null
  return contactsStore.contacts.find((c) => c.id === uiStore.selectedContactId) ?? null
})

/**
 * Returns the number of contacts assigned to a given normalized tag.
 * @param {string} tag
 * @returns {number}
 */
function getTagCount(tag) {
  return tagStats.value.counts.get(tag) ?? 0
}

/**
 * Clears the universal search query input.
 */
function clearSearch() {
  uiStore.searchQuery = ''
}

/**
 * Clears both the search query and active tag filter.
 */
function clearAllFilters() {
  uiStore.searchQuery = ''
  uiStore.setSelectedTagFilter('')
}

/**
 * Opens the Contact Detail modal for the clicked card.
 * @param {string} contactId
 */
function handleSelectContact(contactId) {
  uiStore.openContactDetail(contactId)
}

/**
 * Closes the detail modal and navigates to the Edit Contact view.
 * @param {string} contactId
 */
function handleEditContact(contactId) {
  uiStore.closeContactDetail()
  uiStore.startEditContact(contactId)
  router.push({ name: 'edit-contact', params: { id: contactId } })
}

/**
 * Navigates directly to the target screen and launches its onboarding tour.
 * @param {'add' | 'transfer'} routeName
 * @param {'add-contact' | 'import-data'} tourId
 */
async function startOnboardingTour(routeName, tourId) {
  if (onboardingDisabled.value) return
  isStartingOnboardingTour.value = true
  try {
    if (router.currentRoute.value.name !== routeName) {
      try {
        await router.push({ name: routeName })
      } catch {
        // Ignore duplicate navigation errors and proceed.
      }
      await nextTick()
    }
    await startTutorial(tourId)
  } finally {
    isStartingOnboardingTour.value = false
  }
}

/**
 * Hides the empty-state onboarding buttons for the current session only.
 */
function skipEmptyOnboarding() {
  if (onboardingDisabled.value) return
  emptyOnboardingSkipped.value = true
}

onMounted(async () => {
  defaultCountryCode.value = loadSettings().defaultCountryCode

  const tasks = []
  if (!tagsStore.hasLoaded) {
    tasks.push(
      tagsStore.loadTags().catch(() => {
        // Error banner handled by useTagsStore
      }),
    )
  }
  if (!contactsStore.hasLoaded) {
    tasks.push(
      contactsStore.loadContacts().catch(() => {
        // Error banner handled by useContactsStore
      }),
    )
  }

  await Promise.all(tasks)

  // Validate startup defaultGroup filter against existing official tags
  const activeTag = uiStore.selectedTagFilter
  if (
    activeTag &&
    activeTag !== UNTAGGED_FILTER &&
    !tagsStore.tags.includes(normalizeTagKey(activeTag))
  ) {
    uiStore.setSelectedTagFilter('')
  }
})
</script>

<template>
  <section aria-labelledby="home-view-title">
    <header class="view-header">
      <div>
        <h1 id="home-view-title" class="view-title">{{ t('views.home.title') }}</h1>
        <p class="view-subtitle">{{ t('views.home.subtitle') }}</p>
      </div>
    </header>

    <!-- Universal Search + Tag Filter Dropdown (AND Logic) -->
    <div data-tour="home-filters">
      <div class="filter-bar">
        <div class="search-input-wrap">
          <label for="home-search-input" class="sr-only">{{ t('home.searchLabel') }}</label>
          <input
            id="home-search-input"
            data-tour="home-search"
            v-model="uiStore.searchQuery"
            type="search"
            class="input"
            :placeholder="t('home.searchPlaceholder')"
          />
          <button
            v-if="uiStore.searchQuery"
            type="button"
            class="search-clear-btn"
            :aria-label="t('home.clearSearchLabel')"
            @click="clearSearch"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <div>
          <label for="home-tag-filter" class="sr-only">{{ t('home.tagFilterLabel') }}</label>
          <select
            id="home-tag-filter"
            data-tour="home-tag-filter"
            :value="uiStore.selectedTagFilter"
            class="select"
            @change="uiStore.setSelectedTagFilter($event.target.value)"
          >
            <option value="">
              {{ t('home.allContactsOption', { count: contactsStore.contacts.length }) }}
            </option>
            <option v-for="tag in tagsStore.tags" :key="tag" :value="tag">
              {{ formatTagLabel(tag) }} ({{ getTagCount(tag) }})
            </option>
            <option :value="UNTAGGED_FILTER">
              {{ t('tags.untaggedLabel') }} ({{ tagStats.untagged }})
            </option>
          </select>
        </div>
      </div>
    </div>

    <!-- Results Count & Clear Filters -->
    <div v-if="contactsStore.contacts.length > 0" class="results-meta" data-tour="home-results">
      <span>
        {{
          t('home.resultsCount', {
            shown: filteredContacts.length,
            total: contactsStore.contacts.length,
          })
        }}
      </span>
      <button
        v-if="hasActiveFilters"
        type="button"
        class="btn btn-ghost btn-sm"
        @click="clearAllFilters"
      >
        {{ t('home.clearFilters') }}
      </button>
    </div>

    <!-- Loading State -->
    <div v-if="contactsStore.isLoading && !contactsStore.hasLoaded" class="empty-state">
      <p class="field-hint">{{ t('home.loading') }}</p>
    </div>

    <!-- Empty Directory State -->
    <div
      v-else-if="contactsStore.contacts.length === 0"
      class="empty-state stack-sm"
      data-tour="home-empty-state"
    >
      <p class="empty-state__title">{{ t('home.emptyDirectoryTitle') }}</p>
      <p class="field-hint">{{ t('home.emptyDirectoryDescription') }}</p>
      <div>
        <RouterLink :to="{ name: 'add' }" class="btn btn-primary">
          {{ t('home.addFirstContact') }}
        </RouterLink>
      </div>

      <div v-if="!emptyOnboardingSkipped" class="empty-onboarding stack-sm">
        <p class="field-label">{{ t('home.emptyOnboarding.title') }}</p>
        <div class="row-wrap empty-onboarding__actions">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :disabled="onboardingDisabled"
            @click="startOnboardingTour('add', 'add-contact')"
          >
            {{ t('home.emptyOnboarding.tourAddFirst') }}
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :disabled="onboardingDisabled"
            @click="startOnboardingTour('transfer', 'import-data')"
          >
            {{ t('home.emptyOnboarding.tourImport') }}
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            :disabled="onboardingDisabled"
            @click="skipEmptyOnboarding"
          >
            {{ t('home.emptyOnboarding.skip') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Empty Filtered Results State -->
    <div v-else-if="filteredContacts.length === 0" class="empty-state stack-sm">
      <p class="empty-state__title">{{ t('home.emptyFilteredTitle') }}</p>
      <p class="field-hint">{{ t('home.emptyFilteredDescription') }}</p>
      <div>
        <button type="button" class="btn btn-secondary" @click="clearAllFilters">
          {{ t('home.clearFilters') }}
        </button>
      </div>
    </div>

    <!-- Responsive 1-col / 2-col Contacts Grid -->
    <div v-else class="contacts-grid" data-tour="home-results-grid">
      <ContactQuickCard
        v-for="contact in filteredContacts"
        :key="contact.id"
        :contact="contact"
        :default-country-code="defaultCountryCode"
        :data-tour="contact.id === firstContactWithPhoneId ? 'quick-card-actions' : undefined"
        @select="handleSelectContact"
      />
    </div>

    <!-- Contact Detail Modal -->
    <ContactDetailModal
      v-if="selectedContact"
      :contact="selectedContact"
      :default-country-code="defaultCountryCode"
      @close="uiStore.closeContactDetail()"
      @edit="handleEditContact"
    />

    <ScrollToTopButton />
  </section>
</template>

<style scoped>
.empty-onboarding {
  margin-top: var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px solid var(--border-color);
  align-items: center;
}

.empty-onboarding__actions {
  justify-content: center;
}
</style>
