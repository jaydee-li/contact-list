<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '../composables/useI18n.js'
import { loadSettings, setDefaultGroup } from '../services/settingsStorage.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { useUiStore } from '../stores/useUiStore.js'
import { UNTAGGED_FILTER, formatTagLabel, normalizeTagKey } from '../utils/contactSearch.js'

const router = useRouter()
const { t } = useI18n()
const contactsStore = useContactsStore()
const tagsStore = useTagsStore()
const uiStore = useUiStore()

const newTagInput = ref('')
const createError = ref('')
const isSubmitting = ref(false)

/** @type {import('vue').Ref<{ tag: string, mode: 'rename' | 'merge' | 'delete' } | null>} */
const activeAction = ref(null)
const renameInput = ref('')
const renameError = ref('')
const mergeTarget = ref('')

const tagStats = computed(() => {
  const counts = new Map()
  let untagged = 0

  for (const contact of contactsStore.contacts) {
    const contactTags = Array.isArray(contact.tags)
      ? contact.tags.map(normalizeTagKey).filter(Boolean)
      : []

    if (contactTags.length === 0) {
      untagged += 1
      continue
    }

    for (const tag of new Set(contactTags)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }

  return { counts, untagged }
})

/**
 * Returns the number of contacts assigned to a given normalized tag.
 * @param {string} tag
 * @returns {number}
 */
function getTagCount(tag) {
  return tagStats.value.counts.get(tag) ?? 0
}

/**
 * Returns all existing tags except `excludedTag` for merge target selection.
 * @param {string} excludedTag
 * @returns {string[]}
 */
function getMergeTargets(excludedTag) {
  return tagsStore.tags.filter((item) => item !== excludedTag)
}

/**
 * Syncs active UI filter and persisted defaultGroup if a tag is renamed, merged, or deleted.
 * @param {string} oldTag
 * @param {string} nextTag
 */
function syncTagReferences(oldTag, nextTag) {
  if (uiStore.selectedTagFilter === oldTag) {
    uiStore.setSelectedTagFilter(nextTag)
  }
  if (loadSettings().defaultGroup === oldTag) {
    setDefaultGroup(nextTag)
  }
}

/**
 * Creates a normalized tag in the tags store.
 */
async function handleCreateTag() {
  createError.value = ''
  const normalized = normalizeTagKey(newTagInput.value)

  if (!normalized) {
    createError.value = t('tags.emptyError')
    return
  }

  if (tagsStore.tags.includes(normalized)) {
    createError.value = t('tags.duplicateError')
    return
  }

  isSubmitting.value = true
  try {
    await tagsStore.createTag(normalized)
    newTagInput.value = ''
  } catch {
    // Error banner handled by useTagsStore
  } finally {
    isSubmitting.value = false
  }
}

/**
 * Opens or toggles an inline action panel (`rename`, `merge`, `delete`) for a tag row.
 * @param {string} tag
 * @param {'rename' | 'merge' | 'delete'} mode
 */
function toggleAction(tag, mode) {
  if (activeAction.value?.tag === tag && activeAction.value?.mode === mode) {
    closeAction()
    return
  }

  activeAction.value = { tag, mode }
  renameError.value = ''

  if (mode === 'rename') {
    renameInput.value = tag
  } else if (mode === 'merge') {
    const candidates = getMergeTargets(tag)
    mergeTarget.value = candidates[0] ?? ''
  }
}

/**
 * Closes any active inline row action panel.
 */
function closeAction() {
  activeAction.value = null
  renameInput.value = ''
  renameError.value = ''
  mergeTarget.value = ''
}

/**
 * Submits an inline tag rename across the tags store and affected contacts.
 * @param {string} oldTag
 */
async function confirmRename(oldTag) {
  renameError.value = ''
  const normalized = normalizeTagKey(renameInput.value)

  if (!normalized) {
    renameError.value = t('tags.emptyError')
    return
  }

  if (normalized === oldTag) {
    closeAction()
    return
  }

  if (tagsStore.tags.includes(normalized)) {
    renameError.value = t('tags.renameExistsError')
    return
  }

  isSubmitting.value = true
  try {
    await tagsStore.renameTag(oldTag, normalized)
    syncTagReferences(oldTag, normalized)
    closeAction()
  } catch {
    // Error banner handled by useTagsStore
  } finally {
    isSubmitting.value = false
  }
}

/**
 * Submits an inline tag merge from `sourceTag` into `mergeTarget`.
 * @param {string} sourceTag
 */
async function confirmMerge(sourceTag) {
  const target = normalizeTagKey(mergeTarget.value)
  if (!target || target === sourceTag) return

  isSubmitting.value = true
  try {
    await tagsStore.mergeTags(sourceTag, target)
    syncTagReferences(sourceTag, target)
    closeAction()
  } catch {
    // Error banner handled by useTagsStore
  } finally {
    isSubmitting.value = false
  }
}

/**
 * Removes `tag` from all contacts (without deleting contacts) and deletes the tag key.
 * @param {string} tag
 */
async function confirmDelete(tag) {
  isSubmitting.value = true
  try {
    await tagsStore.deleteTag(tag)
    syncTagReferences(tag, '')
    closeAction()
  } catch {
    // Error banner handled by useTagsStore
  } finally {
    isSubmitting.value = false
  }
}

/**
 * Jumps to Home pre-filtered by the tapped tag (or untagged filter).
 * @param {string} tagFilter
 */
function jumpToHome(tagFilter) {
  uiStore.jumpToHomeWithTag(tagFilter)
  router.push({ name: 'home' })
}

onMounted(() => {
  if (!tagsStore.hasLoaded) {
    tagsStore.loadTags().catch(() => {
      // Error banner handled by useTagsStore
    })
  }
  if (!contactsStore.hasLoaded) {
    contactsStore.loadContacts().catch(() => {
      // Error banner handled by useContactsStore
    })
  }
})
</script>

<template>
  <section aria-labelledby="tags-view-title" class="stack">
    <header class="view-header">
      <div>
        <h1 id="tags-view-title" class="view-title">{{ t('views.tags.title') }}</h1>
        <p class="view-subtitle">{{ t('views.tags.subtitle') }}</p>
      </div>
    </header>

    <!-- Create New Tag Form -->
    <form
      class="tag-create-form"
      novalidate
      data-tour="tags-create"
      @submit.prevent="handleCreateTag"
    >
      <div class="field-group">
        <label for="new-tag-input" class="sr-only">{{ t('tags.createLabel') }}</label>
        <input
          id="new-tag-input"
          v-model="newTagInput"
          type="text"
          class="input"
          :class="{ 'input--invalid': Boolean(createError) }"
          :placeholder="t('tags.createPlaceholder')"
          @input="createError = ''"
        />
        <p v-if="createError" class="field-error" role="alert">{{ createError }}</p>
      </div>
      <button type="submit" class="btn btn-primary" :disabled="isSubmitting">
        {{ t('tags.createButton') }}
      </button>
    </form>

    <!-- Tag Directory List -->
    <ul class="tag-list" data-tour="tags-list">
      <li v-for="tag in tagsStore.tags" :key="tag" class="tag-row">
        <button
          type="button"
          class="tag-row__trigger"
          :title="t('tags.filterHint')"
          @click="jumpToHome(tag)"
        >
          <span class="tag-row__name">{{ formatTagLabel(tag) }}</span>
          <span class="badge">{{ getTagCount(tag) }}</span>
        </button>

        <div class="tag-row__actions">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :aria-expanded="activeAction?.tag === tag && activeAction?.mode === 'rename'"
            @click="toggleAction(tag, 'rename')"
          >
            {{ t('tags.renameButton') }}
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :disabled="tagsStore.tags.length < 2"
            :aria-expanded="activeAction?.tag === tag && activeAction?.mode === 'merge'"
            @click="toggleAction(tag, 'merge')"
          >
            {{ t('tags.mergeButton') }}
          </button>
          <button
            type="button"
            class="btn btn-danger-outline btn-sm"
            :aria-expanded="activeAction?.tag === tag && activeAction?.mode === 'delete'"
            @click="toggleAction(tag, 'delete')"
          >
            {{ t('tags.deleteButton') }}
          </button>
        </div>

        <!-- Inline Rename Panel -->
        <form
          v-if="activeAction?.tag === tag && activeAction?.mode === 'rename'"
          class="tag-inline-panel"
          novalidate
          @submit.prevent="confirmRename(tag)"
        >
          <div class="field-group" style="flex: 1 1 180px">
            <label :for="`rename-tag-${tag}`" class="sr-only">
              {{ t('tags.renameLabel', { tag: formatTagLabel(tag) }) }}
            </label>
            <input
              :id="`rename-tag-${tag}`"
              v-model="renameInput"
              type="text"
              class="input"
              :class="{ 'input--invalid': Boolean(renameError) }"
              @input="renameError = ''"
            />
            <p v-if="renameError" class="field-error" role="alert">{{ renameError }}</p>
          </div>
          <button type="submit" class="btn btn-primary btn-sm" :disabled="isSubmitting">
            {{ t('common.save') }}
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :disabled="isSubmitting"
            @click="closeAction"
          >
            {{ t('common.cancel') }}
          </button>
        </form>

        <!-- Inline Merge Panel -->
        <form
          v-else-if="activeAction?.tag === tag && activeAction?.mode === 'merge'"
          class="tag-inline-panel"
          @submit.prevent="confirmMerge(tag)"
        >
          <label :for="`merge-tag-${tag}`" class="field-label">
            {{ t('tags.mergeLabel', { tag: formatTagLabel(tag) }) }}
          </label>
          <select :id="`merge-tag-${tag}`" v-model="mergeTarget" class="select">
            <option value="" disabled>{{ t('tags.mergeSelectPlaceholder') }}</option>
            <option v-for="target in getMergeTargets(tag)" :key="target" :value="target">
              {{ formatTagLabel(target) }} ({{ getTagCount(target) }})
            </option>
          </select>
          <button
            type="submit"
            class="btn btn-primary btn-sm"
            :disabled="isSubmitting || !mergeTarget"
          >
            {{ t('tags.mergeConfirmButton') }}
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :disabled="isSubmitting"
            @click="closeAction"
          >
            {{ t('common.cancel') }}
          </button>
        </form>

        <!-- Inline Delete Confirmation Panel -->
        <div
          v-else-if="activeAction?.tag === tag && activeAction?.mode === 'delete'"
          class="tag-inline-panel confirm-box"
        >
          <p class="field-label">
            {{
              t('tags.deleteConfirmPrompt', {
                tag: formatTagLabel(tag),
                count: getTagCount(tag),
              })
            }}
          </p>
          <div class="row-wrap">
            <button
              type="button"
              class="btn btn-danger btn-sm"
              :disabled="isSubmitting"
              @click="confirmDelete(tag)"
            >
              {{ t('tags.deleteConfirmButton') }}
            </button>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              :disabled="isSubmitting"
              @click="closeAction"
            >
              {{ t('common.cancel') }}
            </button>
          </div>
        </div>
      </li>

      <!-- Untagged Summary Row -->
      <li class="tag-row tag-row--untagged">
        <button
          type="button"
          class="tag-row__trigger"
          :title="t('tags.filterHint')"
          @click="jumpToHome(UNTAGGED_FILTER)"
        >
          <span class="tag-row__name">{{ t('tags.untaggedLabel') }}</span>
          <span class="badge badge--muted">{{ tagStats.untagged }}</span>
        </button>
        <span class="field-hint">{{ t('tags.untaggedHint') }}</span>
      </li>
    </ul>

    <div v-if="tagsStore.tags.length === 0" class="empty-state">
      <p class="empty-state__title">{{ t('tags.emptyTitle') }}</p>
      <p class="field-hint">{{ t('tags.emptyDescription') }}</p>
    </div>
  </section>
</template>
