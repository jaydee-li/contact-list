<script setup>
import { computed, nextTick, onMounted, ref, toRaw, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import MapPickerModal from '../components/MapPickerModal.vue'
import PhoneEntryRow from '../components/PhoneEntryRow.vue'
import { useDraftContact } from '../composables/useDraftContact.js'
import { useI18n } from '../composables/useI18n.js'
import { useOnlineStatus } from '../composables/useOnlineStatus.js'
import { normalizeContactRecord } from '../services/contactStorage.js'
import { loadSettings } from '../services/settingsStorage.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { useUiStore } from '../stores/useUiStore.js'
import { formatTagLabel, normalizeTagKey } from '../utils/contactSearch.js'
import { parseGpsCoordinates } from '../utils/gpsLink.js'
import { normalizeCountryCode } from '../utils/phoneFormat.js'
import { generateUuidV7 } from '../utils/uuid.js'

/** @typedef {import('../types/models.js').Contact} Contact */
/** @typedef {import('../types/models.js').PhoneEntry} PhoneEntry */

const props = defineProps({
  id: {
    type: String,
    default: '',
  },
})

const router = useRouter()
const { t } = useI18n()
const { isOnline } = useOnlineStatus()
const {
  createEmptyPhoneEntry,
  createEmptyEmailEntry,
  createEmptyEmergencyContact,
  createEmptyContactForm,
  loadDraft,
  saveDraft,
  clearDraft,
} = useDraftContact()

const contactsStore = useContactsStore()
const tagsStore = useTagsStore()
const uiStore = useUiStore()

const isEditing = computed(() => Boolean(props.id))

/** @type {import('vue').Ref<Contact>} */
const form = ref(createEmptyContactForm())
const defaultCountryCode = ref(loadSettings().defaultCountryCode)

const displayNameInputRef = ref(null)
const displayNameError = ref('')
const draftRestored = ref(false)
const contactNotFound = ref(false)
const isSubmitting = ref(false)
const isMapPickerOpen = ref(false)
const isHydrating = ref(true)

const parsedGps = computed(() => parseGpsCoordinates(form.value.gpsCoordinates))
const hasRawGpsText = computed(() => Boolean(form.value.gpsCoordinates.trim()))
const todayIso = new Date().toISOString().slice(0, 10)

/**
 * Loads tags/contacts as needed and initializes form state from session draft or stored contact.
 */
/**
 * Ensures phone/email/emergency sections always show at least one entry in the UI.
 * Blank rows are filtered out by `buildSavePayload()` on save.
 * @param {Contact} target
 */
function ensureMinimumEntries(target) {
  if (!Array.isArray(target.phones) || target.phones.length === 0) {
    target.phones = [createEmptyPhoneEntry(defaultCountryCode.value)]
  }
  if (!Array.isArray(target.emails) || target.emails.length === 0) {
    target.emails = [createEmptyEmailEntry()]
  }
  if (!Array.isArray(target.emergencyContacts) || target.emergencyContacts.length === 0) {
    target.emergencyContacts = [createEmptyEmergencyContact(defaultCountryCode.value)]
  }
}

async function initFormState() {
  isHydrating.value = true
  displayNameError.value = ''
  draftRestored.value = false
  contactNotFound.value = false
  defaultCountryCode.value = loadSettings().defaultCountryCode

  try {
    if (!tagsStore.hasLoaded) {
      await tagsStore.loadTags().catch(() => {
        // Error banner handled by useTagsStore
      })
    }

    const draft = loadDraft()

    if (!isEditing.value) {
      uiStore.startEditContact(null)
      if (draft && draft.mode === 'create') {
        form.value = draft.formData
        draftRestored.value = true
      } else {
        form.value = createEmptyContactForm(defaultCountryCode.value)
      }
      ensureMinimumEntries(form.value)
      return
    }

    if (!contactsStore.hasLoaded) {
      await contactsStore.loadContacts().catch(() => {
        // Error banner handled by useContactsStore
      })
    }

    const existing = contactsStore.contacts.find((item) => item.id === props.id)
    if (draft && draft.mode === 'edit' && draft.editingContactId === props.id) {
      form.value = draft.formData
      draftRestored.value = true
    } else if (existing) {
      form.value = normalizeContactRecord(structuredClone(toRaw(existing)))
    } else {
      contactNotFound.value = true
      form.value = createEmptyContactForm(defaultCountryCode.value)
    }
    ensureMinimumEntries(form.value)
  } finally {
    await nextTick()
    isHydrating.value = false
  }
}

/**
 * Adds a new phone entry to the primary contact using the default country code.
 */
function addPhone() {
  form.value.phones.push(createEmptyPhoneEntry(defaultCountryCode.value))
}

/**
 * Removes a primary phone entry at `index`. Keeps at least one empty row visible.
 * @param {number} index
 */
function removePhone(index) {
  form.value.phones.splice(index, 1)
  if (form.value.phones.length === 0) {
    form.value.phones.push(createEmptyPhoneEntry(defaultCountryCode.value))
  }
}

/**
 * Adds a new email entry to the primary contact.
 */
function addEmail() {
  form.value.emails.push(createEmptyEmailEntry())
}

/**
 * Removes a primary email entry at `index`. Keeps at least one empty row visible.
 * @param {number} index
 */
function removeEmail(index) {
  form.value.emails.splice(index, 1)
  if (form.value.emails.length === 0) {
    form.value.emails.push(createEmptyEmailEntry())
  }
}

/**
 * Checks whether a normalized tag key is assigned to the contact.
 * @param {string} tag
 * @returns {boolean}
 */
function isTagSelected(tag) {
  const normalized = normalizeTagKey(tag)
  return form.value.tags.includes(normalized)
}

/**
 * Toggles assignment of an official normalized tag key on the contact form.
 * @param {string} tag
 */
function toggleTag(tag) {
  const normalized = normalizeTagKey(tag)
  if (!normalized) return
  if (form.value.tags.includes(normalized)) {
    form.value.tags = form.value.tags.filter((item) => item !== normalized)
  } else {
    form.value.tags = [...form.value.tags, normalized]
  }
}

/**
 * Appends a new emergency contact card with a permanent UUIDv7 `id`.
 */
function addEmergencyContact() {
  form.value.emergencyContacts.push(createEmptyEmergencyContact(defaultCountryCode.value))
}

/**
 * Removes an emergency contact card at `index`. Keeps at least one empty card visible.
 * @param {number} index
 */
function removeEmergencyContact(index) {
  form.value.emergencyContacts.splice(index, 1)
  if (form.value.emergencyContacts.length === 0) {
    form.value.emergencyContacts.push(createEmptyEmergencyContact(defaultCountryCode.value))
  }
}

/**
 * Adds a phone row inside a specific emergency contact.
 * @param {number} ecIndex
 */
function addEmergencyPhone(ecIndex) {
  const target = form.value.emergencyContacts[ecIndex]
  if (!target) return
  target.phones.push(createEmptyPhoneEntry(defaultCountryCode.value))
}

/**
 * Removes a phone row inside a specific emergency contact. Keeps at least one empty row visible.
 * @param {number} ecIndex
 * @param {number} phoneIndex
 */
function removeEmergencyPhone(ecIndex, phoneIndex) {
  const target = form.value.emergencyContacts[ecIndex]
  if (!target) return
  target.phones.splice(phoneIndex, 1)
  if (target.phones.length === 0) {
    target.phones.push(createEmptyPhoneEntry(defaultCountryCode.value))
  }
}

/**
 * Receives selected `"lat, lng"` coordinates from the online MapPickerModal.
 * @param {string} coords
 */
function handleMapCoordinatesSelected(coords) {
  form.value.gpsCoordinates = coords
}

/**
 * Filters out completely blank nested rows and trims string fields before persistence.
 * @param {Contact} raw
 * @returns {Contact}
 */
function buildSavePayload(raw) {
  const cleanPhones = (phones) =>
    (Array.isArray(phones) ? phones : [])
      .filter((p) => String(p?.number ?? '').trim() !== '')
      .map((p) => ({
        id: typeof p?.id === 'string' && p.id ? p.id : generateUuidV7(),
        label: String(p?.label ?? '').trim(),
        countryCode: normalizeCountryCode(p?.countryCode, defaultCountryCode.value),
        number: String(p?.number ?? '').trim(),
      }))

  const cleanEmails = (Array.isArray(raw.emails) ? raw.emails : [])
    .filter((e) => String(e?.address ?? '').trim() !== '')
    .map((e) => ({
      id: typeof e?.id === 'string' && e.id ? e.id : generateUuidV7(),
      label: String(e?.label ?? '').trim(),
      address: String(e?.address ?? '').trim(),
    }))

  const cleanEmergencyContacts = (Array.isArray(raw.emergencyContacts) ? raw.emergencyContacts : [])
    .map((ec) => ({
      id: typeof ec?.id === 'string' && ec.id ? ec.id : generateUuidV7(),
      name: String(ec?.name ?? '').trim(),
      relationship: String(ec?.relationship ?? '').trim(),
      email: String(ec?.email ?? '').trim(),
      phones: cleanPhones(Array.isArray(ec?.phones) ? ec.phones : []),
    }))
    .filter((ec) => ec.name || ec.relationship || ec.email || ec.phones.length > 0)

  const officialTagSet = new Set(tagsStore.tags.map(normalizeTagKey))
  const rawTags = Array.isArray(raw.tags) ? raw.tags : []
  const validTags = [...new Set(rawTags.map(normalizeTagKey))].filter(
    (tag) => tag && (officialTagSet.size === 0 || officialTagSet.has(tag)),
  )

  return normalizeContactRecord({
    ...toRaw(raw),
    displayName: String(raw.displayName ?? '').trim(),
    firstName: String(raw.firstName ?? '').trim(),
    middleName: String(raw.middleName ?? '').trim(),
    lastName: String(raw.lastName ?? '').trim(),
    dateOfBirth: String(raw.dateOfBirth ?? '').trim(),
    phones: cleanPhones(raw.phones),
    emails: cleanEmails,
    address: String(raw.address ?? '').trim(),
    gpsCoordinates: String(raw.gpsCoordinates ?? '').trim(),
    medicalNotes: String(raw.medicalNotes ?? '').trim(),
    additionalNotes: String(raw.additionalNotes ?? '').trim(),
    tags: validTags,
    emergencyContacts: cleanEmergencyContacts,
  })
}

/**
 * Validates `displayName` and saves the contact to IndexedDB via Pinia store.
 */
async function handleSubmit() {
  displayNameError.value = ''
  if (!form.value.displayName.trim()) {
    displayNameError.value = t('contactForm.displayNameRequiredError')
    await nextTick()
    displayNameInputRef.value?.focus()
    return
  }

  isSubmitting.value = true
  try {
    const payload = buildSavePayload(form.value)
    if (isEditing.value) {
      await contactsStore.updateContact(payload)
    } else {
      await contactsStore.addContact(payload)
    }

    clearDraft()
    uiStore.startEditContact(null)
    await router.push({ name: 'home' })
  } catch (err) {
    // Store methods surface storage failures via the global error banner.
    // Show a fallback here too so local validation/build errors are never silent.
    if (!uiStore.errorBanner) {
      const detail =
        err instanceof Error && err.message ? err.message : t('common.errorGeneric')
      uiStore.showError(detail)
    }
  } finally {
    isSubmitting.value = false
  }
}

/**
 * Clears session draft and either resets the create form or cancels editing back to Home.
 */
async function handleClearOrCancel() {
  clearDraft()
  displayNameError.value = ''
  draftRestored.value = false

  if (isEditing.value) {
    uiStore.startEditContact(null)
    await router.push({ name: 'home' })
    return
  }

  isHydrating.value = true
  form.value = createEmptyContactForm(defaultCountryCode.value)
  await nextTick()
  isHydrating.value = false
}

watch(
  form,
  (nextForm) => {
    if (isHydrating.value || contactNotFound.value) return
    saveDraft({
      mode: isEditing.value ? 'edit' : 'create',
      editingContactId: isEditing.value ? props.id : null,
      formData: nextForm,
    })
  },
  { deep: true },
)

watch(
  () => props.id,
  () => {
    initFormState()
  },
)

onMounted(() => {
  initFormState()
})
</script>

<template>
  <section aria-labelledby="contact-form-view-title" class="stack">
    <header class="view-header">
      <div>
        <h1 id="contact-form-view-title" class="view-title">
          {{ isEditing ? t('views.add.editTitle') : t('views.add.title') }}
        </h1>
        <p class="view-subtitle">{{ t('views.add.subtitle') }}</p>
      </div>
      <span v-if="draftRestored" class="badge tag-pill--accent" role="status">
        {{ t('contactForm.draftRestoredBadge') }}
      </span>
    </header>

    <div v-if="isEditing && contactNotFound" class="empty-state stack-sm">
      <p class="empty-state__title">{{ t('contactForm.notFoundError') }}</p>
      <div>
        <RouterLink :to="{ name: 'home' }" class="btn btn-secondary">
          {{ t('contactForm.backToHome') }}
        </RouterLink>
      </div>
    </div>

    <form v-else class="contact-form" novalidate @submit.prevent="handleSubmit">
      <!-- 1. Identity -->
      <section class="form-section" aria-labelledby="form-identity-title">
        <h2 id="form-identity-title" class="form-section__title">
          {{ t('contactForm.identityTitle') }}
        </h2>

        <div class="field-group">
          <label for="contact-display-name" class="field-label field-label--required">
            {{ t('contactForm.displayNameLabel') }}
          </label>
          <input
            id="contact-display-name"
            ref="displayNameInputRef"
            v-model="form.displayName"
            type="text"
            class="input"
            :class="{ 'input--invalid': Boolean(displayNameError) }"
            :placeholder="t('contactForm.displayNamePlaceholder')"
            :aria-invalid="Boolean(displayNameError)"
            required
            @input="displayNameError = ''"
          />
          <p v-if="displayNameError" class="field-error" role="alert">
            {{ displayNameError }}
          </p>
        </div>

        <div class="form-grid form-grid--3">
          <div class="field-group">
            <label for="contact-first-name" class="field-label">
              {{ t('contactForm.firstNameLabel') }}
            </label>
            <input
              id="contact-first-name"
              v-model="form.firstName"
              type="text"
              class="input"
              :placeholder="t('contactForm.firstNamePlaceholder')"
            />
          </div>

          <div class="field-group">
            <label for="contact-middle-name" class="field-label">
              {{ t('contactForm.middleNameLabel') }}
            </label>
            <input
              id="contact-middle-name"
              v-model="form.middleName"
              type="text"
              class="input"
              :placeholder="t('contactForm.middleNamePlaceholder')"
            />
          </div>

          <div class="field-group">
            <label for="contact-last-name" class="field-label">
              {{ t('contactForm.lastNameLabel') }}
            </label>
            <input
              id="contact-last-name"
              v-model="form.lastName"
              type="text"
              class="input"
              :placeholder="t('contactForm.lastNamePlaceholder')"
            />
          </div>
        </div>

        <div class="field-group">
          <label for="contact-date-of-birth" class="field-label">
            {{ t('contactForm.dateOfBirthLabel') }}
          </label>
          <input
            id="contact-date-of-birth"
            v-model="form.dateOfBirth"
            type="date"
            class="input"
            :max="todayIso"
          />
          <p class="field-hint">{{ t('contactForm.dateOfBirthHint') }}</p>
        </div>
      </section>

      <!-- 2. Phone Numbers -->
      <section class="form-section" aria-labelledby="form-phones-title">
        <div class="form-section__header">
          <h2 id="form-phones-title" class="form-section__title">
            {{ t('contactForm.phonesTitle') }}
          </h2>
        </div>

        <div class="repeater-list">
          <div v-for="(phone, index) in form.phones" :key="phone.id" class="repeater-item">
            <PhoneEntryRow
              v-model:country-code="phone.countryCode"
              v-model:number="phone.number"
              v-model:label="phone.label"
              :entry-id="phone.id"
              :default-country-code="defaultCountryCode"
              @remove="removePhone(index)"
            />
          </div>
        </div>

        <button type="button" class="btn btn-secondary btn-sm repeater-add-btn" @click="addPhone">
          + {{ t('contactForm.addAnotherPhoneButton') }}
        </button>
      </section>

      <!-- 3. Email Addresses -->
      <section class="form-section" aria-labelledby="form-emails-title">
        <div class="form-section__header">
          <h2 id="form-emails-title" class="form-section__title">
            {{ t('contactForm.emailsTitle') }}
          </h2>
        </div>

        <div class="repeater-list">
          <div v-for="(email, index) in form.emails" :key="email.id" class="repeater-item">
            <div class="email-input-row">
              <div class="field-group">
                <label :for="`email-address-${email.id}`" class="field-label">
                  {{ t('contactForm.emailAddressLabel') }}
                </label>
                <input
                  :id="`email-address-${email.id}`"
                  v-model="email.address"
                  type="email"
                  class="input"
                  :placeholder="t('contactForm.emailAddressPlaceholder')"
                />
              </div>

              <div class="field-group">
                <label :for="`email-label-${email.id}`" class="field-label">
                  {{ t('contactForm.entryLabel') }}
                </label>
                <input
                  :id="`email-label-${email.id}`"
                  v-model="email.label"
                  type="text"
                  class="input"
                  :placeholder="t('contactForm.emailLabelPlaceholder')"
                />
              </div>

              <button
                type="button"
                class="btn btn-danger-outline btn-sm"
                @click="removeEmail(index)"
              >
                {{ t('contactForm.removeButton') }}
              </button>
            </div>
          </div>
        </div>

        <button type="button" class="btn btn-secondary btn-sm repeater-add-btn" @click="addEmail">
          + {{ t('contactForm.addAnotherEmailButton') }}
        </button>
      </section>

      <!-- 4. Official Tags Assignment -->
      <section class="form-section" aria-labelledby="form-tags-title">
        <h2 id="form-tags-title" class="form-section__title">
          {{ t('contactForm.tagsTitle') }}
        </h2>
        <p class="field-hint">{{ t('contactForm.tagsHint') }}</p>

        <div v-if="tagsStore.tags.length > 0" class="tag-checklist">
          <label
            v-for="tag in tagsStore.tags"
            :key="tag"
            class="tag-check-chip"
            :class="{ 'tag-check-chip--selected': isTagSelected(tag) }"
          >
            <input
              type="checkbox"
              class="checkbox-input"
              :value="tag"
              :checked="isTagSelected(tag)"
              @change="toggleTag(tag)"
            />
            <span>{{ formatTagLabel(tag) }}</span>
          </label>
        </div>

        <div v-else class="row-wrap">
          <span class="field-hint">{{ t('contactForm.noTagsHint') }}</span>
          <RouterLink :to="{ name: 'tags' }" class="btn btn-secondary btn-sm">
            {{ t('contactForm.goToTagsLink') }}
          </RouterLink>
        </div>
      </section>

      <!-- 5. Location & GPS (Manual Offline Entry + Online Map Picker) -->
      <section class="form-section" aria-labelledby="form-location-title">
        <h2 id="form-location-title" class="form-section__title">
          {{ t('contactForm.locationTitle') }}
        </h2>

        <div class="field-group">
          <label for="contact-address" class="field-label">
            {{ t('contactForm.addressLabel') }}
          </label>
          <textarea
            id="contact-address"
            v-model="form.address"
            class="textarea"
            :placeholder="t('contactForm.addressPlaceholder')"
          />
        </div>

        <div class="field-group">
          <label for="contact-gps" class="field-label">
            {{ t('contactForm.gpsLabel') }}
          </label>
          <div class="gps-input-row">
            <input
              id="contact-gps"
              v-model="form.gpsCoordinates"
              type="text"
              class="input"
              :placeholder="t('contactForm.gpsPlaceholder')"
            />

            <button
              v-if="isOnline"
              type="button"
              class="btn btn-secondary"
              @click="isMapPickerOpen = true"
            >
              {{ t('contactForm.pickOnMapButton') }}
            </button>
            <span v-else class="badge badge--muted" role="status">
              {{ t('contactForm.offlineMapNotice') }}
            </span>
          </div>
          <p class="field-hint">{{ t('contactForm.gpsHint') }}</p>
          <p v-if="hasRawGpsText && parsedGps" class="badge badge--success" style="width: fit-content">
            {{ t('contactForm.gpsValidBadge', { lat: parsedGps.lat, lng: parsedGps.lng }) }}
          </p>
          <p v-else-if="hasRawGpsText && !parsedGps" class="field-hint">
            {{ t('contactForm.gpsInvalidHint') }}
          </p>
        </div>
      </section>

      <!-- 6. Medical & Additional Notes -->
      <section class="form-section" aria-labelledby="form-notes-title">
        <h2 id="form-notes-title" class="form-section__title">
          {{ t('contactForm.notesTitle') }}
        </h2>

        <div class="field-group">
          <label for="contact-medical-notes" class="field-label">
            {{ t('contactForm.medicalNotesLabel') }}
          </label>
          <textarea
            id="contact-medical-notes"
            v-model="form.medicalNotes"
            class="textarea medical-textarea"
            :placeholder="t('contactForm.medicalNotesPlaceholder')"
          />
        </div>

        <div class="field-group">
          <label for="contact-additional-notes" class="field-label">
            {{ t('contactForm.additionalNotesLabel') }}
          </label>
          <textarea
            id="contact-additional-notes"
            v-model="form.additionalNotes"
            class="textarea"
            :placeholder="t('contactForm.additionalNotesPlaceholder')"
          />
        </div>
      </section>

      <!-- 7. Emergency Contacts Repeater -->
      <section class="form-section" aria-labelledby="form-emergency-title">
        <div class="form-section__header">
          <h2 id="form-emergency-title" class="form-section__title">
            {{ t('contactForm.emergencyTitle') }}
          </h2>
        </div>

        <div class="repeater-list">
          <div
            v-for="(ec, ecIndex) in form.emergencyContacts"
            :key="ec.id"
            class="repeater-item"
          >
            <div class="emergency-item-header">
              <strong>{{ t('contactForm.emergencyCardTitle', { index: ecIndex + 1 }) }}</strong>
              <button
                type="button"
                class="btn btn-danger-outline btn-sm"
                @click="removeEmergencyContact(ecIndex)"
              >
                {{ t('contactForm.removeButton') }}
              </button>
            </div>

            <div class="form-grid form-grid--3">
              <div class="field-group">
                <label :for="`ec-name-${ec.id}`" class="field-label">
                  {{ t('contactForm.emergencyNameLabel') }}
                </label>
                <input
                  :id="`ec-name-${ec.id}`"
                  v-model="ec.name"
                  type="text"
                  class="input"
                  :placeholder="t('contactForm.emergencyNamePlaceholder')"
                />
              </div>

              <div class="field-group">
                <label :for="`ec-rel-${ec.id}`" class="field-label">
                  {{ t('contactForm.emergencyRelationshipLabel') }}
                </label>
                <input
                  :id="`ec-rel-${ec.id}`"
                  v-model="ec.relationship"
                  type="text"
                  class="input"
                  :placeholder="t('contactForm.emergencyRelationshipPlaceholder')"
                />
              </div>

              <div class="field-group">
                <label :for="`ec-email-${ec.id}`" class="field-label">
                  {{ t('contactForm.emergencyEmailLabel') }}
                </label>
                <input
                  :id="`ec-email-${ec.id}`"
                  v-model="ec.email"
                  type="email"
                  class="input"
                  :placeholder="t('contactForm.emailAddressPlaceholder')"
                />
              </div>
            </div>

            <div class="emergency-phones-block">
              <div class="form-section__header">
                <span class="field-label">{{ t('contactForm.emergencyPhonesLabel') }}</span>
              </div>

              <PhoneEntryRow
                v-for="(ecPhone, phoneIndex) in ec.phones"
                :key="ecPhone.id"
                v-model:country-code="ecPhone.countryCode"
                v-model:number="ecPhone.number"
                v-model:label="ecPhone.label"
                :entry-id="`ec-${ecPhone.id}`"
                :default-country-code="defaultCountryCode"
                @remove="removeEmergencyPhone(ecIndex, phoneIndex)"
              />

              <button
                type="button"
                class="btn btn-secondary btn-sm repeater-add-btn"
                @click="addEmergencyPhone(ecIndex)"
              >
                + {{ t('contactForm.addAnotherPhoneButton') }}
              </button>
            </div>
          </div>
        </div>

        <button type="button" class="btn btn-secondary btn-sm repeater-add-btn" @click="addEmergencyContact">
          + {{ t('contactForm.addAnotherEmergencyButton') }}
        </button>
      </section>

      <!-- Footer Actions -->
      <div class="form-footer-actions">
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isSubmitting"
          @click="handleClearOrCancel"
        >
          {{ isEditing ? t('contactForm.cancelButton') : t('contactForm.clearButton') }}
        </button>
        <button type="submit" class="btn btn-primary" :disabled="isSubmitting">
          {{ isSubmitting ? t('contactForm.savingButton') : t('contactForm.saveButton') }}
        </button>
      </div>
    </form>

    <!-- Online-Only Interactive Leaflet Map Picker Modal -->
    <MapPickerModal
      v-if="isMapPickerOpen"
      :open="isMapPickerOpen"
      :initial-coordinates="form.gpsCoordinates"
      @close="isMapPickerOpen = false"
      @select="handleMapCoordinatesSelected"
    />
  </section>
</template>
