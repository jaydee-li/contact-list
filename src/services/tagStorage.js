/**
 * @fileoverview Localbase (IndexedDB) persistence service for normalized tag keys.
 * Exposes tag collections as sorted, deduplicated `string[]` arrays.
 */

import Localbase from 'localbase'
import { normalizeTagKey } from '../utils/contactSearch.js'

const DB_NAME = 'overseer-contact-manager'
const COLLECTION_NAME = 'tags'
const TAG_LIST_DOC_KEY = 'tag_list'

/** @type {Localbase | null} */
let dbInstance = null

/**
 * Returns the shared Localbase instance (with debug logging disabled).
 * @returns {Localbase}
 */
function getDb() {
  if (!dbInstance) {
    dbInstance = new Localbase(DB_NAME)
    dbInstance.config.debug = false
  }
  return dbInstance
}

/**
 * Normalizes, deduplicates, and alphabetically sorts an array of tag keys.
 * @param {unknown[]} rawTags
 * @returns {string[]}
 */
export function normalizeTagsCollection(rawTags) {
  if (!Array.isArray(rawTags)) return []
  const unique = new Set()
  for (const item of rawTags) {
    const normalized = normalizeTagKey(item)
    if (normalized) {
      unique.add(normalized)
    }
  }
  return [...unique].sort((a, b) => a.localeCompare(b))
}

/**
 * Loads all normalized tag keys from IndexedDB sorted alphabetically.
 * @returns {Promise<string[]>}
 */
export async function getAllTags() {
  const rows = await getDb().collection(COLLECTION_NAME).get()
  if (!Array.isArray(rows) || rows.length === 0) return []

  /** @type {string[]} */
  const collected = []
  for (const row of rows) {
    if (typeof row === 'string') {
      collected.push(row)
    } else if (row && typeof row === 'object' && Array.isArray(row.values)) {
      collected.push(...row.values)
    }
  }

  return normalizeTagsCollection(collected)
}

/**
 * Persists a deduplicated, sorted array of normalized tag keys to IndexedDB.
 * @param {string[]} tags
 * @returns {Promise<string[]>}
 */
export async function saveAllTags(tags) {
  const normalized = normalizeTagsCollection(tags)
  await getDb().collection(COLLECTION_NAME).doc(TAG_LIST_DOC_KEY).set({ values: normalized })
  return normalized
}

/**
 * Clears all stored tags from IndexedDB for the privacy wipe action.
 * @returns {Promise<void>}
 */
export async function clearAllTags() {
  await getDb().collection(COLLECTION_NAME).set([])
}
