<script setup>
import { computed, ref, watch } from 'vue'
import { useDialogFocus } from '../composables/useDialogFocus.js'
import { useI18n } from '../composables/useI18n.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { formatLegalName, formatTagLabel, normalizeTagKey } from '../utils/contactSearch.js'
import { buildGpsLink, parseGpsCoordinates } from '../utils/gpsLink.js'
import { buildCallLink, buildMailtoLink, formatPhoneDisplay } from '../utils/phoneFormat.js'
import { buildContactsById, resolveEmergencyContacts } from '../utils/emergencyContactResolver.js'
import PhoneActionButtons from './PhoneActionButtons.vue'

/** @typedef {import('../types/models.js').Contact} Contact */

const props = defineProps({
  /** @type {import('vue').PropType<Contact | null>} */
  contact: {
    type: Object,
    default: null,
  },
  defaultCountryCode: {
    type: String,
    default: '670',
  },
})

const emit = defineEmits(['close', 'edit', 'deleted'])

const { t } = useI18n()
const contactsStore = useContactsStore()

const showDeleteConfirm = ref(false)
const isDeleting = ref(false)
const dialogRef = ref(null)

const legalName = computed(() => formatLegalName(props.contact))

/**
 * Formats an ISO date-of-birth string (YYYY-MM-DD) for human-readable display.
 * Returns '' for missing/invalid values.
 * @param {unknown} raw
 * @returns {string}
 */
function formatDateOfBirth(raw) {
  const value = String(raw ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return ''
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return ''
  }
  try {
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date)
  } catch {
    return value
  }
}

const dateOfBirthDisplay = computed(() => formatDateOfBirth(props.contact?.dateOfBirth))

const normalizedTags = computed(() => {
  if (!Array.isArray(props.contact?.tags)) return []
  return [...new Set(props.contact.tags.map(normalizeTagKey).filter(Boolean))]
})

/**
 * Formats and filters valid phone entries for display and action buttons.
 * @param {unknown} rawPhones
 */
function mapValidPhones(rawPhones) {
  if (!Array.isArray(rawPhones)) return []
  return rawPhones
    .filter((entry) => Boolean(buildCallLink(entry, props.defaultCountryCode)))
    .map((entry) => ({
      entry,
      display: formatPhoneDisplay(entry, props.defaultCountryCode),
      label: String(entry.label ?? '').trim(),
    }))
}

const validPhones = computed(() => mapValidPhones(props.contact?.phones))

const validEmails = computed(() => {
  if (!Array.isArray(props.contact?.emails)) return []
  return props.contact.emails
    .map((entry) => {
      const address = String(entry?.address ?? '').trim()
      const href = buildMailtoLink(address)
      return {
        id: entry?.id || address,
        address,
        label: String(entry?.label ?? '').trim(),
        href,
      }
    })
    .filter((item) => Boolean(item.href))
})

const trimmedAddress = computed(() => String(props.contact?.address ?? '').trim())
const parsedGps = computed(() => parseGpsCoordinates(props.contact?.gpsCoordinates))
const gpsHref = computed(() => buildGpsLink(props.contact?.gpsCoordinates))
const isGeoUri = computed(() => gpsHref.value.startsWith('geo:'))

const medicalNotes = computed(() => String(props.contact?.medicalNotes ?? '').trim())
const additionalNotes = computed(() => String(props.contact?.additionalNotes ?? '').trim())

const contactsById = computed(() => buildContactsById(contactsStore.contacts))

const emergencyContacts = computed(() => {
  if (!Array.isArray(props.contact?.emergencyContacts)) return []
  const resolvedEntries = resolveEmergencyContacts(
    props.contact.emergencyContacts,
    contactsById.value,
  )

  return resolvedEntries
    .map((ec, index) => {
      const name = String(ec?.name ?? '').trim()
      const relationship = String(ec?.relationship ?? '').trim()
      const emailAddress = String(ec?.email ?? '').trim()
      const emailHref = buildMailtoLink(emailAddress)
      const phones = mapValidPhones(ec?.phones)
      return {
        id: ec?.id || `ec-${index}`,
        name,
        relationship,
        emailAddress,
        emailHref,
        phones,
        isLinked: Boolean(ec?.isLinked),
        linkMissing: Boolean(ec?.linkMissing),
      }
    })
    .filter((ec) => ec.name || ec.relationship || ec.emailHref || ec.phones.length > 0)
})

const hasAnyExtraDetails = computed(() =>
  Boolean(
    dateOfBirthDisplay.value ||
    validPhones.value.length > 0 ||
    validEmails.value.length > 0 ||
    trimmedAddress.value ||
    gpsHref.value ||
    medicalNotes.value ||
    additionalNotes.value ||
    emergencyContacts.value.length > 0,
  ),
)

/**
 * Closes the detail modal unless a delete operation is in flight.
 */
function handleClose() {
  if (isDeleting.value) return
  showDeleteConfirm.value = false
  emit('close')
}

/**
 * Triggers edit navigation for the current contact.
 */
function handleEdit() {
  if (!props.contact) return
  emit('edit', props.contact.id)
}

/**
 * Permanently deletes the contact after inline confirmation.
 */
async function confirmDelete() {
  if (!props.contact || isDeleting.value) return
  isDeleting.value = true
  const targetId = props.contact.id
  try {
    await contactsStore.deleteContact(targetId)
    showDeleteConfirm.value = false
    emit('deleted', targetId)
    emit('close')
  } catch {
    // Error banner and state rollback are handled by useContactsStore
  } finally {
    isDeleting.value = false
  }
}

watch(
  () => props.contact?.id,
  () => {
    showDeleteConfirm.value = false
  },
)

useDialogFocus({
  isOpen: () => Boolean(props.contact),
  dialogRef,
  onClose: handleClose,
})
</script>

<template>
  <div
    v-if="contact"
    class="modal-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="detail-modal-title"
    @click.self="handleClose"
  >
    <div ref="dialogRef" class="modal-dialog">
      <!-- 1. Header & Tags -->
      <header class="modal-header">
        <div class="detail-header__titles">
          <h2 id="detail-modal-title" class="detail-header__display-name">
            {{ contact.displayName }}
          </h2>
          <p v-if="legalName" class="detail-header__legal-name">{{ legalName }}</p>
          <div v-if="normalizedTags.length > 0" class="row-wrap" style="margin-top: 0.25rem">
            <span v-for="tag in normalizedTags" :key="tag" class="tag-pill tag-pill--accent">
              {{ formatTagLabel(tag) }}
            </span>
          </div>
        </div>

        <button
          type="button"
          class="btn btn-icon btn-ghost"
          :aria-label="t('contactDetail.closeLabel')"
          @click="handleClose"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </header>

      <div class="modal-body">
        <p v-if="!hasAnyExtraDetails" class="field-hint">
          {{ t('contactDetail.noExtraDetails') }}
        </p>

        <!-- Personal Details -->
        <section
          v-if="dateOfBirthDisplay"
          class="detail-section"
          aria-labelledby="detail-personal-title"
        >
          <h3 id="detail-personal-title" class="detail-section__title">
            {{ t('contactDetail.personalDetailsTitle') }}
          </h3>
          <div class="detail-row">
            <div>
              <div class="detail-row__label">{{ t('contactDetail.dateOfBirthLabel') }}</div>
              <div class="detail-row__value">{{ dateOfBirthDisplay }}</div>
            </div>
          </div>
        </section>

        <!-- 2. Direct Contact (Phones & Emails) -->
        <section
          v-if="validPhones.length > 0 || validEmails.length > 0"
          class="detail-section"
          aria-labelledby="detail-direct-title"
        >
          <h3 id="detail-direct-title" class="detail-section__title">
            {{ t('contactDetail.directContactTitle') }}
          </h3>

          <div
            v-for="phoneItem in validPhones"
            :key="phoneItem.entry.id || phoneItem.display"
            class="detail-row"
          >
            <div>
              <div class="detail-row__value">{{ phoneItem.display }}</div>
              <div v-if="phoneItem.label" class="detail-row__label">{{ phoneItem.label }}</div>
            </div>
            <PhoneActionButtons
              :phone="phoneItem.entry"
              :default-country-code="defaultCountryCode"
              :context-label="`${contact.displayName} · ${phoneItem.display}`"
              compact
            />
          </div>

          <div v-for="emailItem in validEmails" :key="emailItem.id" class="detail-row">
            <div>
              <a :href="emailItem.href" class="detail-row__value detail-email-link">
                {{ emailItem.address }}
              </a>
              <div v-if="emailItem.label" class="detail-row__label">{{ emailItem.label }}</div>
            </div>
          </div>
        </section>

        <!-- 3. Location & GPS -->
        <section
          v-if="trimmedAddress || gpsHref"
          class="detail-section"
          aria-labelledby="detail-location-title"
        >
          <h3 id="detail-location-title" class="detail-section__title">
            {{ t('contactDetail.locationTitle') }}
          </h3>

          <p v-if="trimmedAddress" class="detail-address">{{ trimmedAddress }}</p>

          <a
            v-if="gpsHref && parsedGps"
            :href="gpsHref"
            :target="isGeoUri ? undefined : '_blank'"
            :rel="isGeoUri ? undefined : 'noopener noreferrer'"
            class="gps-link"
          >
            <span>{{ parsedGps.formatted }}</span>
            <span class="detail-row__label">({{ t('contactDetail.openMapHint') }})</span>
          </a>
        </section>

        <!-- 4. Medical & Additional Notes -->
        <section
          v-if="medicalNotes || additionalNotes"
          class="detail-section"
          aria-labelledby="detail-notes-title"
        >
          <h3 id="detail-notes-title" class="detail-section__title">
            {{
              medicalNotes
                ? t('contactDetail.medicalNotesTitle')
                : t('contactDetail.additionalNotesTitle')
            }}
          </h3>

          <div v-if="medicalNotes" class="medical-alert-card">
            <strong class="field-label" style="display: block; margin-bottom: 0.25rem">
              {{ t('contactDetail.medicalNotesTitle') }}
            </strong>
            {{ medicalNotes }}
          </div>

          <div v-if="additionalNotes" class="notes-card">
            <strong
              v-if="medicalNotes"
              class="field-label"
              style="display: block; margin-bottom: 0.25rem"
            >
              {{ t('contactDetail.additionalNotesTitle') }}
            </strong>
            {{ additionalNotes }}
          </div>
        </section>

        <!-- 5. Emergency Contacts -->
        <section
          v-if="emergencyContacts.length > 0"
          class="detail-section"
          aria-labelledby="detail-emergency-title"
        >
          <h3 id="detail-emergency-title" class="detail-section__title">
            {{ t('contactDetail.emergencyContactsTitle') }}
          </h3>

          <div v-for="ec in emergencyContacts" :key="ec.id" class="emergency-card">
            <div class="emergency-card__header">
              <span class="emergency-card__name">{{ ec.name || '—' }}</span>
              <span v-if="ec.relationship" class="badge tag-pill--accent">
                {{ ec.relationship }}
              </span>
            </div>

            <a v-if="ec.emailHref" :href="ec.emailHref" class="detail-email-link">
              {{ ec.emailAddress }}
            </a>

            <div
              v-for="ecPhone in ec.phones"
              :key="ecPhone.entry.id || ecPhone.display"
              class="detail-row"
            >
              <div>
                <div class="detail-row__value">{{ ecPhone.display }}</div>
                <div v-if="ecPhone.label" class="detail-row__label">{{ ecPhone.label }}</div>
              </div>
              <PhoneActionButtons
                :phone="ecPhone.entry"
                :default-country-code="defaultCountryCode"
                :context-label="`${ec.name} · ${ecPhone.display}`"
                compact
              />
            </div>
          </div>
        </section>

        <!-- Delete Confirmation Box -->
        <div
          v-if="showDeleteConfirm"
          class="confirm-box"
          role="group"
          aria-labelledby="contact-detail-delete-prompt"
        >
          <p id="contact-detail-delete-prompt" class="field-label">
            {{ t('contactDetail.deleteConfirmPrompt', { name: contact.displayName }) }}
          </p>
          <div class="row-wrap">
            <button
              type="button"
              class="btn btn-danger btn-sm"
              :disabled="isDeleting"
              @click="confirmDelete"
            >
              {{ t('contactDetail.deleteConfirmButton') }}
            </button>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              :disabled="isDeleting"
              @click="showDeleteConfirm = false"
            >
              {{ t('common.cancel') }}
            </button>
          </div>
        </div>
      </div>

      <footer class="modal-footer" data-tour="contact-detail-actions">
        <button
          type="button"
          class="btn btn-danger-outline"
          :disabled="isDeleting || showDeleteConfirm"
          @click="showDeleteConfirm = true"
        >
          {{ t('contactDetail.deleteButton') }}
        </button>
        <button type="button" class="btn btn-primary" :disabled="isDeleting" @click="handleEdit">
          {{ t('contactDetail.editButton') }}
        </button>
      </footer>
    </div>
  </div>
</template>
