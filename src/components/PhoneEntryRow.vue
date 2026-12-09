<script setup>
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { COUNTRY_CODE_OPTIONS, normalizeCountryCode } from '../utils/phoneFormat.js'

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

const countryOptions = computed(() => {
  const normalized = normalizeCountryCode(countryCode.value, props.defaultCountryCode)
  const exists = COUNTRY_CODE_OPTIONS.some((opt) => opt.code === normalized)
  if (exists || !normalized) {
    return COUNTRY_CODE_OPTIONS
  }
  return [{ code: normalized, label: `+${normalized}` }, ...COUNTRY_CODE_OPTIONS]
})
</script>

<template>
  <div class="phone-input-row">
    <div class="field-group">
      <label :for="`phone-cc-${entryId}`" class="field-label">
        {{ t('contactForm.countryCodeLabel') }}
      </label>
      <select :id="`phone-cc-${entryId}`" v-model="countryCode" class="select">
        <option v-for="opt in countryOptions" :key="opt.code" :value="opt.code">
          {{ opt.label }}
        </option>
      </select>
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
