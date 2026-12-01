<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { useTheme } from '../composables/useTheme.js'
import { formatTagLabel } from '../utils/contactSearch.js'
import {
  DEFAULT_SETTINGS,
  loadSettings,
  resetAllSettings,
  setDefaultCountryCode,
  setDefaultGroup,
} from '../services/settingsStorage.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { useUiStore } from '../stores/useUiStore.js'

const DRAFT_STORAGE_KEY = 'ocm_contact_draft'

const COUNTRY_CODE_OPTIONS = [
  { code: '670', label: 'Timor-Leste (+670)' },
  { code: '62', label: 'Indonesia (+62)' },
  { code: '61', label: 'Australia (+61)' },
  { code: '64', label: 'New Zealand (+64)' },
  { code: '65', label: 'Singapore (+65)' },
  { code: '63', label: 'Philippines (+63)' },
  { code: '60', label: 'Malaysia (+60)' },
  { code: '351', label: 'Portugal (+351)' },
  { code: '44', label: 'United Kingdom (+44)' },
  { code: '1', label: 'United States / Canada (+1)' },
]

const { locale, setLocale, resetLocale, t } = useI18n()
const { baseColor, colorMode, palette, setBaseColor, setColorMode, resetTheme } = useTheme()
const contactsStore = useContactsStore()
const tagsStore = useTagsStore()
const uiStore = useUiStore()

const initial = loadSettings()
const defaultGroup = ref(initial.defaultGroup)
const defaultCountryCode = ref(initial.defaultCountryCode)

const statusMessage = ref('')
const showWipeConfirm = ref(false)
const wipeConfirmText = ref('')
const isWiping = ref(false)

const activeColorPickerValue = computed(() => baseColor.value || palette.value['--bg-color'])
const canConfirmWipe = computed(() => wipeConfirmText.value.trim() === 'DELETE' && !isWiping.value)

/**
 * Handles locale switcher change.
 * @param {Event} event
 */
function handleLocaleChange(event) {
  const target = /** @type {HTMLSelectElement} */ (event.target)
  setLocale(target.value === 'tet' ? 'tet' : 'en')
  statusMessage.value = ''
}

/**
 * Handles default startup tag filter change.
 * @param {Event} event
 */
function handleDefaultGroupChange(event) {
  const target = /** @type {HTMLSelectElement} */ (event.target)
  defaultGroup.value = target.value
  setDefaultGroup(target.value)
  statusMessage.value = ''
}

/**
 * Handles default country code change.
 * @param {Event} event
 */
function handleCountryCodeChange(event) {
  const target = /** @type {HTMLSelectElement} */ (event.target)
  defaultCountryCode.value = target.value
  setDefaultCountryCode(target.value)
  statusMessage.value = ''
}

/**
 * Handles live color input changes from the single-color theme picker.
 * @param {Event} event
 */
function handleBaseColorInput(event) {
  const target = /** @type {HTMLInputElement} */ (event.target)
  setBaseColor(target.value)
  statusMessage.value = ''
}

/**
 * Clears `ocm_*` preferences in localStorage without touching IndexedDB contacts/tags.
 */
function handleResetSettings() {
  resetAllSettings()
  resetLocale()
  resetTheme()
  defaultGroup.value = DEFAULT_SETTINGS.defaultGroup
  defaultCountryCode.value = DEFAULT_SETTINGS.defaultCountryCode
  statusMessage.value = t('settings.resetSuccess')
}

/**
 * Opens step 2 confirmation for the permanent privacy wipe.
 */
function openWipeConfirm() {
  showWipeConfirm.value = true
  wipeConfirmText.value = ''
  statusMessage.value = ''
}

/**
 * Cancels the privacy wipe confirmation prompt.
 */
function cancelWipeConfirm() {
  showWipeConfirm.value = false
  wipeConfirmText.value = ''
}

/**
 * Wipes all IndexedDB contacts & tags and clears any sessionStorage contact form draft.
 */
async function confirmPrivacyWipe() {
  if (!canConfirmWipe.value) return
  isWiping.value = true
  try {
    await contactsStore.wipeAllContacts()
    await tagsStore.wipeAllTags()

    try {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY)
    } catch {
      // Ignore sessionStorage unavailability
    }

    uiStore.closeContactDetail()
    uiStore.startEditContact(null)
    uiStore.setSelectedTagFilter('')
    defaultGroup.value = ''
    setDefaultGroup('')

    showWipeConfirm.value = false
    wipeConfirmText.value = ''
    statusMessage.value = t('settings.wipeSuccess')
  } catch {
    // Error banner is displayed by the failing Pinia store action
  } finally {
    isWiping.value = false
  }
}

onMounted(() => {
  if (!tagsStore.hasLoaded) {
    tagsStore.loadTags().catch(() => {
      // Error banner is displayed by useTagsStore
    })
  }
})
</script>

<template>
  <section aria-labelledby="settings-view-title" class="stack">
    <header class="view-header">
      <div>
        <h1 id="settings-view-title" class="view-title">{{ t('views.settings.title') }}</h1>
        <p class="view-subtitle">{{ t('views.settings.subtitle') }}</p>
      </div>
    </header>

    <div v-if="statusMessage" class="badge badge--success" role="status" aria-live="polite">
      {{ statusMessage }}
    </div>

    <!-- 1. App Preferences (Language, Default Group, Default Country Code) -->
    <section class="form-section" aria-labelledby="settings-prefs-title">
      <h2 id="settings-prefs-title" class="form-section__title">
        {{ t('settings.preferencesTitle') }}
      </h2>

      <div class="settings-group">
        <div class="setting-row setting-row--split">
          <div class="field-group">
            <label for="settings-locale" class="field-label">
              {{ t('settings.languageLabel') }}
            </label>
            <p class="field-hint">{{ t('settings.languageHint') }}</p>
          </div>
          <select id="settings-locale" class="select" :value="locale" @change="handleLocaleChange">
            <option value="en">English (en)</option>
            <option value="tet">Tetun Dili (tet)</option>
          </select>
        </div>

        <div class="setting-row setting-row--split">
          <div class="field-group">
            <label for="settings-default-group" class="field-label">
              {{ t('settings.defaultGroupLabel') }}
            </label>
            <p class="field-hint">{{ t('settings.defaultGroupHint') }}</p>
          </div>
          <select
            id="settings-default-group"
            class="select"
            :value="defaultGroup"
            @change="handleDefaultGroupChange"
          >
            <option value="">{{ t('settings.allContactsOption') }}</option>
            <option v-for="tag in tagsStore.tags" :key="tag" :value="tag">
              {{ formatTagLabel(tag) }}
            </option>
          </select>
        </div>

        <div class="setting-row setting-row--split">
          <div class="field-group">
            <label for="settings-country-code" class="field-label">
              {{ t('settings.defaultCountryCodeLabel') }}
            </label>
            <p class="field-hint">{{ t('settings.defaultCountryCodeHint') }}</p>
          </div>
          <select
            id="settings-country-code"
            class="select"
            :value="defaultCountryCode"
            @change="handleCountryCodeChange"
          >
            <option v-for="item in COUNTRY_CODE_OPTIONS" :key="item.code" :value="item.code">
              {{ item.label }}
            </option>
          </select>
        </div>
      </div>
    </section>

    <!-- 2. Dynamic Single-Color Theme Picker & Live Preview -->
    <section class="form-section" aria-labelledby="settings-theme-title">
      <h2 id="settings-theme-title" class="form-section__title">
        {{ t('settings.themeTitle') }}
      </h2>

      <div class="settings-group">
        <div class="setting-row setting-row--split">
          <div class="field-group">
            <label for="settings-base-color" class="field-label">
              {{ t('settings.baseColorLabel') }}
            </label>
            <p class="field-hint">{{ t('settings.baseColorHint') }}</p>
          </div>

          <div class="theme-picker-controls">
            <input
              id="settings-base-color"
              type="color"
              class="color-swatch-input"
              :value="activeColorPickerValue"
              @input="handleBaseColorInput"
            />
            <span class="badge">{{ activeColorPickerValue }}</span>
            <button
              v-if="baseColor"
              type="button"
              class="btn btn-secondary btn-sm"
              @click="setBaseColor('')"
            >
              {{ t('settings.clearCustomColor') }}
            </button>
          </div>
        </div>

        <div class="setting-row setting-row--split">
          <div class="field-group">
            <span class="field-label">{{ t('settings.colorModeLabel') }}</span>
            <span v-if="baseColor" class="badge tag-pill--accent">
              {{ t('settings.customColorActive') }}
            </span>
          </div>
          <div class="row-wrap">
            <button
              type="button"
              class="btn btn-sm"
              :class="colorMode === 'dark' ? 'btn-primary' : 'btn-secondary'"
              :aria-pressed="colorMode === 'dark'"
              @click="setColorMode('dark')"
            >
              {{ t('settings.darkMode') }}
            </button>
            <button
              type="button"
              class="btn btn-sm"
              :class="colorMode === 'light' ? 'btn-primary' : 'btn-secondary'"
              :aria-pressed="colorMode === 'light'"
              @click="setColorMode('light')"
            >
              {{ t('settings.lightMode') }}
            </button>
          </div>
        </div>

        <div class="field-group">
          <span class="field-label">{{ t('settings.previewTitle') }}</span>
          <div class="theme-preview-card">
            <div class="theme-preview-card__surface">
              <div class="contact-card__display-name">{{ t('settings.previewDisplayName') }}</div>
              <div class="contact-card__legal-name">{{ t('settings.previewMutedText') }}</div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" tabindex="-1">
              {{ t('settings.previewAccentButton') }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. Reset App Settings (localStorage only) -->
    <section class="card stack-sm" aria-labelledby="settings-reset-title">
      <h2 id="settings-reset-title" class="form-section__title">
        {{ t('settings.resetSectionTitle') }}
      </h2>
      <p class="field-hint">{{ t('settings.resetSectionDescription') }}</p>
      <div class="row-wrap">
        <button type="button" class="btn btn-secondary" @click="handleResetSettings">
          {{ t('settings.resetButton') }}
        </button>
      </div>
    </section>

    <!-- 4. Delete All Local Data (Privacy Wipe: IndexedDB + sessionStorage) -->
    <section class="danger-zone" aria-labelledby="settings-wipe-title">
      <h2 id="settings-wipe-title" class="danger-zone__title">
        {{ t('settings.dangerZoneTitle') }}
      </h2>
      <p class="field-hint">{{ t('settings.dangerZoneDescription') }}</p>

      <div v-if="!showWipeConfirm" class="row-wrap">
        <button type="button" class="btn btn-danger" @click="openWipeConfirm">
          {{ t('settings.wipeStepOneButton') }}
        </button>
      </div>

      <div v-else class="confirm-box">
        <strong class="field-label">{{ t('settings.wipeConfirmTitle') }}</strong>
        <p class="field-hint">{{ t('settings.wipeConfirmPrompt') }}</p>
        <input
          v-model="wipeConfirmText"
          type="text"
          class="input"
          autocomplete="off"
          :placeholder="t('settings.wipeConfirmPlaceholder')"
          :aria-label="t('settings.wipeConfirmPlaceholder')"
        />
        <div class="row-wrap">
          <button
            type="button"
            class="btn btn-danger"
            :disabled="!canConfirmWipe"
            @click="confirmPrivacyWipe"
          >
            {{ t('settings.wipeConfirmButton') }}
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isWiping"
            @click="cancelWipeConfirm"
          >
            {{ t('common.cancel') }}
          </button>
        </div>
      </div>
    </section>
  </section>
</template>
