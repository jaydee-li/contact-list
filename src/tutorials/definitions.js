/**
 * @fileoverview Guided tutorial definitions for driver.js.
 *
 * Definitions are data-only and localized at runtime via `t(...)`.
 * No contact/tag data is created or mutated by tours.
 */

import { loadSettings } from '../services/settingsStorage.js'
import { buildCallLink } from '../utils/phoneFormat.js'

/** @typedef {'overview' | 'add-contact' | 'find-contact' | 'backup-restore' | 'import-data'} TutorialId */
/** @typedef {'idle' | 'review' | 'summary'} ImportStage */

/**
 * @typedef {Object} TutorialStepDefinition
 * @property {string} id
 * @property {string} [routeName] - Named route to visit before highlighting this step.
 * @property {string} [selector] - CSS selector for the highlighted element.
 * @property {string} titleKey
 * @property {string} descriptionKey
 * @property {'top' | 'right' | 'bottom' | 'left'} [side]
 * @property {'start' | 'center' | 'end'} [align]
 * @property {(ctx: TutorialContext) => boolean} [when] - Return false to skip this step.
 * @property {(ctx: TutorialContext) => void | Promise<void>} [beforeShow] - Optional UI prep (no data mutation).
 * @property {boolean} [allowInteraction] - Allow clicks on the highlighted element (default: read-only).
 * @property {ImportStage} [stage] - Import pipeline stage this step belongs to (`import-data` only).
 */

/**
 * @typedef {Object} TutorialDefinition
 * @property {TutorialId} id
 * @property {string} titleKey
 * @property {() => TutorialStepDefinition[]} getSteps
 */

/**
 * @typedef {Object} TutorialContext
 * @property {import('vue-router').Router} router
 * @property {() => string} t
 * @property {{ contacts?: Array<any> | { value?: Array<any> }, hasLoaded?: boolean | { value?: boolean } } | null} [contactsStore]
 * @property {{ tags?: Array<any> | { value?: Array<any> }, hasLoaded?: boolean | { value?: boolean } } | null} [tagsStore]
 * @property {{ closeContactDetail?: () => void, openContactDetail?: (id: string) => void, selectedContactId?: string | null } | null} [uiStore]
 * @property {boolean} [isOnline]
 * @property {boolean} [isStandalone]
 * @property {ImportStage} [importStage]
 */

/**
 * Reads contacts from a Pinia setup store (unwrapped array) or a ref-like shape.
 * @param {TutorialContext} ctx
 * @returns {Array<any>}
 */
function getContacts(ctx) {
  const contacts = ctx.contactsStore?.contacts
  if (Array.isArray(contacts)) return contacts
  if (Array.isArray(contacts?.value)) return contacts.value
  return []
}

/**
 * Reads tags from a Pinia setup store (unwrapped array) or a ref-like shape.
 * @param {TutorialContext} ctx
 * @returns {Array<any>}
 */
function getTags(ctx) {
  const tags = ctx.tagsStore?.tags
  if (Array.isArray(tags)) return tags
  if (Array.isArray(tags?.value)) return tags.value
  return []
}

/**
 * Returns true when at least one contact has a callable phone number.
 * @param {TutorialContext} ctx
 * @returns {boolean}
 */
function hasContactWithPhone(ctx) {
  return Boolean(findFirstContactWithPhone(ctx))
}

/**
 * Selects the same contact that HomeView uses for its first quick-action card.
 * @param {TutorialContext} ctx
 * @returns {any | null}
 */
function findFirstContactWithPhone(ctx) {
  const defaultCountryCode = loadSettings().defaultCountryCode
  const sorted = getContacts(ctx)
    .slice()
    .sort((a, b) =>
      String(a?.displayName ?? '').localeCompare(String(b?.displayName ?? ''), undefined, {
        sensitivity: 'base',
      }),
    )
  return (
    sorted.find(
      (contact) =>
        Array.isArray(contact?.phones) &&
        contact.phones.some((entry) => Boolean(buildCallLink(entry, defaultCountryCode))),
    ) ?? null
  )
}

export const TUTORIAL_IDS = /** @type {const} */ ([
  'overview',
  'add-contact',
  'find-contact',
  'backup-restore',
  'import-data',
])

/**
 * @returns {TutorialStepDefinition[]}
 */
function overviewSteps() {
  return [
    {
      id: 'settings',
      routeName: 'settings',
      selector: '[data-tour="settings-preferences"]',
      titleKey: 'tutorials.overview.steps.settings.title',
      descriptionKey: 'tutorials.overview.steps.settings.description',
      side: 'bottom',
      align: 'start',
    },
    // Conditional install step: present only while running in a browser (not standalone).
    {
      id: 'install-card',
      routeName: 'settings',
      selector: '[data-tour="settings-install"]',
      titleKey: 'tutorials.overview.steps.installCard.title',
      descriptionKey: 'tutorials.overview.steps.installCard.description',
      side: 'bottom',
      align: 'start',
      when(ctx) {
        return ctx.isStandalone !== true
      },
    },
    {
      id: 'bottom-nav',
      routeName: 'settings',
      selector: '[data-tour="bottom-nav"]',
      titleKey: 'tutorials.overview.steps.bottomNav.title',
      descriptionKey: 'tutorials.overview.steps.bottomNav.description',
      side: 'top',
      align: 'center',
    },
    {
      id: 'tags',
      routeName: 'tags',
      selector: '[data-tour="tags-create"]',
      titleKey: 'tutorials.overview.steps.tags.title',
      descriptionKey: 'tutorials.overview.steps.tags.description',
      side: 'bottom',
      align: 'start',
    },
    {
      id: 'add',
      routeName: 'add',
      selector: '[data-tour="form-display-name"]',
      titleKey: 'tutorials.overview.steps.add.title',
      descriptionKey: 'tutorials.overview.steps.add.description',
      side: 'bottom',
      align: 'start',
    },
    {
      id: 'search',
      routeName: 'home',
      selector: '[data-tour="home-filters"]',
      titleKey: 'tutorials.overview.steps.search.title',
      descriptionKey: 'tutorials.overview.steps.search.description',
      side: 'bottom',
      align: 'start',
    },
    {
      id: 'backups',
      routeName: 'transfer',
      selector: '[data-tour="json-card"]',
      titleKey: 'tutorials.overview.steps.backups.title',
      descriptionKey: 'tutorials.overview.steps.backups.description',
      side: 'top',
      align: 'start',
    },
  ]
}

/**
 * @returns {TutorialStepDefinition[]}
 */
function addContactSteps() {
  return [
    {
      id: 'display-name',
      routeName: 'add',
      selector: '[data-tour="form-display-name"]',
      titleKey: 'tutorials.addContact.steps.displayName.title',
      descriptionKey: 'tutorials.addContact.steps.displayName.description',
      side: 'bottom',
      align: 'start',
    },
    {
      id: 'phones',
      routeName: 'add',
      selector: '[data-tour="form-phones"]',
      titleKey: 'tutorials.addContact.steps.phones.title',
      descriptionKey: 'tutorials.addContact.steps.phones.description',
      side: 'bottom',
      align: 'start',
    },
    {
      id: 'tags',
      routeName: 'add',
      selector: '[data-tour="form-tags"]',
      titleKey: 'tutorials.addContact.steps.tags.title',
      descriptionKey: 'tutorials.addContact.steps.tags.description',
      side: 'bottom',
      align: 'start',
    },
    // Empty-tags detour: briefly visits Tags, then the following `gps` step
    // routes back to `add` where the auto-saved draft is restored.
    {
      id: 'go-to-tags',
      routeName: 'tags',
      selector: '[data-tour="tags-create"]',
      titleKey: 'tutorials.addContact.steps.goToTags.title',
      descriptionKey: 'tutorials.addContact.steps.goToTags.description',
      side: 'bottom',
      align: 'start',
      when(ctx) {
        return getTags(ctx).length === 0
      },
    },
    {
      id: 'gps',
      routeName: 'add',
      selector: '[data-tour="form-gps"]',
      titleKey: 'tutorials.addContact.steps.gps.title',
      descriptionKey: 'tutorials.addContact.steps.gps.description',
      side: 'top',
      align: 'start',
    },
    // Mutually exclusive online/offline GPS guidance steps.
    {
      id: 'map-picker',
      routeName: 'add',
      selector: '[data-tour="form-map-picker"]',
      titleKey: 'tutorials.addContact.steps.mapPicker.title',
      descriptionKey: 'tutorials.addContact.steps.mapPicker.description',
      side: 'top',
      align: 'start',
      when(ctx) {
        return ctx.isOnline === true
      },
    },
    {
      id: 'offline-gps',
      routeName: 'add',
      selector: '[data-tour="form-gps-offline"]',
      titleKey: 'tutorials.addContact.steps.offlineGps.title',
      descriptionKey: 'tutorials.addContact.steps.offlineGps.description',
      side: 'top',
      align: 'start',
      when(ctx) {
        return ctx.isOnline !== true
      },
    },
    {
      id: 'notes',
      routeName: 'add',
      selector: '[data-tour="form-notes"]',
      titleKey: 'tutorials.addContact.steps.notes.title',
      descriptionKey: 'tutorials.addContact.steps.notes.description',
      side: 'top',
      align: 'start',
    },
    {
      id: 'emergency-contacts',
      routeName: 'add',
      selector: '[data-tour="form-emergency"]',
      titleKey: 'tutorials.addContact.steps.emergencyContacts.title',
      descriptionKey: 'tutorials.addContact.steps.emergencyContacts.description',
      side: 'top',
      align: 'start',
    },
    {
      id: 'save',
      routeName: 'add',
      selector: '[data-tour="form-save"]',
      titleKey: 'tutorials.addContact.steps.save.title',
      descriptionKey: 'tutorials.addContact.steps.save.description',
      side: 'top',
      align: 'end',
    },
  ]
}

/**
 * @returns {TutorialStepDefinition[]}
 */
function findContactSteps() {
  return [
    {
      id: 'search',
      routeName: 'home',
      selector: '[data-tour="home-search"]',
      titleKey: 'tutorials.findContact.steps.search.title',
      descriptionKey: 'tutorials.findContact.steps.search.description',
      side: 'bottom',
      align: 'start',
    },
    {
      id: 'filter',
      routeName: 'home',
      selector: '[data-tour="home-tag-filter"]',
      titleKey: 'tutorials.findContact.steps.filter.title',
      descriptionKey: 'tutorials.findContact.steps.filter.description',
      side: 'bottom',
      align: 'start',
    },
    {
      id: 'open-card',
      routeName: 'home',
      selector: '[data-tour="home-results-grid"]',
      titleKey: 'tutorials.findContact.steps.openCard.title',
      descriptionKey: 'tutorials.findContact.steps.openCard.description',
      side: 'top',
      align: 'start',
      when(ctx) {
        return getContacts(ctx).length > 0
      },
    },
    {
      id: 'quick-actions',
      routeName: 'home',
      selector: '[data-tour="quick-card-actions"]',
      titleKey: 'tutorials.findContact.steps.quickActions.title',
      descriptionKey: 'tutorials.findContact.steps.quickActions.description',
      side: 'top',
      align: 'start',
      when: hasContactWithPhone,
    },
    {
      id: 'detail-actions',
      routeName: 'home',
      selector: '[data-tour="contact-detail-actions"]',
      titleKey: 'tutorials.findContact.steps.detailActions.title',
      descriptionKey: 'tutorials.findContact.steps.detailActions.description',
      side: 'top',
      align: 'start',
      when(ctx) {
        return getContacts(ctx).length > 0
      },
      async beforeShow(ctx) {
        const ui = ctx.uiStore
        if (!ui || getContacts(ctx).length === 0) return
        const target = findFirstContactWithPhone(ctx)
        const fallback = getContacts(ctx)
          .slice()
          .sort((a, b) =>
            String(a?.displayName ?? '').localeCompare(String(b?.displayName ?? ''), undefined, {
              sensitivity: 'base',
            }),
          )[0]
        const contact = target ?? fallback
        if (contact?.id && typeof ui.openContactDetail === 'function') {
          ui.openContactDetail(contact.id)
        }
      },
    },
    {
      id: 'empty-tip',
      routeName: 'home',
      selector: '[data-tour="home-empty-state"]',
      titleKey: 'tutorials.findContact.steps.emptyTip.title',
      descriptionKey: 'tutorials.findContact.steps.emptyTip.description',
      side: 'bottom',
      align: 'start',
      when(ctx) {
        return getContacts(ctx).length === 0
      },
    },
  ]
}

/**
 * @returns {TutorialStepDefinition[]}
 */
function backupRestoreSteps() {
  return [
    {
      id: 'json-card',
      routeName: 'transfer',
      selector: '[data-tour="json-card"]',
      titleKey: 'tutorials.backupRestore.steps.jsonCard.title',
      descriptionKey: 'tutorials.backupRestore.steps.jsonCard.description',
      side: 'bottom',
      align: 'start',
    },
    {
      id: 'json-export',
      routeName: 'transfer',
      selector: '[data-tour="json-export"]',
      titleKey: 'tutorials.backupRestore.steps.jsonExport.title',
      descriptionKey: 'tutorials.backupRestore.steps.jsonExport.description',
      side: 'bottom',
      align: 'start',
    },
    {
      id: 'csv-card',
      routeName: 'transfer',
      selector: '[data-tour="csv-card"]',
      titleKey: 'tutorials.backupRestore.steps.csvCard.title',
      descriptionKey: 'tutorials.backupRestore.steps.csvCard.description',
      side: 'top',
      align: 'start',
    },
    {
      id: 'csv-columns',
      routeName: 'transfer',
      selector: '[data-tour="csv-columns"]',
      titleKey: 'tutorials.backupRestore.steps.csvColumns.title',
      descriptionKey: 'tutorials.backupRestore.steps.csvColumns.description',
      side: 'top',
      align: 'start',
    },
    {
      id: 'import-hint',
      routeName: 'transfer',
      selector: '[data-tour="json-import"]',
      titleKey: 'tutorials.backupRestore.steps.importHint.title',
      descriptionKey: 'tutorials.backupRestore.steps.importHint.description',
      side: 'top',
      align: 'start',
    },
  ]
}

/**
 * Import tour follows the real pipeline order: idle → review (conflict diff) → summary/save.
 * `useTutorial.js` starts with idle + summary steps and inserts `diff` dynamically
 * when the review stage appears, skipping it when no modified contacts exist.
 * @returns {TutorialStepDefinition[]}
 */
function importDataSteps() {
  return [
    {
      id: 'choose-file',
      routeName: 'transfer',
      stage: 'idle',
      selector: '[data-tour="json-import-file"]',
      titleKey: 'tutorials.importData.steps.chooseFile.title',
      descriptionKey: 'tutorials.importData.steps.chooseFile.description',
      side: 'bottom',
      align: 'start',
      allowInteraction: true,
    },
    {
      id: 'diff',
      routeName: 'transfer',
      stage: 'review',
      selector: '[data-tour="json-import-diff"]',
      titleKey: 'tutorials.importData.steps.diff.title',
      descriptionKey: 'tutorials.importData.steps.diff.description',
      side: 'top',
      align: 'start',
      allowInteraction: true,
    },
    {
      id: 'summary',
      routeName: 'transfer',
      stage: 'summary',
      selector: '[data-tour="json-import-summary"]',
      titleKey: 'tutorials.importData.steps.summary.title',
      descriptionKey: 'tutorials.importData.steps.summary.description',
      side: 'top',
      align: 'start',
      allowInteraction: true,
    },
    {
      id: 'confirm',
      routeName: 'transfer',
      stage: 'summary',
      selector: '[data-tour="json-import-confirm"]',
      titleKey: 'tutorials.importData.steps.confirm.title',
      descriptionKey: 'tutorials.importData.steps.confirm.description',
      side: 'top',
      align: 'start',
      allowInteraction: true,
    },
  ]
}

/** @type {Record<TutorialId, TutorialDefinition>} */
export const TUTORIAL_DEFINITIONS = {
  overview: {
    id: 'overview',
    titleKey: 'tutorials.overview.title',
    getSteps: overviewSteps,
  },
  'add-contact': {
    id: 'add-contact',
    titleKey: 'tutorials.addContact.title',
    getSteps: addContactSteps,
  },
  'find-contact': {
    id: 'find-contact',
    titleKey: 'tutorials.findContact.title',
    getSteps: findContactSteps,
  },
  'backup-restore': {
    id: 'backup-restore',
    titleKey: 'tutorials.backupRestore.title',
    getSteps: backupRestoreSteps,
  },
  'import-data': {
    id: 'import-data',
    titleKey: 'tutorials.importData.title',
    getSteps: importDataSteps,
  },
}

/**
 * @param {string} id
 * @returns {id is TutorialId}
 */
export function isTutorialId(id) {
  return Object.prototype.hasOwnProperty.call(TUTORIAL_DEFINITIONS, id)
}
