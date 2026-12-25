/**
 * @fileoverview Canonical JSDoc data model contracts for Emergency Contact App.
 * Plain JavaScript only — no TypeScript syntax.
 */

/** Current JSON export/import bundle schema version. */
export const CONTACT_SCHEMA_VERSION = 1

/**
 * @typedef {Object} PhoneEntry
 * @property {string} id - UUIDv7 identifier for the phone entry
 * @property {string} label - Optional label (e.g., "Mobile", "Home", "Work")
 * @property {string} countryCode - Dialing prefix digits without '+' (e.g., "670", "64")
 * @property {string} number - Local/national phone number string as entered
 */

/**
 * @typedef {Object} EmailEntry
 * @property {string} id - UUIDv7 identifier for the email entry
 * @property {string} label - Optional label (e.g., "Personal", "Work")
 * @property {string} address - Email address
 */

/**
 * @typedef {Object} EmergencyContact
 * @property {string} id - Permanent UUIDv7 identifier
 * @property {string} linkedContactId - Source contact ID, or '' for manual entries
 * @property {string} name - Snapshot/fallback display name of emergency contact
 * @property {string} relationship - Relationship to primary contact (e.g., "Spouse", "Brother")
 * @property {string} email - Optional snapshot/fallback email address
 * @property {PhoneEntry[]} phones - Snapshot/fallback phone numbers for this emergency contact
 */

/**
 * @typedef {Object} Contact
 * @property {string} id - Permanent UUIDv7 identifier (never changes after creation)
 * @property {string} updatedAt - Mutable UUIDv7 timestamp (refreshed on edit or bulk tag update)
 * @property {string} displayName - REQUIRED primary display title
 * @property {string} firstName - Optional given name
 * @property {string} middleName - Optional middle name(s)
 * @property {string} lastName - Optional family/last name
 * @property {string} dateOfBirth - Optional date of birth in ISO format (YYYY-MM-DD), or empty string
 * @property {PhoneEntry[]} phones - Primary and secondary phone numbers
 * @property {EmailEntry[]} emails - Email addresses
 * @property {string} address - Multi-line residential address
 * @property {string} gpsCoordinates - Decimal lat,lng string (e.g., "-8.556856, 125.560314")
 * @property {string} medicalNotes - Critical allergies, blood type, medications, or medical alerts
 * @property {string} additionalNotes - General pastoral/overseer notes
 * @property {string[]} tags - Array of normalized tag keys (e.g., ["bidau", "elderly"])
 * @property {EmergencyContact[]} emergencyContacts - Nested emergency contact records
 */

/**
 * @typedef {Object} JsonExportBundle
 * @property {number} schemaVersion - Integer schema version (currently 1)
 * @property {string} exportedAt - UUIDv7 timestamp of export generation
 * @property {string[]} tags - Normalized tag keys included in the export
 * @property {Contact[]} contacts - Exported contact records
 */
