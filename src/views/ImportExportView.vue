<script setup>
import { computed, onMounted, ref, toRaw } from 'vue'
import ImportDiffReview from '../components/ImportDiffReview.vue'
import { useI18n } from '../composables/useI18n.js'
import { normalizeContactRecord } from '../services/contactStorage.js'
import {
  analyzeImportBundle,
  buildExportBundle,
  computeNewTagsToSync,
  downloadJsonBundle,
  formatExportFilename,
  formatLegalName,
  parseAndValidateImportJson,
} from '../services/jsonTransferService.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { formatTagLabel, normalizeTagKey } from '../utils/contactSearch.js'

/** @typedef {import('../types/models.js').Contact} Contact */
/** @typedef {import('../services/jsonTransferService.js').ExportScope} ExportScope */
/** @typedef {import('../services/jsonTransferService.js').ImportAnalysisResult} ImportAnalysisResult */

const { t } = useI18n()
const contactsStore = useContactsStore()
const tagsStore = useTagsStore()

/* ========================================================================
 * Export State
 * ======================================================================== */
/** @type {import('vue').Ref<ExportScope>} */
const exportScope = ref('all')
/** @type {import('vue').Ref<string[]>} */
const selectedExportTags = ref([])
/** @type {import('vue').Ref<string[]>} */
const selectedExportContactIds = ref([])
const exportContactQuery = ref('')
const exportError = ref('')
const exportSuccess = ref('')

const sortedContacts = computed(() =>
  contactsStore.contacts
    .slice()
    .sort((a, b) => a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' })),
)

const filteredExportContacts = computed(() => {
  const q = exportContactQuery.value.trim().toLowerCase()
  if (!q) return sortedContacts.value
  return sortedContacts.value.filter((c) => {
    const legal = formatLegalName(c).toLowerCase()
    return c.displayName.toLowerCase().includes(q) || legal.includes(q)
  })
})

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

const exportPreviewBundle = computed(() =>
  buildExportBundle({
    scope: exportScope.value,
    allContacts: contactsStore.contacts,
    allTags: tagsStore.tags,
    selectedTags: selectedExportTags.value,
    selectedContactIds: selectedExportContactIds.value,
  }),
)

/**
 * Toggles a tag in the export-by-tag selection.
 * @param {string} tag
 */
function toggleExportTag(tag) {
  exportError.value = ''
  exportSuccess.value = ''
  const normalized = normalizeTagKey(tag)
  if (selectedExportTags.value.includes(normalized)) {
    selectedExportTags.value = selectedExportTags.value.filter((item) => item !== normalized)
  } else {
    selectedExportTags.value = [...selectedExportTags.value, normalized]
  }
}

/**
 * Toggles an individual contact ID in the export-by-contacts selection.
 * @param {string} id
 */
function toggleExportContact(id) {
  exportError.value = ''
  exportSuccess.value = ''
  if (selectedExportContactIds.value.includes(id)) {
    selectedExportContactIds.value = selectedExportContactIds.value.filter((item) => item !== id)
  } else {
    selectedExportContactIds.value = [...selectedExportContactIds.value, id]
  }
}

/**
 * Selects all currently visible contacts in the specific-contacts export checklist.
 */
function selectAllVisibleExportContacts() {
  exportError.value = ''
  exportSuccess.value = ''
  const next = new Set(selectedExportContactIds.value)
  for (const c of filteredExportContacts.value) {
    next.add(c.id)
  }
  selectedExportContactIds.value = [...next]
}

/**
 * Clears selected contacts in the specific-contacts export checklist.
 */
function clearSelectedExportContacts() {
  exportError.value = ''
  exportSuccess.value = ''
  selectedExportContactIds.value = []
}

/**
 * Generates and downloads the `.json` export bundle for the active scope.
 */
function handleExportDownload() {
  exportError.value = ''
  exportSuccess.value = ''

  const bundle = exportPreviewBundle.value
  if (bundle.contacts.length === 0) {
    exportError.value = t('transfer.exportEmptyError')
    return
  }

  const filename = formatExportFilename()
  downloadJsonBundle(bundle, filename)
  exportSuccess.value = t('transfer.exportSuccess', {
    filename,
    count: bundle.contacts.length,
  })
}

/* ========================================================================
 * Import State (3-Stage Interactive Pipeline)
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

/**
 * Resets the import pipeline back to the initial file selection stage.
 */
function resetImportPipeline() {
  importStage.value = 'idle'
  importFileName.value = ''
  importParseError.value = ''
  importAnalysis.value = null
  reviewIndex.value = 0
  acceptedUpdates.value = []
  skippedUpdates.value = []
}

/**
 * Reads UTF-8 text from a selected browser File object.
 * @param {File} file
 * @returns {Promise<string>}
 */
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

/**
 * Parses, validates, and analyzes an uploaded `.json` file against local contacts.
 * @param {File | undefined | null} file
 */
async function processImportFile(file) {
  if (!file) return
  importParseError.value = ''
  importSuccessMessage.value = ''

  try {
    await ensureStoresLoaded()
    const rawText = await readFileAsText(file)
    const bundle = parseAndValidateImportJson(rawText)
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

/**
 * Handles file selection from the `<input type="file">` element.
 * @param {Event} event
 */
async function handleFileInputChange(event) {
  const input = /** @type {HTMLInputElement} */ (event.target)
  const file = input.files?.[0]
  await processImportFile(file)
  input.value = ''
}

/**
 * Handles drag-and-drop file selection on the import dropzone.
 * @param {DragEvent} event
 */
async function handleFileDrop(event) {
  const file = event.dataTransfer?.files?.[0]
  await processImportFile(file)
}

/**
 * Records the user's decision on the current conflict and advances to the next or summary.
 * @param {'accept' | 'skip'} decision
 */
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

/**
 * Commits all accepted new/updated contacts to Localbase and syncs new normalized tags.
 */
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

/**
 * Ensures contacts and tags stores are populated from IndexedDB before export/import operations.
 */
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
      <!-- 1. Multi-Scope Export Section -->
      <section class="form-section" aria-labelledby="export-section-title">
        <div>
          <h2 id="export-section-title" class="form-section__title">
            {{ t('transfer.exportTitle') }}
          </h2>
          <p class="field-hint">{{ t('transfer.exportHint') }}</p>
        </div>

        <div class="field-group">
          <span class="field-label">{{ t('transfer.scopeLabel') }}</span>
          <div class="scope-options" role="radiogroup" :aria-label="t('transfer.scopeLabel')">
            <label
              class="scope-option"
              :class="{ 'scope-option--active': exportScope === 'all' }"
            >
              <input
                v-model="exportScope"
                type="radio"
                name="export-scope"
                value="all"
                class="radio-input"
              />
              <span>{{ t('transfer.scopeAll') }}</span>
            </label>

            <label
              class="scope-option"
              :class="{ 'scope-option--active': exportScope === 'tags' }"
            >
              <input
                v-model="exportScope"
                type="radio"
                name="export-scope"
                value="tags"
                class="radio-input"
              />
              <span>{{ t('transfer.scopeTags') }}</span>
            </label>

            <label
              class="scope-option"
              :class="{ 'scope-option--active': exportScope === 'contacts' }"
            >
              <input
                v-model="exportScope"
                type="radio"
                name="export-scope"
                value="contacts"
                class="radio-input"
              />
              <span>{{ t('transfer.scopeContacts') }}</span>
            </label>
          </div>
        </div>

        <!-- Scope: By Tag / Group -->
        <div v-if="exportScope === 'tags'" class="stack-sm">
          <p class="field-hint">{{ t('transfer.selectTagsHint') }}</p>
          <p v-if="tagsStore.tags.length === 0" class="field-hint">
            {{ t('transfer.noTagsAvailable') }}
          </p>
          <div v-else class="checklist-scroll">
            <label v-for="tag in tagsStore.tags" :key="tag" class="checklist-row">
              <input
                type="checkbox"
                class="checkbox-input"
                :value="tag"
                :checked="selectedExportTags.includes(tag)"
                @change="toggleExportTag(tag)"
              />
              <span>{{ formatTagLabel(tag) }}</span>
              <span class="badge badge--muted" style="margin-left: auto">
                {{ tagCounts.get(tag) ?? 0 }}
              </span>
            </label>
          </div>
        </div>

        <!-- Scope: Specific Contacts -->
        <div v-else-if="exportScope === 'contacts'" class="stack-sm">
          <div class="row-wrap">
            <input
              v-model="exportContactQuery"
              type="search"
              class="input"
              style="flex: 1 1 200px"
              :placeholder="t('transfer.filterContactsPlaceholder')"
              :aria-label="t('transfer.filterContactsPlaceholder')"
            />
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              @click="selectAllVisibleExportContacts"
            >
              {{ t('transfer.selectAllVisible') }}
            </button>
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              @click="clearSelectedExportContacts"
            >
              {{ t('transfer.clearSelection') }}
            </button>
          </div>

          <div class="checklist-scroll">
            <label v-for="contact in filteredExportContacts" :key="contact.id" class="checklist-row">
              <input
                type="checkbox"
                class="checkbox-input"
                :value="contact.id"
                :checked="selectedExportContactIds.includes(contact.id)"
                @change="toggleExportContact(contact.id)"
              />
              <span>
                <strong>{{ contact.displayName }}</strong>
                <span v-if="formatLegalName(contact)" class="field-hint">
                  — {{ formatLegalName(contact) }}
                </span>
              </span>
            </label>
          </div>
        </div>

        <p class="field-hint">
          {{
            t('transfer.exportSummary', {
              contacts: exportPreviewBundle.contacts.length,
              tags: exportPreviewBundle.tags.length,
            })
          }}
        </p>

        <p v-if="exportError" class="field-error" role="alert">{{ exportError }}</p>
        <div v-if="exportSuccess" class="badge badge--success" role="status">
          {{ exportSuccess }}
        </div>

        <div class="row-wrap">
          <button type="button" class="btn btn-primary" @click="handleExportDownload">
            {{ t('transfer.exportButton') }}
          </button>
        </div>
      </section>

      <!-- 2. Interactive 3-Stage Import & Merge Section -->
      <section class="form-section" aria-labelledby="import-section-title">
        <div>
          <h2 id="import-section-title" class="form-section__title">
            {{ t('transfer.importTitle') }}
          </h2>
          <p class="field-hint">{{ t('transfer.importHint') }}</p>
        </div>

        <div v-if="importSuccessMessage" class="badge badge--success" role="status">
          {{ importSuccessMessage }}
        </div>

        <!-- Stage 1: File Upload & Validation -->
        <div v-if="importStage === 'idle'" class="stack-sm">
          <label
            for="import-json-input"
            class="import-dropzone"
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

          <p v-if="importParseError" class="field-error" role="alert">
            {{ importParseError }}
          </p>
        </div>

        <!-- Stage 2: Side-by-Side Conflict Diff Review -->
        <div v-else-if="importStage === 'review' && currentReviewItem" class="stack-sm">
          <span class="badge badge--muted" style="width: fit-content">
            {{ t('transfer.fileSelected', { name: importFileName }) }}
          </span>
          <ImportDiffReview
            :item="currentReviewItem"
            :current-index="reviewIndex"
            :total-count="importAnalysis?.modifiedContacts.length ?? 0"
            @accept="handleReviewDecision('accept')"
            @skip="handleReviewDecision('skip')"
            @cancel="resetImportPipeline"
          />
        </div>

        <!-- Stage 3: Final Pre-Import Summary & Confirmation -->
        <div v-else-if="importStage === 'summary' && importAnalysis" class="stack">
          <div class="stack-sm">
            <span class="badge badge--muted" style="width: fit-content">
              {{ t('transfer.fileSelected', { name: importFileName }) }}
            </span>
            <h3 class="form-section__title">{{ t('transfer.summaryTitle') }}</h3>
            <p class="field-hint">{{ t('transfer.summaryHint') }}</p>
          </div>

          <div class="import-summary-grid">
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
              <span class="summary-stat__value">{{ importAnalysis.unchangedContacts.length }}</span>
              <span class="summary-stat__label">{{ t('transfer.statUnchanged') }}</span>
            </div>
            <div class="summary-stat">
              <span class="summary-stat__value">{{ newTagsToSync.length }}</span>
              <span class="summary-stat__label">{{ t('transfer.statNewTags') }}</span>
            </div>
          </div>

          <div v-if="newTagsToSync.length > 0" class="row-wrap">
            <span class="field-label">{{ t('transfer.newTagsPreview') }}</span>
            <span v-for="tag in newTagsToSync" :key="tag" class="tag-pill tag-pill--accent">
              {{ formatTagLabel(tag) }}
            </span>
          </div>

          <p v-if="!hasCommitChanges" class="field-hint">
            {{ t('transfer.nothingToCommit') }}
          </p>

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
      </section>
    </div>
  </section>
</template>
