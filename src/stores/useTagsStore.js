/**
 * @fileoverview Pinia Setup Store for normalized tags with explicit Localbase persistence
 * and UUIDv7 `updatedAt` propagation on bulk tag updates.
 */

import { ref, toRaw } from 'vue'
import { defineStore } from 'pinia'
import {
  clearAllTags,
  getAllTags,
  normalizeTagsCollection,
  saveAllTags,
} from '../services/tagStorage.js'
import { normalizeTagKey } from '../utils/contactSearch.js'
import { generateUuidV7 } from '../utils/uuid.js'
import { useContactsStore } from './useContactsStore.js'
import { useUiStore } from './useUiStore.js'

/** @typedef {import('../types/models.js').Contact} Contact */

export const useTagsStore = defineStore('tags', () => {
  /** @type {import('vue').Ref<string[]>} */
  const tags = ref([])
  const isLoading = ref(false)
  const hasLoaded = ref(false)

  /**
   * Normalizes a raw tag key (`trim().toLowerCase()`).
   * @param {string} raw
   * @returns {string}
   */
  function normalizeTag(raw) {
    return normalizeTagKey(raw)
  }

  /**
   * Loads sorted normalized tag keys from IndexedDB.
   * @returns {Promise<string[]>}
   */
  async function loadTags() {
    isLoading.value = true
    try {
      tags.value = await getAllTags()
      hasLoaded.value = true
      return tags.value
    } catch (err) {
      const detail = err instanceof Error && err.message ? err.message : 'Failed to load tags.'
      useUiStore().showError(detail)
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Creates a new normalized tag if valid and not already present.
   * @param {string} rawName
   * @returns {Promise<string>}
   */
  async function createTag(rawName) {
    const normalized = normalizeTag(rawName)
    if (!normalized) {
      throw new Error('Tag name cannot be empty.')
    }
    if (tags.value.includes(normalized)) {
      return normalized
    }

    const previous = [...toRaw(tags.value)]
    try {
      tags.value = await saveAllTags([...previous, normalized])
      return normalized
    } catch (err) {
      tags.value = previous
      const detail = err instanceof Error && err.message ? err.message : 'Failed to create tag.'
      useUiStore().showError(detail)
      throw err
    }
  }

  /**
   * Renames an existing tag across the tags collection and all matching contacts,
   * refreshing `updatedAt` UUIDv7 only on modified contacts.
   * @param {string} oldTag
   * @param {string} newRawName
   * @returns {Promise<void>}
   */
  async function renameTag(oldTag, newRawName) {
    const source = normalizeTag(oldTag)
    const target = normalizeTag(newRawName)
    if (!source || !target || source === target) return

    const previousTags = [...toRaw(tags.value)]
    const contactsStore = useContactsStore()

    /** @type {Contact[]} */
    const modifiedContacts = []
    for (const contact of contactsStore.contacts) {
      const currentTags = Array.isArray(contact.tags) ? contact.tags.map(normalizeTag) : []
      if (!currentTags.includes(source)) continue

      const nextTags = [...new Set(currentTags.map((t) => (t === source ? target : t)))]
      modifiedContacts.push({
        ...structuredClone(toRaw(contact)),
        tags: nextTags,
        updatedAt: generateUuidV7(),
      })
    }

    try {
      const nextTagList = normalizeTagsCollection([
        ...previousTags.filter((t) => t !== source),
        target,
      ])
      await contactsStore.applyBulkTagUpdate(modifiedContacts)
      tags.value = await saveAllTags(nextTagList)
    } catch (err) {
      tags.value = previousTags
      const detail = err instanceof Error && err.message ? err.message : 'Failed to rename tag.'
      useUiStore().showError(detail)
      throw err
    }
  }

  /**
   * Merges `sourceTag` into `targetTag`, deduplicating tags and refreshing `updatedAt`
   * on affected contacts before removing `sourceTag`.
   * @param {string} sourceTag
   * @param {string} targetTag
   * @returns {Promise<void>}
   */
  async function mergeTags(sourceTag, targetTag) {
    const source = normalizeTag(sourceTag)
    const target = normalizeTag(targetTag)
    if (!source || !target || source === target) return
    await renameTag(source, target)
  }

  /**
   * Removes `tagToRemove` from the tags collection and strips it from all matching contacts
   * (updating `updatedAt` on modified contacts without deleting contacts).
   * @param {string} tagToRemove
   * @returns {Promise<void>}
   */
  async function deleteTag(tagToRemove) {
    const target = normalizeTag(tagToRemove)
    if (!target) return

    const previousTags = [...toRaw(tags.value)]
    const contactsStore = useContactsStore()

    /** @type {Contact[]} */
    const modifiedContacts = []
    for (const contact of contactsStore.contacts) {
      const currentTags = Array.isArray(contact.tags) ? contact.tags.map(normalizeTag) : []
      if (!currentTags.includes(target)) continue

      modifiedContacts.push({
        ...structuredClone(toRaw(contact)),
        tags: currentTags.filter((t) => t !== target),
        updatedAt: generateUuidV7(),
      })
    }

    try {
      await contactsStore.applyBulkTagUpdate(modifiedContacts)
      tags.value = await saveAllTags(previousTags.filter((t) => t !== target))
    } catch (err) {
      tags.value = previousTags
      const detail = err instanceof Error && err.message ? err.message : 'Failed to delete tag.'
      useUiStore().showError(detail)
      throw err
    }
  }

  /**
   * Merges incoming normalized tag keys from a JSON import into the official tags collection.
   * @param {string[]} incomingTags
   * @returns {Promise<string[]>}
   */
  async function syncTagsFromImport(incomingTags) {
    const merged = normalizeTagsCollection([...tags.value, ...(incomingTags ?? [])])
    if (merged.length === tags.value.length && merged.every((t, idx) => t === tags.value[idx])) {
      return tags.value
    }

    const previous = [...toRaw(tags.value)]
    try {
      tags.value = await saveAllTags(merged)
      return tags.value
    } catch (err) {
      tags.value = previous
      const detail =
        err instanceof Error && err.message ? err.message : 'Failed to sync imported tags.'
      useUiStore().showError(detail)
      throw err
    }
  }

  /**
   * Wipes all tags from IndexedDB and reactive state for the privacy wipe action.
   * @returns {Promise<void>}
   */
  async function wipeAllTags() {
    const previous = [...toRaw(tags.value)]
    try {
      await clearAllTags()
      tags.value = []
      hasLoaded.value = true
    } catch (err) {
      tags.value = previous
      const detail = err instanceof Error && err.message ? err.message : 'Failed to wipe tags.'
      useUiStore().showError(detail)
      throw err
    }
  }

  return {
    tags,
    isLoading,
    hasLoaded,
    normalizeTag,
    loadTags,
    createTag,
    renameTag,
    mergeTags,
    deleteTag,
    syncTagsFromImport,
    wipeAllTags,
  }
})
