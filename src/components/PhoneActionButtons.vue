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
})

const { t } = useI18n()

const callHref = computed(() => buildCallLink(props.phone, props.defaultCountryCode))
const smsHref = computed(() => buildSmsLink(props.phone, props.defaultCountryCode))
const whatsAppHref = computed(() => buildWhatsAppLink(props.phone, props.defaultCountryCode))
const hasAnyAction = computed(() => Boolean(callHref.value || smsHref.value || whatsAppHref.value))
</script>

<template>
  <div v-if="hasAnyAction" class="phone-action-buttons" :class="{ 'phone-action-buttons--compact': compact }">
    <a v-if="callHref" :href="callHref" class="quick-action-btn" @click.stop>
      {{ t('quickCard.call') }}
    </a>
    <a v-if="smsHref" :href="smsHref" class="quick-action-btn" @click.stop>
      {{ t('quickCard.sms') }}
    </a>
    <a
      v-if="whatsAppHref"
      :href="whatsAppHref"
      target="_blank"
      rel="noopener noreferrer"
      class="quick-action-btn"
      @click.stop
    >
      {{ t('quickCard.whatsapp') }}
    </a>
  </div>
</template>
