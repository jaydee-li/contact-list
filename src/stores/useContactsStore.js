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
import { formatLegalName } from '../utils/contactSearch.js'
import { buildMailtoLink } from '../utils/phoneFormat.js'
import { generateUuidV7 } from '../utils/uuid.js'
import { useUiStore } from './useUiStore.js'

/** @typedef {import('../types/models.js').Contact} Contact */
/** @typedef {import('../types/models.js').EmergencyContact} EmergencyContact */
/** @typedef {import('../types/models.js').PhoneEntry} PhoneEntry */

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
   * Clones phone entries into plain objects with fresh IDs.
   * @param {PhoneEntry[] | null | undefined} phones
   * @returns {PhoneEntry[]}
   */
  function clonePhoneEntriesWithFreshIds(phones) {
    const source = Array.isArray(phones) ? phones : []
    return source.map((phone) => ({
      id: generateUuidV7(),
      label: String(phone?.label ?? ''),
      countryCode: String(phone?.countryCode ?? ''),
      number: String(phone?.number ?? ''),
    }))
  }

  /**
   * Returns a display label for a contact (displayName, then legal name, then empty string).
   * @param {Contact | null | undefined} contact
   * @returns {string}
   */
  function getContactDisplayLabel(contact) {
    const displayName = String(contact?.displayName ?? '').trim()
    if (displayName) return displayName
    return formatLegalName(contact)
  }

  /**
   * Returns the first valid email address from a contact, or ''.
   * @param {Contact | null | undefined} contact
   * @returns {string}
   */
  function getPrimaryEmailAddress(contact) {
    if (!contact || !Array.isArray(contact.emails)) return ''
    for (const email of contact.emails) {
      const address = String(email?.address ?? '').trim()
      if (address && buildMailtoLink(address)) return address
    }
    return ''
  }

  /**
   * Builds a snapshot payload from a source contact for linked emergency entries.
   * @param {Contact} sourceContact
   * @returns {{ name: string, email: string, phones: PhoneEntry[] }}
   */
  function snapshotFromSourceContact(sourceContact) {
    return {
      name: getContactDisplayLabel(sourceContact),
      email: getPrimaryEmailAddress(sourceContact),
      phones: clonePhoneEntriesWithFreshIds(sourceContact?.phones),
    }
  }

  /**
   * Compares phone arrays by visible value (ignores entry IDs).
   * @param {PhoneEntry[] | null | undefined} a
   * @param {PhoneEntry[] | null | undefined} b
   * @returns {boolean}
   */
  function phonesEqualByValue(a, b) {
    const aa = Array.isArray(a) ? a : []
    const bb = Array.isArray(b) ? b : []
    if (aa.length !== bb.length) return false
    for (let i = 0; i < aa.length; i += 1) {
      if (String(aa[i]?.countryCode ?? '') !== String(bb[i]?.countryCode ?? '')) return false
      if (String(aa[i]?.number ?? '') !== String(bb[i]?.number ?? '')) return false
      if (String(aa[i]?.label ?? '') !== String(bb[i]?.label ?? '')) return false
    }
    return true
  }

  /**
   * Finds contacts that contain an emergency contact linked to the given source ID.
   * @param {Contact[]} contactList
   * @param {string} sourceContactId
   * @returns {Contact[]}
   */
  function findContactsReferencing(contactList, sourceContactId) {
    const sourceId = String(sourceContactId ?? '')
    if (!sourceId) return []
    return (Array.isArray(contactList) ? contactList : []).filter((contact) => {
      if (!contact || contact.id === sourceId) return false
      const ecs = Array.isArray(contact.emergencyContacts) ? contact.emergencyContacts : []
      return ecs.some((ec) => String(ec?.linkedContactId ?? '') === sourceId)
    })
  }

  /**
   * Refreshes linked emergency snapshots on target contacts from a source contact.
   * Returns normalized clones only for targets that actually changed.
   * @param {Contact[]} targets
   * @param {Contact} sourceContact
   * @returns {Contact[]}
   */
  function refreshLinkedSnapshotsOnTargets(targets, sourceContact) {
    const sourceId = String(sourceContact?.id ?? '')
    if (!sourceId) return []
    const snapshot = snapshotFromSourceContact(sourceContact)

    /** @type {Contact[]} */
    const changed = []
    for (const target of Array.isArray(targets) ? targets : []) {
      if (!target || target.id === sourceId) continue
      let didChange = false
      const nextEmergencyContacts = (
        Array.isArray(target.emergencyContacts) ? target.emergencyContacts : []
      ).map((ec) => {
        if (String(ec?.linkedContactId ?? '') !== sourceId) return ec
        const same =
          String(ec?.name ?? '') === snapshot.name &&
          String(ec?.email ?? '') === snapshot.email &&
          phonesEqualByValue(ec?.phones, snapshot.phones)
        if (same) return ec
        didChange = true
        return {
          ...ec,
          name: snapshot.name,
          email: snapshot.email,
          phones: clonePhoneEntriesWithFreshIds(snapshot.phones),
        }
      })

      if (!didChange) continue
      changed.push(
        normalizeContactRecord({
          ...target,
          emergencyContacts: nextEmergencyContacts,
          updatedAt: generateUuidV7(),
        }),
      )
    }
    return changed
  }

  /**
   * Converts linked emergency entries referencing a deleted/missing source to manual snapshots.
   * Returns normalized clones only for targets that actually changed.
   * @param {Contact[]} targets
   * @param {string} sourceContactId
   * @param {{ name: string, email: string, phones: PhoneEntry[] } | null} [fallbackSnapshot]
   * @returns {Contact[]}
   */
  function convertBrokenLinksToManual(targets, sourceContactId, fallbackSnapshot = null) {
    const sourceId = String(sourceContactId ?? '')
    if (!sourceId) return []

    /** @type {Contact[]} */
    const changed = []
    for (const target of Array.isArray(targets) ? targets : []) {
      if (!target || target.id === sourceId) continue
      let didChange = false
      const nextEmergencyContacts = (
        Array.isArray(target.emergencyContacts) ? target.emergencyContacts : []
      ).map((ec) => {
        if (String(ec?.linkedContactId ?? '') !== sourceId) return ec
        didChange = true
        const snapshot = fallbackSnapshot ?? {
          name: String(ec?.name ?? ''),
          email: String(ec?.email ?? ''),
          phones: clonePhoneEntriesWithFreshIds(ec?.phones),
        }
        return {
          ...ec,
          linkedContactId: '',
          name: String(snapshot.name ?? ''),
          email: String(snapshot.email ?? ''),
          phones: clonePhoneEntriesWithFreshIds(snapshot.phones),
        }
      })

      if (!didChange) continue
      changed.push(
        normalizeContactRecord({
          ...target,
          emergencyContacts: nextEmergencyContacts,
          updatedAt: generateUuidV7(),
        }),
      )
    }
    return changed
  }

  /**
   * Attempts to restore previously persisted contact records after a partial failure.
   * Errors from restore attempts are intentionally swallowed.
   * @param {Contact[]} records
   * @returns {Promise<void>}
   */
  async function attemptRestoreContacts(records) {
    const list = Array.isArray(records)
      ? records.filter((c) => c && typeof c.id === 'string' && c.id)
      : []
    if (!list.length) return
    try {
      await saveContactsBulk(list)
    } catch {
      // Best-effort rollback; reactive state is restored separately.
    }
  }

  /**
   * Removes malformed self-links from a contact's emergency entries (defensive).
   * @param {Contact} contact
   * @returns {Contact}
   */
  function sanitizeSelfLinkedEmergencyContacts(contact) {
    if (!contact || typeof contact !== 'object') return contact
    const contactId = String(contact.id ?? '')
    const ecs = Array.isArray(contact.emergencyContacts) ? contact.emergencyContacts : []
    let didChange = false
    const nextEmergencyContacts = ecs.map((ec) => {
      const linkedId = String(ec?.linkedContactId ?? '')
      if (!linkedId || linkedId !== contactId) return ec
      didChange = true
      return {
        ...ec,
        linkedContactId: '',
      }
    })
    if (!didChange) return contact
    return normalizeContactRecord({
      ...contact,
      emergencyContacts: nextEmergencyContacts,
    })
  }

  /**
   * Refreshes outgoing linked emergency snapshots on a contact when source contacts exist.
   * Returns the original contact when no linked snapshots need updating.
   * @param {Contact} contact
   * @param {Map<string, Contact>} sourceById
   * @returns {Contact}
   */
  function refreshOutgoingLinkedSnapshots(contact, sourceById) {
    if (!contact || typeof contact !== 'object') return contact
    const ecs = Array.isArray(contact.emergencyContacts) ? contact.emergencyContacts : []
    let didChange = false

    const nextEmergencyContacts = ecs.map((ec) => {
      const linkedId = String(ec?.linkedContactId ?? '')
      if (!linkedId || linkedId === contact.id) {
        if (linkedId && linkedId === contact.id) {
          didChange = true
          return { ...ec, linkedContactId: '' }
        }
        return ec
      }
      const source = sourceById.get(linkedId)
      if (!source) return ec
      const snapshot = snapshotFromSourceContact(source)
      const same =
        String(ec?.name ?? '') === snapshot.name &&
        String(ec?.email ?? '') === snapshot.email &&
        phonesEqualByValue(ec?.phones, snapshot.phones)
      if (same) return ec
      didChange = true
      return {
        ...ec,
        name: snapshot.name,
        email: snapshot.email,
        phones: clonePhoneEntriesWithFreshIds(snapshot.phones),
      }
    })

    if (!didChange) return contact
    return normalizeContactRecord({
      ...contact,
      emergencyContacts: nextEmergencyContacts,
      updatedAt: generateUuidV7(),
    })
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
    const newContact = sanitizeSelfLinkedEmergencyContacts(
      normalizeContactRecord({
        ...payload,
        id: nowId,
        updatedAt: generateUuidV7(),
      }),
    )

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
   * Also refreshes linked emergency snapshots on contacts that reference the updated contact.
   * @param {Contact} contact
   * @returns {Promise<Contact>}
   */
  async function updateContact(contact) {
    const previous = snapshotContacts()
    const updated = sanitizeSelfLinkedEmergencyContacts(
      normalizeContactRecord({
        ...contact,
        updatedAt: generateUuidV7(),
      }),
    )

    /** @type {Contact[]} */
    let savedAffected = []
    let sourceSaved = false

    try {
      const sourceId = String(updated.id ?? '')
      const affectedTargets = findContactsReferencing(previous, sourceId)
      const affectedToSave = refreshLinkedSnapshotsOnTargets(affectedTargets, updated)

      const saved = await saveContact(updated)
      sourceSaved = true

      if (affectedToSave.length > 0) {
        savedAffected = await saveContactsBulk(affectedToSave)
      }

      const next = contacts.value.slice()
      const sourceIndex = next.findIndex((item) => item.id === saved.id)
      if (sourceIndex === -1) next.push(saved)
      else next[sourceIndex] = saved

      if (savedAffected.length > 0) {
        const affectedById = new Map(savedAffected.map((item) => [item.id, item]))
        for (let i = 0; i < next.length; i += 1) {
          const replacement = affectedById.get(next[i].id)
          if (replacement) next[i] = replacement
        }
      }

      contacts.value = next
      return saved
    } catch (err) {
      if (sourceSaved) {
        const previousSource = previous.find((item) => item.id === updated.id)
        if (previousSource) await attemptRestoreContacts([previousSource])
        if (savedAffected.length > 0) {
          const previousAffected = previous.filter((item) =>
            savedAffected.some((saved) => saved.id === item.id),
          )
          await attemptRestoreContacts(previousAffected)
        } else {
          // If source saved but affected save failed before/without bulk completion,
          // attempt to restore original affected targets by recomputing from previous.
          const affectedTargets = findContactsReferencing(previous, updated.id)
          await attemptRestoreContacts(affectedTargets)
        }
      }
      rollback(previous, err, 'Failed to update contact.')
      throw err
    }
  }

  /**
   * Deletes a contact by ID from IndexedDB and reactive state.
   * Linked emergency references are silently converted to manual snapshots before deletion.
   * @param {string} id
   * @returns {Promise<void>}
   */
  async function deleteContact(id) {
    const previous = snapshotContacts()
    const sourceId = String(id ?? '')
    const sourceContact = previous.find((item) => item.id === sourceId) ?? null

    /** @type {Contact[]} */
    let affectedToSave = []
    /** @type {Contact[]} */
    let savedAffected = []
    let affectedSaveAttempted = false

    try {
      if (sourceContact) {
        const affectedTargets = findContactsReferencing(previous, sourceId)
        affectedToSave = convertBrokenLinksToManual(
          affectedTargets,
          sourceId,
          snapshotFromSourceContact(sourceContact),
        )
        if (affectedToSave.length > 0) {
          affectedSaveAttempted = true
          // Save incrementally so we know exactly which records were persisted if a write fails mid-way.
          for (const contact of affectedToSave) {
            savedAffected.push(await saveContact(contact))
          }
        }
      }

      await removeContactFromStorage(sourceId)

      let next = contacts.value.filter((item) => item.id !== sourceId)
      if (savedAffected.length > 0) {
        const affectedById = new Map(savedAffected.map((item) => [item.id, item]))
        next = next.map((item) => affectedById.get(item.id) ?? item)
      }
      contacts.value = next
    } catch (err) {
      if (affectedSaveAttempted && affectedToSave.length > 0) {
        const intendedIds = new Set(affectedToSave.map((item) => item.id))
        const previousAffected = previous.filter((item) => intendedIds.has(item.id))
        await attemptRestoreContacts(previousAffected)
      }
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
   * After merge, refreshes linked emergency snapshots from imported/merged source contacts.
   * Missing linked sources are left as-is (snapshot fallback remains valid).
   * @param {Contact[]} contactsToUpsert
   * @returns {Promise<Contact[]>}
   */
  async function importMergedContacts(contactsToUpsert) {
    if (!contactsToUpsert.length) return []
    const previous = snapshotContacts()

    /** @type {Contact[]} */
    const saved = []
    /** @type {Contact[]} */
    const affectedToSave = []
    /** @type {Contact[]} */
    const refreshedAffected = []
    let refreshedSaveAttempted = false

    try {
      // Save incrementally so partial failures can be rolled back precisely.
      for (const contact of contactsToUpsert) {
        saved.push(
          await saveContact(sanitizeSelfLinkedEmergencyContacts(normalizeContactRecord(contact))),
        )
      }

      const mergedById = new Map(previous.map((item) => [item.id, item]))
      for (const item of saved) {
        mergedById.set(item.id, item)
      }

      // Refresh outgoing links on imported/merged records when their sources exist in merged state.
      /** @type {Map<string, Contact>} */
      const affectedToSaveById = new Map()
      for (const item of saved) {
        const refreshed = refreshOutgoingLinkedSnapshots(item, mergedById)
        if (refreshed !== item) {
          affectedToSaveById.set(refreshed.id, refreshed)
          mergedById.set(refreshed.id, refreshed)
        }
      }

      // Refresh other contacts that reference imported/merged source contacts.
      for (const source of saved) {
        const sourceForRefresh = mergedById.get(source.id) ?? source
        const affectedTargets = findContactsReferencing(
          [...mergedById.values()],
          sourceForRefresh.id,
        )
        const refreshed = refreshLinkedSnapshotsOnTargets(affectedTargets, sourceForRefresh)
        for (const item of refreshed) {
          affectedToSaveById.set(item.id, item)
          mergedById.set(item.id, item)
        }
      }

      affectedToSave.push(...affectedToSaveById.values())
      if (affectedToSave.length > 0) {
        refreshedSaveAttempted = true
        for (const contact of affectedToSave) {
          refreshedAffected.push(await saveContact(contact))
          mergedById.set(contact.id, contact)
        }
      }

      contacts.value = [...mergedById.values()]
      return saved
    } catch (err) {
      if (saved.length > 0) {
        const previousImported = previous.filter((item) => saved.some((s) => s.id === item.id))
        const previousImportedIds = new Set(previousImported.map((item) => item.id))
        const newlyInserted = saved.filter((item) => !previousImportedIds.has(item.id))

        // Restore pre-existing imported records to previous snapshots (best effort).
        await attemptRestoreContacts(previousImported)

        // Best effort cleanup for newly inserted records.
        for (const item of newlyInserted) {
          try {
            await removeContactFromStorage(item.id)
          } catch {
            // ignore
          }
        }
      }

      if (refreshedSaveAttempted && affectedToSave.length > 0) {
        const intendedIds = new Set(affectedToSave.map((item) => item.id))
        const previousAffected = previous.filter((item) => intendedIds.has(item.id))
        await attemptRestoreContacts(previousAffected)
      } else if (refreshedAffected.length > 0) {
        const previousAffected = previous.filter((item) =>
          refreshedAffected.some((s) => s.id === item.id),
        )
        await attemptRestoreContacts(previousAffected)
      }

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
