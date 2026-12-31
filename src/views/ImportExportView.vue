<script setup>
import { computed, onMounted, ref, toRaw } from 'vue'
import ImportDiffReview from '../components/ImportDiffReview.vue'
import { useI18n } from '../composables/useI18n.js'
import { normalizeContactRecord } from '../services/contactStorage.js'
import {
  MAX_IMPORT_FILE_BYTES,
  analyzeImportBundle,
  buildExportBundle,
  computeNewTagsToSync,
  downloadJsonBundle,
  formatExportFilename,
  formatLegalName,
  parseAndValidateImportJson,
} from '../services/jsonTransferService.js'
import {
  CSV_EXPORT_FIELDS,
  DEFAULT_CSV_FIELD_KEYS,
  buildContactsCsv,
  downloadCsv,
  formatCsvExportFilename,
} from '../services/csvExportService.js'
import { buildContactsById } from '../utils/emergencyContactResolver.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { formatTagLabel, normalizeTagKey } from '../utils/contactSearch.js'

/** @typedef {import('../types/models.js').Contact} Contact */
/** @typedef {import('../services/jsonTransferService.js').ExportScope} ExportScope */
/** @typedef {import('../services/jsonTransferService.js').ImportAnalysisResult} ImportAnalysisResult */

const { t, locale } = useI18n()
const contactsStore = useContactsStore()
const tagsStore = useTagsStore()

const sortedContacts = computed(() =>
  contactsStore.contacts
    .slice()
    .sort((a, b) => a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' })),
)

const tagCounts = computed(() => {
  const counts = new Map()
  for (const contact of contactsStore.contacts) {
    const tags = Array.isArray(contact.tags)
      ? new Set(contact.tags.map(normalizeTagKey).filter(Boolean))
      : new Set()
    for (const tag of tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  return counts
})

/**
 * Filters contacts by a name query for scope pickers.
 * @param {string} query
 * @returns {Contact[]}
 */
function filterContactsByQuery(query) {
  const q = String(query ?? '')
    .trim()
    .toLowerCase()
  if (!q) return sortedContacts.value
  return sortedContacts.value.filter((c) => {
    const legal = formatLegalName(c).toLowerCase()
    return c.displayName.toLowerCase().includes(q) || legal.includes(q)
  })
}

/* ========================================================================
 * JSON Backup Card (Export + Import)
 * ======================================================================== */
/** @type {import('vue').Ref<ExportScope>} */
const jsonExportScope = ref('all')
/** @type {import('vue').Ref<string[]>} */
const selectedJsonExportTags = ref([])
/** @type {import('vue').Ref<string[]>} */
const selectedJsonExportContactIds = ref([])
const jsonExportContactQuery = ref('')
const jsonExportError = ref('')
const jsonExportSuccess = ref('')

const filteredJsonExportContacts = computed(() =>
  filterContactsByQuery(jsonExportContactQuery.value),
)

const jsonExportPreviewBundle = computed(() =>
  buildExportBundle({
    scope: jsonExportScope.value,
    allContacts: contactsStore.contacts,
    allTags: tagsStore.tags,
    selectedTags: selectedJsonExportTags.value,
    selectedContactIds: selectedJsonExportContactIds.value,
  }),
)

function clearJsonExportStatus() {
  jsonExportError.value = ''
  jsonExportSuccess.value = ''
}

function toggleJsonExportTag(tag) {
  clearJsonExportStatus()
  const normalized = normalizeTagKey(tag)
  if (selectedJsonExportTags.value.includes(normalized)) {
    selectedJsonExportTags.value = selectedJsonExportTags.value.filter(
      (item) => item !== normalized,
    )
  } else {
    selectedJsonExportTags.value = [...selectedJsonExportTags.value, normalized]
  }
}

function toggleJsonExportContact(id) {
  clearJsonExportStatus()
  if (selectedJsonExportContactIds.value.includes(id)) {
    selectedJsonExportContactIds.value = selectedJsonExportContactIds.value.filter(
      (item) => item !== id,
    )
  } else {
    selectedJsonExportContactIds.value = [...selectedJsonExportContactIds.value, id]
  }
}

function selectAllVisibleJsonExportContacts() {
  clearJsonExportStatus()
  const next = new Set(selectedJsonExportContactIds.value)
  for (const c of filteredJsonExportContacts.value) next.add(c.id)
  selectedJsonExportContactIds.value = [...next]
}

function clearSelectedJsonExportContacts() {
  clearJsonExportStatus()
  selectedJsonExportContactIds.value = []
}

function handleJsonExportDownload() {
  clearJsonExportStatus()
  const bundle = jsonExportPreviewBundle.value
  if (bundle.contacts.length === 0) {
    jsonExportError.value = t('transfer.exportEmptyError')
    return
  }
  const filename = formatExportFilename()
  downloadJsonBundle(bundle, filename)
  jsonExportSuccess.value = t('transfer.exportSuccess', {
    filename,
    count: bundle.contacts.length,
  })
}

/* ========================================================================
 * CSV Export Card (separate scope + field selection)
 * ======================================================================== */
/** @type {import('vue').Ref<ExportScope>} */
const csvExportScope = ref('all')
/** @type {import('vue').Ref<string[]>} */
const selectedCsvExportTags = ref([])
/** @type {import('vue').Ref<string[]>} */
const selectedCsvExportContactIds = ref([])
const csvExportContactQuery = ref('')
/** @type {import('vue').Ref<string[]>} */
const selectedCsvFieldKeys = ref([...DEFAULT_CSV_FIELD_KEYS])
const csvExportError = ref('')
const csvExportSuccess = ref('')

const filteredCsvExportContacts = computed(() => filterContactsByQuery(csvExportContactQuery.value))

const csvExportPreviewBundle = computed(() =>
  buildExportBundle({
    scope: csvExportScope.value,
    allContacts: contactsStore.contacts,
    allTags: tagsStore.tags,
    selectedTags: selectedCsvExportTags.value,
    selectedContactIds: selectedCsvExportContactIds.value,
  }),
)

function clearCsvExportStatus() {
  csvExportError.value = ''
  csvExportSuccess.value = ''
}

function toggleCsvExportTag(tag) {
  clearCsvExportStatus()
  const normalized = normalizeTagKey(tag)
  if (selectedCsvExportTags.value.includes(normalized)) {
    selectedCsvExportTags.value = selectedCsvExportTags.value.filter((item) => item !== normalized)
  } else {
    selectedCsvExportTags.value = [...selectedCsvExportTags.value, normalized]
  }
}

function toggleCsvExportContact(id) {
  clearCsvExportStatus()
  if (selectedCsvExportContactIds.value.includes(id)) {
    selectedCsvExportContactIds.value = selectedCsvExportContactIds.value.filter(
      (item) => item !== id,
    )
  } else {
    selectedCsvExportContactIds.value = [...selectedCsvExportContactIds.value, id]
  }
}

function selectAllVisibleCsvExportContacts() {
  clearCsvExportStatus()
  const next = new Set(selectedCsvExportContactIds.value)
  for (const c of filteredCsvExportContacts.value) next.add(c.id)
  selectedCsvExportContactIds.value = [...next]
}

function clearSelectedCsvExportContacts() {
  clearCsvExportStatus()
  selectedCsvExportContactIds.value = []
}

function toggleCsvField(key) {
  clearCsvExportStatus()
  if (selectedCsvFieldKeys.value.includes(key)) {
    selectedCsvFieldKeys.value = selectedCsvFieldKeys.value.filter((item) => item !== key)
  } else {
    selectedCsvFieldKeys.value = [...selectedCsvFieldKeys.value, key]
  }
}

function selectAllCsvFields() {
  clearCsvExportStatus()
  selectedCsvFieldKeys.value = [...DEFAULT_CSV_FIELD_KEYS]
}

function clearCsvFields() {
  clearCsvExportStatus()
  selectedCsvFieldKeys.value = []
}

function handleCsvExportDownload() {
  clearCsvExportStatus()

  const contacts = csvExportPreviewBundle.value.contacts
  if (contacts.length === 0) {
    csvExportError.value = t('transfer.exportEmptyError')
    return
  }
  if (selectedCsvFieldKeys.value.length === 0) {
    csvExportError.value = t('transfer.csvNoColumnsError')
    return
  }

  /** @type {Record<string, string>} */
  const headerLabelByKey = {}
  for (const field of CSV_EXPORT_FIELDS) {
    headerLabelByKey[field.key] = t(field.labelKey)
  }

  const csv = buildContactsCsv({
    contacts,
    selectedFieldKeys: selectedCsvFieldKeys.value,
    headerLabelByKey,
    locale: locale.value,
    contactsById: buildContactsById(contactsStore.contacts),
  })
  const filename = formatCsvExportFilename()
  downloadCsv(csv, filename)
  csvExportSuccess.value = t('transfer.csvExportSuccess', {
    filename,
    count: contacts.length,
  })
}

/* ========================================================================
 * Import State (3-Stage Interactive Pipeline) - JSON card
 * ======================================================================== */
const fileInputRef = ref(null)
/** @type {import('vue').Ref<'idle' | 'review' | 'summary'>} */
const importStage = ref('idle')
const importFileName = ref('')
const importParseError = ref('')
const importSuccessMessage = ref('')
/** @type {import('vue').Ref<ImportAnalysisResult | null>} */
const importAnalysis = ref(null)
const reviewIndex = ref(0)
/** @type {import('vue').Ref<Contact[]>} */
const acceptedUpdates = ref([])
/** @type {import('vue').Ref<Contact[]>} */
const skippedUpdates = ref([])
const isCommittingImport = ref(false)

const currentReviewItem = computed(() => {
  if (!importAnalysis.value) return null
  return importAnalysis.value.modifiedContacts[reviewIndex.value] ?? null
})

const newTagsToSync = computed(() => {
  if (!importAnalysis.value) return []
  return computeNewTagsToSync({
    newContacts: importAnalysis.value.newContacts,
    acceptedUpdates: acceptedUpdates.value,
    skippedUpdates: skippedUpdates.value,
    bundleTags: importAnalysis.value.bundleTags,
    existingTags: tagsStore.tags,
  })
})

const contactsToUpsert = computed(() => {
  if (!importAnalysis.value) return []
  return [...importAnalysis.value.newContacts, ...acceptedUpdates.value].map((c) =>
    normalizeContactRecord(toRaw(c)),
  )
})

const hasCommitChanges = computed(
  () => contactsToUpsert.value.length > 0 || newTagsToSync.value.length > 0,
)

function resetImportPipeline() {
  importStage.value = 'idle'
  importFileName.value = ''
  importParseError.value = ''
  importAnalysis.value = null
  reviewIndex.value = 0
  acceptedUpdates.value = []
  skippedUpdates.value = []
}

async function readFileAsText(file) {
  if (typeof file.text === 'function') {
    return file.text()
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('Failed to read the selected file.'))
    reader.readAsText(file)
  })
}

async function processImportFile(file) {
  if (!file) return
  importParseError.value = ''
  importSuccessMessage.value = ''

  try {
    const fileName = typeof file.name === 'string' ? file.name.toLowerCase() : ''
    const fileType = typeof file.type === 'string' ? file.type.toLowerCase() : ''
    const isJsonFile =
      fileName.endsWith('.json') ||
      fileType === 'application/json' ||
      fileType === 'text/json' ||
      fileType.endsWith('+json')

    if (!isJsonFile) {
      throw new Error('Please select a .json backup file.')
    }

    if (
      typeof file.size === 'number' &&
      Number.isFinite(file.size) &&
      file.size > MAX_IMPORT_FILE_BYTES
    ) {
      const maxMb = Math.floor(MAX_IMPORT_FILE_BYTES / (1024 * 1024))
      throw new Error(`Import file is too large (max ${maxMb} MB).`)
    }

    await ensureStoresLoaded()
    const rawText = await readFileAsText(file)
    const bundle = parseAndValidateImportJson(rawText, { maxBytes: MAX_IMPORT_FILE_BYTES })
    const analysis = analyzeImportBundle(bundle, contactsStore.contacts)

    importFileName.value = file.name
    importAnalysis.value = analysis
    reviewIndex.value = 0
    acceptedUpdates.value = []
    skippedUpdates.value = []

    importStage.value = analysis.modifiedContacts.length > 0 ? 'review' : 'summary'
  } catch (err) {
    importParseError.value =
      err instanceof Error && err.message ? err.message : 'Unable to parse import file.'
    importStage.value = 'idle'
  }
}

async function handleFileInputChange(event) {
  const input = /** @type {HTMLInputElement} */ (event.target)
  const file = input.files?.[0]
  await processImportFile(file)
  input.value = ''
}

async function handleFileDrop(event) {
  const file = event.dataTransfer?.files?.[0]
  await processImportFile(file)
}

function handleReviewDecision(decision) {
  const item = currentReviewItem.value
  if (!item || !importAnalysis.value) return

  if (decision === 'accept') {
    acceptedUpdates.value = [...acceptedUpdates.value, item.incoming]
  } else {
    skippedUpdates.value = [...skippedUpdates.value, item.incoming]
  }

  const nextIndex = reviewIndex.value + 1
  if (nextIndex < importAnalysis.value.modifiedContacts.length) {
    reviewIndex.value = nextIndex
  } else {
    importStage.value = 'summary'
  }
}

async function confirmAndSaveImport() {
  if (!importAnalysis.value || !hasCommitChanges.value || isCommittingImport.value) return
  isCommittingImport.value = true

  const addedCount = importAnalysis.value.newContacts.length
  const updatedCount = acceptedUpdates.value.length
  const syncedTagsCount = newTagsToSync.value.length

  try {
    if (contactsToUpsert.value.length > 0) {
      await contactsStore.importMergedContacts(contactsToUpsert.value)
    }
    if (newTagsToSync.value.length > 0) {
      await tagsStore.syncTagsFromImport(newTagsToSync.value)
    }

    resetImportPipeline()
    importSuccessMessage.value = t('transfer.importSuccess', {
      added: addedCount,
      updated: updatedCount,
      tags: syncedTagsCount,
    })
  } catch {
    // Error banner and state rollback are handled by useContactsStore / useTagsStore
  } finally {
    isCommittingImport.value = false
  }
}

async function ensureStoresLoaded() {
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
}

onMounted(() => {
  ensureStoresLoaded()
})
</script>

<template>
  <section aria-labelledby="transfer-view-title" class="stack">
    <header class="view-header">
      <div>
        <h1 id="transfer-view-title" class="view-title">{{ t('views.transfer.title') }}</h1>
        <p class="view-subtitle">{{ t('views.transfer.subtitle') }}</p>
      </div>
    </header>

    <div class="transfer-grid">
      <!-- 1. JSON Backup Card (Export + Import) -->
      <section class="form-section" aria-labelledby="json-card-title" data-tour="json-card">
        <div>
          <h2 id="json-card-title" class="form-section__title">
            {{ t('transfer.jsonCardTitle') }}
          </h2>
          <p class="field-hint">{{ t('transfer.jsonCardHint') }}</p>
        </div>

        <div class="stack-sm" data-tour="json-export">
          <h3 class="form-section__title">{{ t('transfer.exportTitle') }}</h3>
          <p class="field-hint">{{ t('transfer.exportHint') }}</p>

          <div class="field-group">
            <span class="field-label">{{ t('transfer.scopeLabel') }}</span>
            <div class="scope-options" role="radiogroup" :aria-label="t('transfer.scopeLabel')">
              <label
                class="scope-option"
                :class="{ 'scope-option--active': jsonExportScope === 'all' }"
              >
                <input
                  v-model="jsonExportScope"
                  type="radio"
                  name="json-export-scope"
                  value="all"
                  class="radio-input"
                  @change="clearJsonExportStatus"
                />
                <span>{{ t('transfer.scopeAll') }}</span>
              </label>
              <label
                class="scope-option"
                :class="{ 'scope-option--active': jsonExportScope === 'tags' }"
              >
                <input
                  v-model="jsonExportScope"
                  type="radio"
                  name="json-export-scope"
                  value="tags"
                  class="radio-input"
                  @change="clearJsonExportStatus"
                />
                <span>{{ t('transfer.scopeTags') }}</span>
              </label>
              <label
                class="scope-option"
                :class="{ 'scope-option--active': jsonExportScope === 'contacts' }"
              >
                <input
                  v-model="jsonExportScope"
                  type="radio"
                  name="json-export-scope"
                  value="contacts"
                  class="radio-input"
                  @change="clearJsonExportStatus"
                />
                <span>{{ t('transfer.scopeContacts') }}</span>
              </label>
            </div>
          </div>

          <div v-if="jsonExportScope === 'tags'" class="stack-sm">
            <p class="field-hint">{{ t('transfer.selectTagsHint') }}</p>
            <p v-if="tagsStore.tags.length === 0" class="field-hint">
              {{ t('transfer.noTagsAvailable') }}
            </p>
            <div v-else class="checklist-scroll">
              <label v-for="tag in tagsStore.tags" :key="'json-tag-' + tag" class="checklist-row">
                <input
                  type="checkbox"
                  class="checkbox-input"
                  :value="tag"
                  :checked="selectedJsonExportTags.includes(tag)"
                  @change="toggleJsonExportTag(tag)"
                />
                <span>{{ formatTagLabel(tag) }}</span>
                <span class="badge badge--muted" style="margin-left: auto">{{
                  tagCounts.get(tag) ?? 0
                }}</span>
              </label>
            </div>
          </div>

          <div v-else-if="jsonExportScope === 'contacts'" class="stack-sm">
            <div class="row-wrap">
              <input
                v-model="jsonExportContactQuery"
                type="search"
                class="input"
                style="flex: 1 1 200px"
                :placeholder="t('transfer.filterContactsPlaceholder')"
                :aria-label="t('transfer.filterContactsPlaceholder')"
              />
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                @click="selectAllVisibleJsonExportContacts"
              >
                {{ t('transfer.selectAllVisible') }}
              </button>
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                @click="clearSelectedJsonExportContacts"
              >
                {{ t('transfer.clearSelection') }}
              </button>
            </div>
            <div class="checklist-scroll">
              <label
                v-for="contact in filteredJsonExportContacts"
                :key="'json-contact-' + contact.id"
                class="checklist-row"
              >
                <input
                  type="checkbox"
                  class="checkbox-input"
                  :value="contact.id"
                  :checked="selectedJsonExportContactIds.includes(contact.id)"
                  @change="toggleJsonExportContact(contact.id)"
                />
                <span>
                  <strong>{{ contact.displayName }}</strong>
                  <span v-if="formatLegalName(contact)" class="field-hint">
                    — {{ formatLegalName(contact) }}</span
                  >
                </span>
              </label>
            </div>
          </div>

          <p class="field-hint">
            {{
              t('transfer.exportSummary', {
                contacts: jsonExportPreviewBundle.contacts.length,
                tags: jsonExportPreviewBundle.tags.length,
              })
            }}
          </p>

          <p v-if="jsonExportError" class="field-error" role="alert">{{ jsonExportError }}</p>
          <div v-if="jsonExportSuccess" class="badge badge--success" role="status">
            {{ jsonExportSuccess }}
          </div>

          <div class="row-wrap">
            <button type="button" class="btn btn-primary" @click="handleJsonExportDownload">
              {{ t('transfer.exportButton') }}
            </button>
          </div>
        </div>

        <hr class="section-divider" />

        <div class="stack-sm" data-tour="json-import">
          <div>
            <h3 class="form-section__title">{{ t('transfer.importTitle') }}</h3>
            <p class="field-hint">{{ t('transfer.importHint') }}</p>
          </div>

          <div v-if="importSuccessMessage" class="badge badge--success" role="status">
            {{ importSuccessMessage }}
          </div>

          <div v-if="importStage === 'idle'" class="stack-sm">
            <label
              for="import-json-input"
              class="import-dropzone"
              data-tour="json-import-file"
              @dragover.prevent
              @drop.prevent="handleFileDrop"
            >
              <strong>{{ t('transfer.dropzoneTitle') }}</strong>
              <span class="field-hint">{{ t('transfer.dropzoneSubtitle') }}</span>
              <input
                id="import-json-input"
                ref="fileInputRef"
                type="file"
                accept=".json,application/json"
                class="sr-only"
                @change="handleFileInputChange"
              />
            </label>
            <p v-if="importParseError" class="field-error" role="alert">{{ importParseError }}</p>
          </div>

          <div v-else-if="importStage === 'review' && currentReviewItem" class="stack-sm">
            <span class="badge badge--muted" style="width: fit-content">
              {{ t('transfer.fileSelected', { name: importFileName }) }}
            </span>
            <ImportDiffReview
              data-tour="json-import-diff"
              :item="currentReviewItem"
              :current-index="reviewIndex"
              :total-count="importAnalysis?.modifiedContacts.length ?? 0"
              @accept="handleReviewDecision('accept')"
              @skip="handleReviewDecision('skip')"
              @cancel="resetImportPipeline"
            />
          </div>

          <div v-else-if="importStage === 'summary' && importAnalysis" class="stack">
            <div class="stack-sm">
              <span class="badge badge--muted" style="width: fit-content">
                {{ t('transfer.fileSelected', { name: importFileName }) }}
              </span>
              <h3 class="form-section__title">{{ t('transfer.summaryTitle') }}</h3>
              <p class="field-hint">{{ t('transfer.summaryHint') }}</p>
            </div>

            <div class="import-summary-grid" data-tour="json-import-summary">
              <div class="summary-stat">
                <span class="summary-stat__value">{{ importAnalysis.newContacts.length }}</span>
                <span class="summary-stat__label">{{ t('transfer.statNew') }}</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__value">{{ acceptedUpdates.length }}</span>
                <span class="summary-stat__label">{{ t('transfer.statAccepted') }}</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__value">{{ skippedUpdates.length }}</span>
                <span class="summary-stat__label">{{ t('transfer.statSkipped') }}</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__value">{{
                  importAnalysis.unchangedContacts.length
                }}</span>
                <span class="summary-stat__label">{{ t('transfer.statUnchanged') }}</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__value">{{ newTagsToSync.length }}</span>
                <span class="summary-stat__label">{{ t('transfer.statNewTags') }}</span>
              </div>
            </div>

            <div v-if="newTagsToSync.length > 0" class="row-wrap">
              <span class="field-label">{{ t('transfer.newTagsPreview') }}</span>
              <span v-for="tag in newTagsToSync" :key="tag" class="tag-pill tag-pill--accent">{{
                formatTagLabel(tag)
              }}</span>
            </div>

            <p v-if="!hasCommitChanges" class="field-hint">{{ t('transfer.nothingToCommit') }}</p>

            <div class="form-footer-actions">
              <button
                type="button"
                class="btn btn-secondary"
                :disabled="isCommittingImport"
                @click="resetImportPipeline"
              >
                {{ t('transfer.cancelImportButton') }}
              </button>
              <button
                type="button"
                class="btn btn-primary"
                data-tour="json-import-confirm"
                :disabled="!hasCommitChanges || isCommittingImport"
                @click="confirmAndSaveImport"
              >
                {{
                  isCommittingImport
                    ? t('transfer.importingButton')
                    : t('transfer.confirmImportButton')
                }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. CSV Export Card (separate scope + field selection) -->
      <section class="form-section" aria-labelledby="csv-card-title" data-tour="csv-card">
        <div>
          <h2 id="csv-card-title" class="form-section__title">{{ t('transfer.csvCardTitle') }}</h2>
          <p class="field-hint">{{ t('transfer.csvCardHint') }}</p>
        </div>

        <div class="field-group">
          <span class="field-label">{{ t('transfer.csvScopeLabel') }}</span>
          <div class="scope-options" role="radiogroup" :aria-label="t('transfer.csvScopeLabel')">
            <label
              class="scope-option"
              :class="{ 'scope-option--active': csvExportScope === 'all' }"
            >
              <input
                v-model="csvExportScope"
                type="radio"
                name="csv-export-scope"
                value="all"
                class="radio-input"
                @change="clearCsvExportStatus"
              />
              <span>{{ t('transfer.scopeAll') }}</span>
            </label>
            <label
              class="scope-option"
              :class="{ 'scope-option--active': csvExportScope === 'tags' }"
            >
              <input
                v-model="csvExportScope"
                type="radio"
                name="csv-export-scope"
                value="tags"
                class="radio-input"
                @change="clearCsvExportStatus"
              />
              <span>{{ t('transfer.scopeTags') }}</span>
            </label>
            <label
              class="scope-option"
              :class="{ 'scope-option--active': csvExportScope === 'contacts' }"
            >
              <input
                v-model="csvExportScope"
                type="radio"
                name="csv-export-scope"
                value="contacts"
                class="radio-input"
                @change="clearCsvExportStatus"
              />
              <span>{{ t('transfer.scopeContacts') }}</span>
            </label>
          </div>
        </div>

        <div v-if="csvExportScope === 'tags'" class="stack-sm">
          <p class="field-hint">{{ t('transfer.selectTagsHint') }}</p>
          <p v-if="tagsStore.tags.length === 0" class="field-hint">
            {{ t('transfer.noTagsAvailable') }}
          </p>
          <div v-else class="checklist-scroll">
            <label v-for="tag in tagsStore.tags" :key="'csv-tag-' + tag" class="checklist-row">
              <input
                type="checkbox"
                class="checkbox-input"
                :value="tag"
                :checked="selectedCsvExportTags.includes(tag)"
                @change="toggleCsvExportTag(tag)"
              />
              <span>{{ formatTagLabel(tag) }}</span>
              <span class="badge badge--muted" style="margin-left: auto">{{
                tagCounts.get(tag) ?? 0
              }}</span>
            </label>
          </div>
        </div>

        <div v-else-if="csvExportScope === 'contacts'" class="stack-sm">
          <div class="row-wrap">
            <input
              v-model="csvExportContactQuery"
              type="search"
              class="input"
              style="flex: 1 1 200px"
              :placeholder="t('transfer.filterContactsPlaceholder')"
              :aria-label="t('transfer.filterContactsPlaceholder')"
            />
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              @click="selectAllVisibleCsvExportContacts"
            >
              {{ t('transfer.selectAllVisible') }}
            </button>
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              @click="clearSelectedCsvExportContacts"
            >
              {{ t('transfer.clearSelection') }}
            </button>
          </div>
          <div class="checklist-scroll">
            <label
              v-for="contact in filteredCsvExportContacts"
              :key="'csv-contact-' + contact.id"
              class="checklist-row"
            >
              <input
                type="checkbox"
                class="checkbox-input"
                :value="contact.id"
                :checked="selectedCsvExportContactIds.includes(contact.id)"
                @change="toggleCsvExportContact(contact.id)"
              />
              <span>
                <strong>{{ contact.displayName }}</strong>
                <span v-if="formatLegalName(contact)" class="field-hint">
                  — {{ formatLegalName(contact) }}</span
                >
              </span>
            </label>
          </div>
        </div>

        <p class="field-hint">
          {{ t('transfer.csvExportSummary', { contacts: csvExportPreviewBundle.contacts.length }) }}
        </p>

        <div class="stack-sm">
          <div class="row-wrap" style="align-items: flex-end; justify-content: space-between">
            <div>
              <span class="field-label">{{ t('transfer.csvColumnsLabel') }}</span>
              <p class="field-hint">{{ t('transfer.csvColumnsHint') }}</p>
            </div>
            <div class="row-wrap">
              <button type="button" class="btn btn-ghost btn-sm" @click="selectAllCsvFields">
                {{ t('transfer.csvSelectAll') }}
              </button>
              <button type="button" class="btn btn-ghost btn-sm" @click="clearCsvFields">
                {{ t('transfer.csvClear') }}
              </button>
            </div>
          </div>

          <div
            class="checklist-scroll csv-columns-scroll"
            role="group"
            :aria-label="t('transfer.csvColumnsLabel')"
            data-tour="csv-columns"
          >
            <label v-for="field in CSV_EXPORT_FIELDS" :key="field.key" class="checklist-row">
              <input
                type="checkbox"
                class="checkbox-input"
                :value="field.key"
                :checked="selectedCsvFieldKeys.includes(field.key)"
                @change="toggleCsvField(field.key)"
              />
              <span>{{ t(field.labelKey) }}</span>
            </label>
          </div>
        </div>

        <p v-if="csvExportError" class="field-error" role="alert">{{ csvExportError }}</p>
        <div v-if="csvExportSuccess" class="badge badge--success" role="status">
          {{ csvExportSuccess }}
        </div>

        <div class="row-wrap" data-tour="csv-export">
          <button type="button" class="btn btn-primary" @click="handleCsvExportDownload">
            {{ t('transfer.csvExportButton') }}
          </button>
        </div>
      </section>
    </div>
  </section>
</template>
