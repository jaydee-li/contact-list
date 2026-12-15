<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { loadCustomCountryCodes, saveCustomCountryCode } from '../services/settingsStorage.js'
import {
  CUSTOM_COUNTRY_CODE_VALUE,
  buildCountryCodeOptions,
  isPresetCountryCode,
  normalizeCountryCode,
  sanitizeCountryCodeInput,
} from '../utils/phoneFormat.js'

const props = defineProps({
  entryId: {
    type: String,
    required: true,
  },
  defaultCountryCode: {
    type: String,
    default: '670',
  },
})

const emit = defineEmits(['remove'])

const countryCode = defineModel('countryCode', { type: String, default: '670' })
const number = defineModel('number', { type: String, default: '' })
const label = defineModel('label', { type: String, default: '' })

const { t } = useI18n()

const savedCustomCodes = ref(loadCustomCountryCodes())
const customCodeDraft = ref('')
const isCustomSelected = ref(false)

const normalizedCurrentCode = computed(() =>
  normalizeCountryCode(countryCode.value, props.defaultCountryCode),
)

const countryOptions = computed(() =>
  buildCountryCodeOptions(savedCustomCodes.value, normalizedCurrentCode.value),
)

const selectValue = computed(() =>
  isCustomSelected.value ? CUSTOM_COUNTRY_CODE_VALUE : normalizedCurrentCode.value,
)

watch(
  normalizedCurrentCode,
  (code) => {
    if (!isCustomSelected.value) {
      customCodeDraft.value = isPresetCountryCode(code) ? '' : code
    } else if (!customCodeDraft.value) {
      customCodeDraft.value = code
    }
  },
  { immediate: true },
)

function refreshSavedCustomCodes() {
  savedCustomCodes.value = loadCustomCountryCodes()
}

function handleCountryCodeChange(event) {
  const target = /** @type {HTMLSelectElement} */ (event.target)
  const value = target.value
  if (value === CUSTOM_COUNTRY_CODE_VALUE) {
    isCustomSelected.value = true
    customCodeDraft.value = isPresetCountryCode(normalizedCurrentCode.value)
      ? ''
      : normalizedCurrentCode.value
    return
  }
  isCustomSelected.value = false
  customCodeDraft.value = ''
  countryCode.value = normalizeCountryCode(value, props.defaultCountryCode)
}

function handleCustomCodeInput(event) {
  const target = /** @type {HTMLInputElement} */ (event.target)
  const sanitized = sanitizeCountryCodeInput(target.value)
  customCodeDraft.value = sanitized
  if (sanitized) {
    countryCode.value = sanitized
  }
}

function commitCustomCode() {
  const sanitized = sanitizeCountryCodeInput(customCodeDraft.value)
  if (!sanitized) {
    // No valid custom code entered: revert to the current/normalized code.
    isCustomSelected.value = !isPresetCountryCode(normalizedCurrentCode.value)
    customCodeDraft.value = isCustomSelected.value ? normalizedCurrentCode.value : ''
    return
  }
  countryCode.value = sanitized
  saveCustomCountryCode(sanitized)
  refreshSavedCustomCodes()
  // Stay in custom mode if the code is not a preset so the input remains visible/editable.
  isCustomSelected.value = !isPresetCountryCode(sanitized)
  if (!isCustomSelected.value) customCodeDraft.value = ''
}
</script>

<template>
  <div class="phone-input-row" :class="{ 'phone-input-row--custom-cc': isCustomSelected }">
    <div class="field-group">
      <label :for="`phone-cc-${entryId}`" class="field-label">
        {{ t('contactForm.countryCodeLabel') }}
      </label>
      <select
        :id="`phone-cc-${entryId}`"
        class="select"
        :value="selectValue"
        @change="handleCountryCodeChange"
      >
        <option v-for="opt in countryOptions" :key="opt.code" :value="opt.code">
          {{ opt.label }}
        </option>
        <option :value="CUSTOM_COUNTRY_CODE_VALUE">
          {{ t('contactForm.customCountryCodeOption') }}
        </option>
      </select>
    </div>

    <div v-if="isCustomSelected" class="field-group">
      <label :for="`phone-cc-custom-${entryId}`" class="field-label">
        {{ t('contactForm.customCountryCodeLabel') }}
      </label>
      <input
        :id="`phone-cc-custom-${entryId}`"
        :value="customCodeDraft"
        type="text"
        inputmode="numeric"
        class="input"
        :placeholder="t('contactForm.customCountryCodePlaceholder')"
        @input="handleCustomCodeInput"
        @blur="commitCustomCode"
      />
    </div>

    <div class="field-group">
      <label :for="`phone-number-${entryId}`" class="field-label">
        {{ t('contactForm.phoneNumberLabel') }}
      </label>
      <input
        :id="`phone-number-${entryId}`"
        v-model="number"
        type="tel"
        class="input"
        :placeholder="t('contactForm.phoneNumberPlaceholder')"
      />
    </div>

    <div class="field-group">
      <label :for="`phone-label-${entryId}`" class="field-label">
        {{ t('contactForm.entryLabel') }}
      </label>
      <input
        :id="`phone-label-${entryId}`"
        v-model="label"
        type="text"
        class="input"
        :placeholder="t('contactForm.phoneLabelPlaceholder')"
      />
    </div>

    <button type="button" class="btn btn-danger-outline btn-sm" @click="emit('remove')">
      {{ t('contactForm.removeButton') }}
    </button>
  </div>
</template>
