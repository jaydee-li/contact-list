/**
 * @fileoverview English (`en`) UI dictionary for Overseer Contact Manager.
 */

export default {
  app: {
    title: 'Overseer Contact Manager',
  },
  common: {
    dismiss: 'Dismiss',
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save',
    delete: 'Delete',
  },
  nav: {
    ariaLabel: 'Primary navigation',
    home: 'Home',
    tags: 'Tags',
    add: 'Add Contact',
    transfer: 'Import / Export',
    settings: 'Settings',
  },
  views: {
    home: {
      title: 'Contacts',
      subtitle: 'Search, filter by tag, and reach contacts offline.',
    },
    tags: {
      title: 'Tags',
      subtitle: 'Create, rename, merge, and organize contact groups.',
    },
    add: {
      title: 'Add Contact',
      editTitle: 'Edit Contact',
      subtitle: 'Create or update a local contact record.',
    },
    transfer: {
      title: 'Import / Export',
      subtitle: 'Back up or merge contact bundles via .json files.',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Configure language, defaults, theme color, and local data.',
    },
  },
  settings: {
    preferencesTitle: 'App Preferences',
    languageLabel: 'Language',
    languageHint: 'Switch the interface between English and Tetun Dili.',
    defaultGroupLabel: 'Default Startup Group',
    defaultGroupHint: 'Pre-filter Home to this tag when the app starts.',
    allContactsOption: 'None / All Contacts',
    defaultCountryCodeLabel: 'Default Country Code',
    defaultCountryCodeHint: 'Pre-selected dialing prefix for new phone inputs and WhatsApp links.',
    themeTitle: 'Theme Color',
    baseColorLabel: 'Custom Base Color',
    baseColorHint:
      'Pick one color to derive background, high-contrast text, surfaces, and 180° opposite accent.',
    colorModeLabel: 'Fallback Mode (when no custom color is active)',
    darkMode: 'Dark',
    lightMode: 'Light',
    clearCustomColor: 'Use Fallback Mode',
    customColorActive: 'Custom color active',
    previewTitle: 'Live Theme Preview',
    previewDisplayName: 'Maria Soares',
    previewMutedText: 'Subtitle & muted metadata preview',
    previewAccentButton: 'Accent Action',
    resetSectionTitle: 'Reset App Settings',
    resetSectionDescription:
      'Clears device preferences (language, theme color, default group, and country code) from localStorage. Your contacts and tags in IndexedDB will not be touched.',
    resetButton: 'Reset App Settings',
    resetSuccess: 'App preferences have been reset to defaults.',
    dangerZoneTitle: 'Delete All Local Data (Privacy Wipe)',
    dangerZoneDescription:
      'Permanently deletes all contacts and tags from this device (IndexedDB) and clears any unsaved contact form draft.',
    wipeStepOneButton: 'Delete All Local Data',
    wipeConfirmTitle: 'Confirm Permanent Data Wipe',
    wipeConfirmPrompt:
      'This will permanently remove all local contacts, tags, and unsaved drafts from this device. Type DELETE to confirm.',
    wipeConfirmPlaceholder: 'Type DELETE',
    wipeConfirmWord: 'DELETE',
    wipeConfirmButton: 'Yes, Delete Everything',
    wipeSuccess: 'All local contacts, tags, and form drafts have been deleted.',
  },
  tags: {
    createLabel: 'New Tag Name',
    createPlaceholder: 'e.g., bidau, medical, elderly',
    createButton: 'Add Tag',
    emptyError: 'Please enter a tag name.',
    duplicateError: 'That tag already exists.',
    renameExistsError: 'That tag already exists. Use Merge to combine two tags.',
    untaggedLabel: 'Untagged',
    untaggedHint: 'Contacts with no assigned tags',
    emptyTitle: 'No tags yet',
    emptyDescription: 'Create your first tag above to organize contacts into groups.',
    renameButton: 'Rename',
    mergeButton: 'Merge',
    deleteButton: 'Delete',
    renameLabel: 'New name for "{tag}"',
    mergeLabel: 'Merge "{tag}" into',
    mergeSelectPlaceholder: 'Select target tag...',
    mergeConfirmButton: 'Merge Tags',
    deleteConfirmPrompt:
      'Remove "{tag}" from {count} contact(s)? Contacts themselves will not be deleted.',
    deleteConfirmButton: 'Remove Tag',
    filterHint: 'Tap to view in Home',
  },
}
