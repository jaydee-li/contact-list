<script setup>
import { computed, onMounted, ref } from 'vue'
import pkg from '../../package.json'
import { useI18n } from '../composables/useI18n.js'
import { useTheme } from '../composables/useTheme.js'
import { formatTagLabel } from '../utils/contactSearch.js'
import {
  DEFAULT_SETTINGS,
  loadCustomCountryCodes,
  loadSettings,
  resetAllSettings,
  saveCustomCountryCode,
  setDefaultCountryCode,
  setDefaultGroup,
} from '../services/settingsStorage.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { useUiStore } from '../stores/useUiStore.js'
import {
  CUSTOM_COUNTRY_CODE_VALUE,
  buildCountryCodeOptions,
  isPresetCountryCode,
  normalizeCountryCode,
  sanitizeCountryCodeInput,
} from '../utils/phoneFormat.js'
import { clearContactDraft } from '../composables/useDraftContact.js'
import { usePwaInstall } from '../composables/usePwaInstall.js'

const { locale, setLocale, resetLocale, t } = useI18n()
const { baseColor, colorMode, palette, setBaseColor, setColorMode, resetTheme } = useTheme()
const contactsStore = useContactsStore()
const tagsStore = useTagsStore()
const uiStore = useUiStore()
const { isStandalone, isIos, promptInstall } = usePwaInstall()

const appVersion = pkg.version

const initial = loadSettings()
const defaultGroup = ref(initial.defaultGroup)
const defaultCountryCode = ref(initial.defaultCountryCode)
const savedCustomCountryCodes = ref(loadCustomCountryCodes())
const isCustomCountryCodeSelected = ref(false)
const customCountryCodeDraft = ref('')

const statusMessage = ref('')
const showWipeConfirm = ref(false)
const wipeConfirmText = ref('')
const isWiping = ref(false)
const installUnavailable = ref(false)

const activeColorPickerValue = computed(() => baseColor.value || palette.value['--bg-color'])
const canConfirmWipe = computed(() => wipeConfirmText.value.trim() === 'DELETE' && !isWiping.value)
const countryCodeOptions = computed(() =>
  buildCountryCodeOptions(savedCustomCountryCodes.value, defaultCountryCode.value),
)
const countryCodeSelectValue = computed(() =>
  isCustomCountryCodeSelected.value ? CUSTOM_COUNTRY_CODE_VALUE : defaultCountryCode.value,
)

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
  const value = target.value
  if (value === CUSTOM_COUNTRY_CODE_VALUE) {
    isCustomCountryCodeSelected.value = true
    customCountryCodeDraft.value = isPresetCountryCode(defaultCountryCode.value)
      ? ''
      : sanitizeCountryCodeInput(defaultCountryCode.value)
    statusMessage.value = ''
    return
  }

  isCustomCountryCodeSelected.value = false
  customCountryCodeDraft.value = ''
  defaultCountryCode.value = normalizeCountryCode(value, DEFAULT_SETTINGS.defaultCountryCode)
  setDefaultCountryCode(defaultCountryCode.value)
  statusMessage.value = ''
}

/**
 * Handles typing in the custom default country code input.
 * @param {Event} event
 */
function handleCustomCountryCodeInput(event) {
  const target = /** @type {HTMLInputElement} */ (event.target)
  customCountryCodeDraft.value = sanitizeCountryCodeInput(target.value)
  statusMessage.value = ''
}

/**
 * Persists a valid custom country code and keeps it available in dropdowns.
 */
function commitCustomCountryCode() {
  const sanitized = sanitizeCountryCodeInput(customCountryCodeDraft.value)
  if (!sanitized) {
    isCustomCountryCodeSelected.value = !isPresetCountryCode(defaultCountryCode.value)
    customCountryCodeDraft.value = isCustomCountryCodeSelected.value
      ? sanitizeCountryCodeInput(defaultCountryCode.value)
      : ''
    return
  }
  saveCustomCountryCode(sanitized)
  savedCustomCountryCodes.value = loadCustomCountryCodes()
  defaultCountryCode.value = sanitized
  setDefaultCountryCode(sanitized)
  isCustomCountryCodeSelected.value = !isPresetCountryCode(sanitized)
  if (!isCustomCountryCodeSelected.value) customCountryCodeDraft.value = ''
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

async function handleInstallApp() {
  installUnavailable.value = false
  const result = await promptInstall()
  if (result?.outcome === 'unavailable') {
    installUnavailable.value = true
  }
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
  isCustomCountryCodeSelected.value = false
  customCountryCodeDraft.value = ''
  savedCustomCountryCodes.value = loadCustomCountryCodes()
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
    clearContactDraft()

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
      <span class="badge badge--muted app-version" aria-label="App version"
        >App Version {{ appVersion }}</span
      >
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
          <div class="settings-country-code-control">
            <select
              id="settings-country-code"
              class="select"
              :value="countryCodeSelectValue"
              @change="handleCountryCodeChange"
            >
              <option v-for="item in countryCodeOptions" :key="item.code" :value="item.code">
                {{ item.label }}
              </option>
              <option :value="CUSTOM_COUNTRY_CODE_VALUE">
                {{ t('settings.customCountryCodeOption') }}
              </option>
            </select>

            <div v-if="isCustomCountryCodeSelected" class="field-group settings-custom-code-field">
              <label for="settings-country-code-custom" class="field-label">
                {{ t('settings.customCountryCodeLabel') }}
              </label>
              <input
                id="settings-country-code-custom"
                :value="customCountryCodeDraft"
                type="text"
                inputmode="numeric"
                class="input"
                :placeholder="t('settings.customCountryCodePlaceholder')"
                @input="handleCustomCountryCodeInput"
                @blur="commitCustomCountryCode"
              />
            </div>
          </div>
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

    <!-- 3. Install App (shown only when not installed) -->
    <section
      v-if="!isStandalone"
      class="card stack-sm"
      aria-labelledby="settings-install-title"
    >
      <h2 id="settings-install-title" class="form-section__title">
        {{ t('pwa.install.title') }}
      </h2>
      <p class="field-hint">
        {{ isIos ? t('pwa.install.iosMessage') : t('pwa.install.message') }}
      </p>

      <template v-if="isIos">
        <ol class="install-steps">
          <li>{{ t('pwa.ios.step1') }}</li>
          <li>{{ t('pwa.ios.step2') }}</li>
          <li>{{ t('pwa.ios.step3') }}</li>
        </ol>
        <p class="field-hint">{{ t('pwa.ios.note') }}</p>
      </template>

      <template v-else>
        <div class="row-wrap">
          <button type="button" class="btn btn-primary" @click="handleInstallApp">
            {{ t('pwa.install.install') }}
          </button>
        </div>
        <p v-if="installUnavailable" class="field-hint">
          {{ t('settings.installUnavailableHint') }}
        </p>
      </template>
    </section>

    <!-- 4. Reset App Settings (localStorage only) -->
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

    <!-- 5. Delete All Local Data (Privacy Wipe: IndexedDB + sessionStorage) -->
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
