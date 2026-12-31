/**
 * @fileoverview English (`en`) UI dictionary for Emergency Contact App.
 */

export default {
  app: {
    title: 'Emergency Contact App',
  },
  common: {
    dismiss: 'Dismiss',
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save',
    delete: 'Delete',
    backToTop: 'Back to top',
  },
  nav: {
    ariaLabel: 'Primary navigation',
    home: 'Search',
    tags: 'Tags',
    add: 'Add Contact',
    transfer: 'Backups',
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
      title: 'Backups',
      subtitle: 'Create backups and updates for contacts in .json .csv and .vcard formates',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Configure language, defaults, theme color, and local data.',
    },
  },
  settings: {
    versionBadge: 'App Version {version}',
    preferencesTitle: 'App Preferences',
    languageLabel: 'Language',
    languageHint: 'Switch the interface between English and Tetun Dili.',
    defaultGroupLabel: 'Default Startup Tag',
    defaultGroupHint:
      'Select which tag/group is selected by default when you first open the app to the "Search" tab.',
    allContactsOption: 'None / All Contacts',
    defaultCountryCodeLabel: 'Default Country Code',
    defaultCountryCodeHint: 'Pre-selected dialing prefix for new phone inputs and WhatsApp links.',
    customCountryCodeOption: 'Other (custom...)',
    customCountryCodeLabel: 'Custom country code',
    customCountryCodePlaceholder: 'e.g., 886',
    themeTitle: 'Theme Color',
    baseColorLabel: 'Custom Base Color',
    baseColorHint: 'Select one color that will be used as the theme color for the entire app.',
    colorModeLabel: 'Select Standard Colors (when no custom color is active)',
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
      'Clears device preferences (language, theme color, default group, and country code). Your contacts and tags will not be deleted.',
    resetButton: 'Reset App Settings',
    resetSuccess: 'App preferences have been reset to defaults.',
    installUnavailableHint:
      'If the Install button is not shown, use your browser menu (e.g. "Install app" or "Add to Home Screen").',
    tutorialsTitle: 'Tutorials',
    tutorialsHint:
      'Take a quick guided tour. You can close a tutorial at any time and nothing will be changed in your contacts.',
    tutorials: {
      showWelcomeAgain: 'Show welcome again',
      overview: {
        label: 'App Overview',
        description: 'A few quick steps tour of the main tabs and what each one does.',
      },
      addContact: {
        label: 'Add a Contact',
        description: 'Learn how to fill in a contact and save it for offline use.',
      },
      findContact: {
        label: 'Find & Reach Someone',
        description: 'Search, filter, and use Call, SMS, WhatsApp, or map actions.',
      },
      backupRestore: {
        label: 'Backup & Restore',
        description: 'Export JSON/CSV backups and learn where import fits in.',
      },
      importData: {
        label: 'Import Contacts to Start',
        description: 'Step through importing a .json backup, reviewing changes, and saving.',
      },
    },
    dangerZoneTitle: 'Delete All Local Data (Privacy Wipe)',
    dangerZoneDescription: 'Permanently deletes all contacts and tags from this device.',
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
    createPlaceholder: 'e.g., Bidau, medical, elderly',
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
  contactForm: {
    identityTitle: 'Identity',
    displayNameLabel: 'Display Name',
    displayNamePlaceholder: 'e.g., Maria Soares',
    displayNameRequiredError: 'Display Name is required.',
    firstNameLabel: 'First Name',
    firstNamePlaceholder: 'Optional',
    middleNameLabel: 'Middle Name',
    middleNamePlaceholder: 'Optional',
    lastNameLabel: 'Last Name',
    lastNamePlaceholder: 'Optional',
    dateOfBirthLabel: 'Date of Birth',
    dateOfBirthHint: 'Optional.',
    tagsTitle: 'Tags & Groups',
    tagsHint:
      'Assign official tags from your directory. Need a new tag? Create it in the Tags tab — your draft is kept automatically.',
    noTagsHint: 'No tags exist yet.',
    goToTagsLink: 'Create tags in Tags tab',
    phonesTitle: 'Phone Numbers',
    addPhoneButton: 'Add Phone',
    addAnotherPhoneButton: 'Add Another Phone',
    noPhonesHint: 'No phone numbers added yet.',
    countryCodeLabel: 'Country Code',
    customCountryCodeOption: 'Other (custom...)',
    customCountryCodeLabel: 'Custom code',
    customCountryCodePlaceholder: 'e.g., 886',
    phoneNumberLabel: 'Phone Number',
    phoneNumberPlaceholder: 'e.g., 7723 4567',
    entryLabel: 'Label',
    phoneLabelPlaceholder: 'Mobile, Home, Work...',
    removeButton: 'Remove',
    moveUp: 'Move up',
    moveDown: 'Move down',
    moveUpAria: 'Move {item} up',
    moveDownAria: 'Move {item} down',
    primaryPhoneHint: 'The first phone number is used for quick Call, SMS, and WhatsApp actions.',
    emailsTitle: 'Email Addresses',
    addEmailButton: 'Add Email',
    addAnotherEmailButton: 'Add Another Email',
    noEmailsHint: 'No email addresses added yet.',
    emailAddressLabel: 'Email Address',
    emailAddressPlaceholder: 'name@example.com',
    emailLabelPlaceholder: 'Personal, Work...',
    locationTitle: 'Location & GPS',
    addressLabel: 'Residential Address',
    addressPlaceholder: 'Street, aldeia, suco, landmarks...',
    gpsLabel: 'GPS Coordinates',
    gpsPlaceholder: 'e.g., -8.556856, 125.560314',
    gpsHint:
      'Enter or paste decimal "latitude, longitude" offline, or pick on the map when online.',
    gpsValidBadge: 'Valid coordinates ({lat}, {lng})',
    gpsInvalidHint: 'Expected decimal "lat, lng" format (e.g., -8.556856, 125.560314).',
    pickOnMapButton: 'Pick on Map',
    offlineMapNotice: 'Offline — enter coordinates manually',
    notesTitle: 'Medical & Additional Notes',
    medicalNotesLabel: 'Medical Notes',
    medicalNotesPlaceholder: 'Allergies, blood type, medications, urgent medical alerts...',
    additionalNotesLabel: 'Additional Notes',
    additionalNotesPlaceholder: 'General notes...',
    emergencyTitle: 'Emergency Contacts',
    addEmergencyButton: 'Add Emergency Contact',
    addAnotherEmergencyButton: 'Add Another Emergency Contact',
    noEmergencyHint: 'No emergency contacts added yet.',
    emergencyCardTitle: 'Emergency Contact #{index}',
    emergencyNameLabel: 'Name',
    emergencyNamePlaceholder: 'e.g., Jose Soares',
    emergencyRelationshipLabel: 'Relationship',
    emergencyRelationshipPlaceholder: 'e.g., Spouse, Brother',
    emergencyEmailLabel: 'Email',
    emergencyPhonesLabel: 'Emergency Phone Numbers',
    linkExistingLabel: 'Link existing contact',
    linkExistingPlaceholder: 'Search contacts by name, phone, or email...',
    linkedToLabel: 'Linked to {name}',
    unlinkButton: 'Unlink',
    linkedManagedHint:
      'Name, email, and phone numbers come from the linked contact. Update them in that contact.',
    linkNoMatches: 'No matching contacts.',
    linkNoContacts: 'No other contacts available to link.',
    clearButton: 'Clear',
    cancelButton: 'Cancel',
    saveButton: 'Save Contact',
    savingButton: 'Saving...',
    draftRestoredBadge: 'Unsaved draft restored',
    notFoundError: 'Contact not found. It may have been deleted.',
    backToHome: 'Back to Contacts',
  },
  mapPicker: {
    title: 'Pick Location on Map',
    closeLabel: 'Close map picker',
    searchLabel: 'Search place or street',
    searchPlaceholder: 'Search street, suco, or landmark (e.g., Bidau, Dili)...',
    searchButton: 'Search',
    searching: 'Searching...',
    noResults: 'No matching places found. Try a broader search or tap the map directly.',
    searchError: 'Unable to search places right now. You can still tap or drag the pin on the map.',
    offlineWarning:
      'You appear to be offline. Map tiles and place search require an internet connection.',
    instructions: 'Tap anywhere on the map or drag the pin to adjust coordinates.',
    selectedCoordsLabel: 'Selected Coordinates',
    useCoordinatesButton: 'Use Coordinates',
  },
  home: {
    searchLabel: 'Search contacts',
    searchPlaceholder: 'Search name, phone, email, address, notes, tag...',
    clearSearchLabel: 'Clear search',
    tagFilterLabel: 'Filter by tag',
    allContactsOption: 'All Contacts ({count})',
    resultsCount: 'Showing {shown} of {total} contacts',
    clearFilters: 'Clear filters',
    loading: 'Loading contacts...',
    emptyDirectoryTitle: 'No contacts yet',
    emptyDirectoryDescription: 'Add your first contact or import from a backup file.',
    addFirstContact: 'Add Contact',
    emptyFilteredTitle: 'No matching contacts',
    emptyFilteredDescription: 'Try adjusting your search text or selected tag filter.',
    emptyOnboarding: {
      title: 'Want a quick start?',
      tourAddFirst: 'Tour: Add your first contact',
      tourImport: 'Tour: Import from .json',
      skip: 'Skip for now',
    },
  },
  quickCard: {
    call: 'Call',
    sms: 'SMS',
    whatsapp: 'WhatsApp',
    openDetails: 'Open details for {name}',
  },
  contactDetail: {
    closeLabel: 'Close contact details',
    editButton: 'Edit',
    deleteButton: 'Delete',
    deleteConfirmPrompt: 'Delete "{name}" permanently from this device?',
    deleteConfirmButton: 'Yes, Delete',
    personalDetailsTitle: 'Personal Details',
    dateOfBirthLabel: 'Date of Birth',
    directContactTitle: 'Direct Contact',
    locationTitle: 'Location & GPS',
    openMapHint: 'Open in Maps',
    medicalNotesTitle: 'Medical Notes',
    additionalNotesTitle: 'Additional Notes',
    emergencyContactsTitle: 'Emergency Contacts',
    noExtraDetails: 'No additional contact details recorded.',
  },
  transfer: {
    jsonCardTitle: 'JSON Backup (.json)',
    jsonCardHint:
      'Export a full-fidelity JSON backup or import/merge a JSON backup file. This card has its own export scope.',
    exportTitle: 'Export JSON Backup',
    exportHint:
      'Download a portable local backup for all contacts, selected tags, or specific people.',
    scopeLabel: 'Export Scope',
    scopeAll: 'All Contacts',
    scopeTags: 'By Tag / Group',
    scopeContacts: 'Specific Contacts',
    selectTagsHint: 'Select one or more tags to export matching contacts:',
    noTagsAvailable: 'No tags available yet.',
    filterContactsPlaceholder: 'Filter contacts by name...',
    selectAllVisible: 'Select All',
    clearSelection: 'Clear',
    exportSummary: '{contacts} contact(s) and {tags} tag(s) ready to export.',
    exportButton: 'Download Backup File (.json)',
    exportEmptyError: 'Select at least one contact to export.',
    exportSuccess: 'Downloaded {filename} ({count} contact(s)).',
    importTitle: 'Import & Merge (.json)',
    importHint:
      'Upload backup file (.json). Changed contacts are reviewed side-by-side before saving.',
    dropzoneTitle: 'Choose a Backup File (.json)',
    dropzoneSubtitle: 'Tap to browse local files on this device',
    fileSelected: 'Loaded file: {name}',
    summaryTitle: 'Pre-Import Summary',
    summaryHint: 'Review the totals below before committing changes to your local directory.',
    statNew: 'New contacts to add',
    statAccepted: 'Updates accepted',
    statSkipped: 'Updates skipped',
    statUnchanged: 'Unchanged contacts',
    statNewTags: 'New normalized tags to sync',
    newTagsPreview: 'Tags to add:',
    nothingToCommit: 'No new contacts, accepted updates, or new tags to save.',
    confirmImportButton: 'Confirm & Save Import',
    importingButton: 'Importing...',
    cancelImportButton: 'Cancel Import',
    importSuccess:
      'Import complete: added {added} and updated {updated} contact(s), synced {tags} new tag(s).',
    csvCardTitle: 'CSV Export (.csv)',
    csvCardHint:
      'Export a spreadsheet with its own scope and selectable columns. CSV is export-only, can be used for spreadsheet creation.',
    csvScopeLabel: 'CSV Export Scope',
    csvExportSummary: '{contacts} contact(s) ready for CSV export.',
    csvColumnsLabel: 'CSV Columns',
    csvColumnsHint: 'Choose which columns to include in the spreadsheet export.',
    csvSelectAll: 'Select All',
    csvClear: 'Clear',
    csvExportButton: 'Download Spreadsheet (.csv)',
    csvNoColumnsError: 'Select at least one column to export.',
    csvExportSuccess: 'Downloaded {filename} ({count} contact(s)).',
    csvFields: {
      displayName: 'Display Name',
      fullName: 'Full Name',
      dateOfBirth: 'Date of Birth',
      phones: 'Phone Numbers',
      emails: 'Email Addresses',
      tags: 'Groups / Tags',
      address: 'Address',
      gpsCoordinates: 'GPS Coordinates',
      emergencyContacts: 'Emergency Contacts',
      medicalNotes: 'Medical Notes',
      additionalNotes: 'Additional Notes',
      dateCreated: 'Date Created',
      lastUpdated: 'Last Time Updated',
    },
  },
  diffReview: {
    progress: 'Conflict {current} of {total}',
    incomingNewer: 'Incoming is newer',
    existingNewer: 'Existing is newer',
    sameOrUnknown: 'Timestamps match or unavailable',
    existingTimestampLabel: 'Local: {time}',
    incomingTimestampLabel: 'Incoming: {time}',
    colField: 'Field',
    colExisting: 'Existing / Old',
    colIncoming: 'Incoming / New',
    emptyValue: '—',
    acceptButton: 'Accept Incoming Update',
    skipButton: 'Keep Existing (Skip)',
    fields: {
      displayName: 'Display Name',
      firstName: 'First Name',
      middleName: 'Middle Name',
      lastName: 'Last Name',
      dateOfBirth: 'Date of Birth',
      phones: 'Phone Numbers',
      emails: 'Email Addresses',
      address: 'Address',
      gpsCoordinates: 'GPS Coordinates',
      medicalNotes: 'Medical Notes',
      additionalNotes: 'Additional Notes',
      tags: 'Tags',
      emergencyContacts: 'Emergency Contacts',
    },
  },
  tutorials: {
    common: {
      next: 'Next',
      prev: 'Back',
      done: 'Done',
      close: 'Close tutorial',
      progress: '{current} of {total}',
    },
    overview: {
      title: 'App Overview',
      steps: {
        settings: {
          title: 'Start in Settings',
          description:
            'Set your language, theme, and defaults here. You can also reopen tutorials anytime.',
        },
        installCard: {
          title: 'Install for offline use',
          description:
            'Add this app to your Home Screen or desktop so your contacts stay available without a connection.',
        },
        bottomNav: {
          title: 'Navigate between pages',
          description:
            'Use this bottom bar to switch pages. The next steps will jump to those other pages to show where each feature lives.',
        },
        tags: {
          title: 'Create tags first',
          description:
            'On the Tags page: tags help organize people into groups. Create them here before assigning them to contacts.',
        },
        add: {
          title: 'Add a contact',
          description:
            'On the Add Contact page: save names, phones, GPS, notes, and emergency contacts for offline use.',
        },
        search: {
          title: 'Find and reach people',
          description:
            'On the Search page: search and filter your directory, then tap a card for details or quick Call/SMS/WhatsApp actions.',
        },
        backups: {
          title: 'Back up and restore',
          description:
            'On the Backups page: export JSON/CSV backups or import a .json file to safely merge contacts on this device.',
        },
      },
    },
    addContact: {
      title: 'Add a Contact',
      steps: {
        displayName: {
          title: 'Start with a display name',
          description:
            'This is the only required field. Use a name you will recognize quickly in an emergency.',
        },
        phones: {
          title: 'Add phone numbers',
          description:
            'Add one or more numbers. The first number is used for quick Call, SMS, and WhatsApp actions.',
        },
        tags: {
          title: 'Choose tags',
          description:
            'Pick from existing tags to group this contact. If none exist yet, create them in the Tags tab—your draft is saved automatically.',
        },
        gps: {
          title: 'Add a location (optional)',
          description: 'Type GPS coordinates offline, or use the map picker when you are online.',
        },
        mapPicker: {
          title: 'Pick a spot on the map',
          description:
            'When online, tap Pick on Map to search a place and drop a pin. It is completely optional.',
        },
        offlineGps: {
          title: 'Offline? Paste coordinates',
          description:
            'No connection needed: paste decimal "latitude, longitude" straight into the GPS field.',
        },
        notes: {
          title: 'Medical and additional notes',
          description:
            'Record allergies, blood type, medications, or medical alerts in Medical Notes, plus any extra context in Additional Notes.',
        },
        emergencyContacts: {
          title: 'Add emergency contacts',
          description:
            'Add a name, relationship, email, and one or more phone numbers—or search and link an already created contact so their details stay synced.',
        },
        save: {
          title: 'Save when ready',
          description:
            'Tap Save Contact to keep this record on this device. You can come back and edit it anytime.',
        },
        goToTags: {
          title: 'Need tags first?',
          description:
            'Go to Tags to create one now. Don’t worry—your contact draft is saved and will be here when you return.',
        },
      },
    },
    findContact: {
      title: 'Find & Reach Someone',
      steps: {
        search: {
          title: 'Search quickly',
          description:
            'Type a name, phone, email, address, note, or tag to find the right person fast.',
        },
        filter: {
          title: 'Filter by tag',
          description: 'Narrow the list by group. Search and tag filter work together.',
        },
        openCard: {
          title: 'Open a contact card',
          description:
            'Tap a card to see full details. You can also use quick actions right from the card.',
        },
        quickActions: {
          title: 'Reach out in one tap',
          description: 'Use Call, SMS, or WhatsApp from the card when a phone number is available.',
        },
        detailActions: {
          title: 'More actions in details',
          description:
            'From details you can edit, delete, or open GPS directions when coordinates are saved.',
        },
        emptyTip: {
          title: 'No contacts to search yet',
          description:
            'Add your first contact or import a .json backup to try search and quick actions. You can start those tours from Settings or the empty screen.',
        },
      },
    },
    backupRestore: {
      title: 'Backup & Restore',
      steps: {
        jsonCard: {
          title: 'JSON backup keeps everything',
          description:
            'Use JSON for full-fidelity backups you can restore later. It includes the contact details needed to merge safely.',
        },
        jsonExport: {
          title: 'Choose what to export',
          description:
            'Pick All Contacts, a Tag/Group, or Specific Contacts, then download the .json backup file.',
        },
        csvCard: {
          title: 'CSV is for spreadsheets',
          description:
            'CSV export is great for printing or sharing as a spreadsheet. It is export-only (no CSV import).',
        },
        csvColumns: {
          title: 'Pick CSV columns and scope',
          description: 'Select the columns you need, choose a scope, then download the .csv file.',
        },
        importHint: {
          title: 'Need to restore or merge?',
          description:
            'Use JSON import below to review changes before saving. For a full walkthrough, launch “Import Contacts to Start”.',
        },
      },
    },
    importData: {
      title: 'Import Contacts to Start',
      steps: {
        chooseFile: {
          title: 'Choose a .json backup file',
          description:
            'Tap the import area to pick a backup file from this device. The tour continues automatically; nothing is saved until you confirm.',
        },
        summary: {
          title: 'Review the summary',
          description:
            'Check how many contacts are new, unchanged, or need review before you commit anything.',
        },
        diff: {
          title: 'Resolve differences safely',
          description:
            'For changed contacts, compare Existing vs Incoming and choose Accept or Skip for each one. The tour moves on when the summary appears.',
        },
        confirm: {
          title: 'Confirm and save',
          description:
            'When you’re happy with the choices, confirm to merge the import into your local directory.',
        },
      },
    },
  },
  firstRunTour: {
    title: 'Welcome to Emergency Contact App',
    message:
      'Would you like a quick guided tour? It shows where to add contacts, find people fast, and back up your data. You can close it anytime.',
    accept: 'Start a Tutorial',
    dismiss: 'Not now',
  },
  pwa: {
    install: {
      title: 'Install App',
      message: 'Install Emergency Contact App for offline use.',
      iosTitle: 'Add to Home Screen',
      iosMessage: 'Install this app on your iPhone/iPad for offline access.',
      install: 'Install',
      howToInstall: 'How to install',
      showSteps: 'Show Steps',
    },
    ios: {
      title: 'Install on iPhone / iPad',
      subtitle: 'Safari does not show an install prompt. Use these steps:',
      step1: 'Tap the Share button in Safari.',
      step2: 'Scroll and tap "Add to Home Screen".',
      step3: 'Tap "Add" to install Emergency Contact App.',
      note: 'After installing, open the app from your Home Screen for the best offline experience.',
      done: 'Done',
    },
    update: {
      title: 'Update Available',
      message:
        'A new version is ready. Restart the app to load the latest fixes and offline files.',
      updateNow: 'Restart & Update',
      later: 'Later',
    },
  },
}
