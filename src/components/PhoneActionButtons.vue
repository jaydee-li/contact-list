<script setup>
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { buildCallLink, buildSmsLink, buildWhatsAppLink } from '../utils/phoneFormat.js'

/** @typedef {import('../types/models.js').PhoneEntry} PhoneEntry */

const props = defineProps({
  /** @type {import('vue').PropType<Partial<PhoneEntry> | null | undefined>} */
  phone: {
    type: Object,
    default: null,
  },
  defaultCountryCode: {
    type: String,
    default: '670',
  },
  compact: {
    type: Boolean,
    default: false,
  },
  /** Optional context appended to action `aria-label` values (e.g., contact name). */
  contextLabel: {
    type: String,
    default: '',
  },
})

const { t } = useI18n()

const callHref = computed(() => buildCallLink(props.phone, props.defaultCountryCode))
const smsHref = computed(() => buildSmsLink(props.phone, props.defaultCountryCode))
const whatsAppHref = computed(() => buildWhatsAppLink(props.phone, props.defaultCountryCode))
const hasAnyAction = computed(() => Boolean(callHref.value || smsHref.value || whatsAppHref.value))

/**
 * Builds an accessible link label starting with the visible action text.
 * @param {'quickCard.call' | 'quickCard.sms' | 'quickCard.whatsapp'} labelKey
 * @returns {string}
 */
function buildActionAriaLabel(labelKey) {
  const label = t(labelKey)
  const context = props.contextLabel.trim()
  return context ? `${label} — ${context}` : label
}

const callAriaLabel = computed(() => buildActionAriaLabel('quickCard.call'))
const smsAriaLabel = computed(() => buildActionAriaLabel('quickCard.sms'))
const whatsAppAriaLabel = computed(() => buildActionAriaLabel('quickCard.whatsapp'))
</script>

<template>
  <div
    v-if="hasAnyAction"
    class="phone-action-buttons"
    :class="{ 'phone-action-buttons--compact': compact }"
  >
    <a
      v-if="callHref"
      :href="callHref"
      :aria-label="callAriaLabel"
      class="quick-action-btn"
      @click.stop
    >
      {{ t('quickCard.call') }}
    </a>
    <a
      v-if="smsHref"
      :href="smsHref"
      :aria-label="smsAriaLabel"
      class="quick-action-btn"
      @click.stop
    >
      {{ t('quickCard.sms') }}
    </a>
    <a
      v-if="whatsAppHref"
      :href="whatsAppHref"
      :aria-label="whatsAppAriaLabel"
      target="_blank"
      rel="noopener noreferrer"
      class="quick-action-btn"
      @click.stop
    >
      {{ t('quickCard.whatsapp') }}
    </a>
  </div>
</template>
