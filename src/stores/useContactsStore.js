/**
 * @fileoverview Pinia Setup Store for contacts with explicit Localbase synchronization
 * and clean state rollback on storage failures.
 */

import { ref, toRaw } from 'vue'
import { defineStore } from 'pinia'
import {
  clearAllContacts,
  deleteContact as removeContactFromStorage,
  getAllContacts,
  normalizeContactRecord,
  saveContact,
  saveContactsBulk,
} from '../services/contactStorage.js'
import { generateUuidV7 } from '../utils/uuid.js'
import { useUiStore } from './useUiStore.js'

/** @typedef {import('../types/models.js').Contact} Contact */

export const useContactsStore = defineStore('contacts', () => {
  /** @type {import('vue').Ref<Contact[]>} */
  const contacts = ref([])
  const isLoading = ref(false)
  const hasLoaded = ref(false)

  /**
   * Creates a plain deep snapshot of current contacts for rollback on storage failure.
   * @returns {Contact[]}
   */
  function snapshotContacts() {
    return JSON.parse(JSON.stringify(toRaw(contacts.value)))
  }

  /**
   * Restores a previous contacts snapshot and displays a visible error banner.
   * @param {Contact[]} previous
   * @param {unknown} err
   * @param {string} fallbackMessage
   */
  function rollback(previous, err, fallbackMessage) {
    contacts.value = previous
    const detail = err instanceof Error && err.message ? err.message : fallbackMessage
    useUiStore().showError(detail)
  }

  /**
   * Loads all contacts from IndexedDB via contactStorage.
   * @returns {Promise<Contact[]>}
   */
  async function loadContacts() {
    isLoading.value = true
    try {
      contacts.value = await getAllContacts()
      hasLoaded.value = true
      return contacts.value
    } catch (err) {
      const detail = err instanceof Error && err.message ? err.message : 'Failed to load contacts.'
      useUiStore().showError(detail)
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Creates and persists a new contact with generated UUIDv7 `id` and `updatedAt`.
   * @param {Partial<Contact>} payload
   * @returns {Promise<Contact>}
   */
  async function addContact(payload) {
    const previous = snapshotContacts()
    const nowId = generateUuidV7()
    const newContact = normalizeContactRecord({
      ...payload,
      id: nowId,
      updatedAt: generateUuidV7(),
    })

    try {
      const saved = await saveContact(newContact)
      contacts.value = [...contacts.value, saved]
      return saved
    } catch (err) {
      rollback(previous, err, 'Failed to save new contact.')
      throw err
    }
  }

  /**
   * Updates an existing contact, refreshing its `updatedAt` UUIDv7 timestamp.
   * @param {Contact} contact
   * @returns {Promise<Contact>}
   */
  async function updateContact(contact) {
    const previous = snapshotContacts()
    const updated = normalizeContactRecord({
      ...contact,
      updatedAt: generateUuidV7(),
    })

    try {
      const saved = await saveContact(updated)
      const index = contacts.value.findIndex((item) => item.id === saved.id)
      if (index === -1) {
        contacts.value = [...contacts.value, saved]
      } else {
        const next = contacts.value.slice()
        next[index] = saved
        contacts.value = next
      }
      return saved
    } catch (err) {
      rollback(previous, err, 'Failed to update contact.')
      throw err
    }
  }

  /**
   * Deletes a contact by ID from IndexedDB and reactive state.
   * @param {string} id
   * @returns {Promise<void>}
   */
  async function deleteContact(id) {
    const previous = snapshotContacts()
    try {
      await removeContactFromStorage(id)
      contacts.value = contacts.value.filter((item) => item.id !== id)
    } catch (err) {
      rollback(previous, err, 'Failed to delete contact.')
      throw err
    }
  }

  /**
   * Persists bulk-updated contacts (e.g., from tag rename/merge/delete) with rollback.
   * @param {Contact[]} updatedContacts
   * @returns {Promise<Contact[]>}
   */
  async function applyBulkTagUpdate(updatedContacts) {
    if (!updatedContacts.length) return []
    const previous = snapshotContacts()
    try {
      const saved = await saveContactsBulk(updatedContacts)
      const savedById = new Map(saved.map((item) => [item.id, item]))
      contacts.value = contacts.value.map((item) => savedById.get(item.id) ?? item)
      return saved
    } catch (err) {
      rollback(previous, err, 'Failed to update contacts for tag operation.')
      throw err
    }
  }

  /**
   * Upserts accepted contacts from JSON import with rollback on storage error.
   * @param {Contact[]} contactsToUpsert
   * @returns {Promise<Contact[]>}
   */
  async function importMergedContacts(contactsToUpsert) {
    if (!contactsToUpsert.length) return []
    const previous = snapshotContacts()
    try {
      const saved = await saveContactsBulk(contactsToUpsert)
      const byId = new Map(contacts.value.map((item) => [item.id, item]))
      for (const item of saved) {
        byId.set(item.id, item)
      }
      contacts.value = [...byId.values()]
      return saved
    } catch (err) {
      rollback(previous, err, 'Failed to import contacts.')
      throw err
    }
  }

  /**
   * Wipes all contacts from IndexedDB and reactive state for the privacy wipe action.
   * @returns {Promise<void>}
   */
  async function wipeAllContacts() {
    const previous = snapshotContacts()
    try {
      await clearAllContacts()
      contacts.value = []
      hasLoaded.value = true
    } catch (err) {
      rollback(previous, err, 'Failed to wipe local contacts.')
      throw err
    }
  }

  return {
    contacts,
    isLoading,
    hasLoaded,
    loadContacts,
    addContact,
    updateContact,
    deleteContact,
    applyBulkTagUpdate,
    importMergedContacts,
    wipeAllContacts,
  }
})
