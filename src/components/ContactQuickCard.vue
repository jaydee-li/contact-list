<script setup>
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { formatLegalName } from '../utils/contactSearch.js'
import { buildCallLink, formatPhoneDisplay } from '../utils/phoneFormat.js'
import PhoneActionButtons from './PhoneActionButtons.vue'

/** @typedef {import('../types/models.js').Contact} Contact */
/** @typedef {import('../types/models.js').PhoneEntry} PhoneEntry */

const props = defineProps({
  /** @type {import('vue').PropType<Contact>} */
  contact: {
    type: Object,
    required: true,
  },
  defaultCountryCode: {
    type: String,
    default: '670',
  },
  dataTour: {
    type: String,
    default: undefined,
  },
})

const emit = defineEmits(['select'])

const { t } = useI18n()

const legalName = computed(() => formatLegalName(props.contact))

/** @type {import('vue').ComputedRef<PhoneEntry | null>} */
const primaryPhone = computed(() => {
  if (!Array.isArray(props.contact.phones)) return null
  return (
    props.contact.phones.find((entry) => Boolean(buildCallLink(entry, props.defaultCountryCode))) ??
    null
  )
})

const formattedPrimaryPhone = computed(() =>
  primaryPhone.value ? formatPhoneDisplay(primaryPhone.value, props.defaultCountryCode) : '',
)

/**
 * Emits `select` to open the Contact Detail modal for this contact.
 */
function openDetail() {
  emit('select', props.contact.id)
}
</script>

<template>
  <article class="contact-card" @click="openDetail">
    <div class="contact-card__header">
      <h2 class="contact-card__display-name">
        <button
          type="button"
          class="contact-card__title-btn"
          :aria-label="t('quickCard.openDetails', { name: contact.displayName })"
          @click.stop="openDetail"
        >
          {{ contact.displayName }}
        </button>
      </h2>
      <p v-if="legalName" class="contact-card__legal-name">{{ legalName }}</p>
    </div>

    <p v-if="formattedPrimaryPhone" class="contact-card__phone">
      {{ formattedPrimaryPhone }}
    </p>

    <div v-if="primaryPhone" class="contact-card__actions" :data-tour="dataTour || undefined">
      <PhoneActionButtons
        :phone="primaryPhone"
        :default-country-code="defaultCountryCode"
        :context-label="contact.displayName"
      />
    </div>
  </article>
</template>
