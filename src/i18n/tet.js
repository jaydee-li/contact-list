/**
 * @fileoverview Tetun Dili (`tet`) UI dictionary for Emergency Contact App.
 */

export default {
  app: {
    title: 'Apliksaun Kontaktu Emerjénsia Nian',
  },
  common: {
    dismiss: 'Taka',
    cancel: 'Kansela',
    confirm: 'Konfirma',
    save: 'Save',
    delete: 'Apaga',
    backToTop: 'Fila ba leten',
  },
  nav: {
    ariaLabel: 'Navegasaun prinsipal',
    home: 'Buka',
    tags: 'Grupu',
    add: 'Aumenta',
    transfer: 'Backup',
    settings: 'Konfigurasaun',
  },
  views: {
    home: {
      title: 'Kontaktu sira',
      subtitle: 'Buka, filtra tuir grupu sira, no kontaktu iha offline.',
    },
    tags: {
      title: 'Grupu sira',
      subtitle: 'Kria, troka naran, halibur, no organiza grupu kontaktu.',
    },
    add: {
      title: 'Aumenta Kontaktu',
      editTitle: 'Troka Kontaktu',
      subtitle: 'Kria ka troka dadus kontaktu lokal.',
    },
    transfer: {
      title: 'Backup',
      subtitle:
        'Kria backup no hafoun informasaun kontaktu nian ho file .json, .csv, no .vcard nian',
    },
    settings: {
      title: 'Konfigurasaun',
      subtitle: 'Hili lingua, estandar sira, hili kor, no dadus lokal.',
    },
  },
  settings: {
    versionBadge: 'Versaun aplikasaun {version}',
    preferencesTitle: 'Aplikasaun nia opsaun sira',
    languageLabel: 'Lingua',
    languageHint: 'Troka interface entre Inglés no Tetun Dili.',
    defaultGroupLabel: 'Grupu neʼebé loke kedas',
    defaultGroupHint:
      'Hili grupu ida neʼebé sei loke kedas kunadu Ita-Boot loke aplikasaun neʼe ba parte "Buka".',
    allContactsOption: 'La iha / Kontaktu Hotu',
    defaultCountryCodeLabel: 'Kode ba numeru kontaktu nasaun nian',
    defaultCountryCodeHint: 'Hili kode ba numeru kontaktu nasaun nian neʼebé sai uza baibain.',
    customCountryCodeOption: 'Seluk (personalizadu...)',
    customCountryCodeLabel: 'Kode nasaun personalizadu',
    customCountryCodePlaceholder: 'ez., 886',
    themeTitle: 'Hili Kor',
    baseColorLabel: 'Hili kor neʼebé Ita gosta',
    baseColorHint: 'Hili kor ida neʼebé sei uza iha aplikasaun tomak.',
    colorModeLabel: 'Hili kor baibain (se Ita la hili kor espesífiku)',
    darkMode: 'Nakukun',
    lightMode: 'Naroman',
    clearCustomColor: 'Uza Kor Baibain',
    customColorActive: 'Kor neʼebé hili tiha ona',
    previewTitle: 'Ezemplu ba kor neʼebé hili tiha ona',
    previewDisplayName: 'Maria Soares',
    previewMutedText: 'Ezemplu testu sekundáriu no detallu',
    previewAccentButton: 'Kor ba asaun',
    resetSectionTitle: 'Halo opsaun sira fila fali ba estandar',
    resetSectionDescription:
      'Apaga preferénsia sira (lingua, kor, grupu neʼebé loke kedas, kode nasaun). Kontaktu no Grupu sira sei iha hela.',
    resetButton: 'Apaga Konfigurasaun',
    resetSuccess: 'Aplikasaun preferénsia sira fila fali ba padraun ona.',
    installUnavailableHint:
      'Se butaun Instala la mosu, uza menu browser nian (ez. "Install app" ka "Add to Home Screen").',
    tutorialsTitle: 'Tutoriál sira',
    tutorialsHint:
      'Haree matadalan lalais. Ita bele taka tutoriál iha tempu saida de’it no kontaktu sira sei la muda.',
    tutorials: {
      showWelcomeAgain: 'Hatudu fali mensajen benvindu',
      overview: {
        label: 'Tutoriál Jerál ba Aplikasaun',
        description:
          'Matadalan badak ho hakat balu atu hatudu tab prinsipal sira no saida mak sira halo.',
      },
      addContact: {
        label: 'Aumenta Kontaktu',
        description: 'Aprende oinsá atu hatama kontaktu ida no save atu uza offline.',
      },
      findContact: {
        label: 'Buka & Kontaktu Ema',
        description: 'Buka, filtra, no uza asaun Telefone, Mensajen, WhatsApp, ka mapa.',
      },
      backupRestore: {
        label: 'Backup & Restaura',
        description: 'Esporta backup JSON/CSV no aprende iha ne’ebé importa bele uza.',
      },
      importData: {
        label: 'Importa Kontaktu atu Hahu',
        description: 'Hakat tuir importa backup .json, haree mudansa sira, no save.',
      },
    },

    dangerZoneTitle: 'Apaga Dadus Lokal Hotu (Privacidade)',
    dangerZoneDescription: 'Apaga permanente kontaktu no Grupu hotu husi aplikasaun neʼe.',
    wipeStepOneButton: 'Apaga Dadus Lokal Hotu',
    wipeConfirmTitle: 'Konfirma Apaga Dadus Permanente',
    wipeConfirmPrompt:
      'Ida-ne’e sei Apaga permanente kontaktu, Grupu, no informasaun hotu seluk husi aplikasaun neʼe. Hakerek DELETE hodi konfirma.',
    wipeConfirmPlaceholder: 'Hakerek DELETE',
    wipeConfirmWord: 'DELETE',
    wipeConfirmButton: 'Sin, Apaga Hotu',
    wipeSuccess: 'Kontaktu lokal, Grupu, no buat hotu seluk apaga tiha ona.',
  },
  tags: {
    createLabel: 'Naran Grupu Foun',
    createPlaceholder: 'ez., Bidau, mediku, ema idade',
    createButton: 'Aumenta Grupu',
    emptyError: 'Favór ketik naran ba Grupu.',
    duplicateError: 'Grupu ida-ne’e iha ona.',
    renameExistsError: 'Grupu ida-ne’e iha ona. Uza Kahur hodi tau hamutuk, se hakarak.',
    untaggedLabel: 'Laiha Grupu',
    untaggedHint: 'Kontaktu sira ne’ebé seidauk iha Grupu',
    emptyTitle: 'Seidauk iha Grupu',
    emptyDescription: 'Kria ita-nia Grupu primeiru iha leten hodi organiza kontaktu sira.',
    renameButton: 'Troka Naran',
    mergeButton: 'Kahur',
    deleteButton: 'Apaga',
    renameLabel: 'Naran foun ba "{tag}"',
    mergeLabel: 'Kahur "{tag}" ba',
    mergeSelectPlaceholder: 'Hili Grupu...',
    mergeConfirmButton: 'Kahur Grupu',
    deleteConfirmPrompt:
      'Hasai "{tag}" husi kontaktu sira {count}? Kontaktu sira rasik sei la Apaga.',
    deleteConfirmButton: 'Hasai Grupu',
    filterHint: 'Klik hodi haree iha Buka',
  },
  contactForm: {
    identityTitle: 'Identidade',
    displayNameLabel: 'Naran Bolu',
    displayNamePlaceholder: 'ez., Maria Soares',
    displayNameRequiredError: 'Naran Bolu presiza duni.',
    firstNameLabel: 'Naran Primeiru',
    firstNamePlaceholder: 'Opsionál',
    middleNameLabel: 'Naran Klaran',
    middleNamePlaceholder: 'Opsionál',
    lastNameLabel: 'Apelidu',
    lastNamePlaceholder: 'Opsionál',
    dateOfBirthLabel: 'Data Moris',
    dateOfBirthHint: 'Opsionál.',
    tagsTitle: 'Grupu no Grupu sira',
    tagsHint:
      'Hili Grupu ofisiál husi ita-nia lista. Presiza Grupu foun? Kria iha parte Grupu — ita-nia informasaun neʼebé ita ketik hela sei rai nafatin.',
    noTagsHint: 'Seidauk iha Grupu.',
    goToTagsLink: 'Kria Grupu iha parte Grupu',
    phonesTitle: 'Numeru Telefone',
    addPhoneButton: 'Aumenta Telefone',
    addAnotherPhoneButton: 'Aumenta Telefone Seluk',
    noPhonesHint: 'Seidauk iha numeru telefone.',
    countryCodeLabel: 'Kode Nasaun',
    customCountryCodeOption: 'Seluk (personalizadu...)',
    customCountryCodeLabel: 'Kode personalizadu',
    customCountryCodePlaceholder: 'ez., 886',
    phoneNumberLabel: 'Numeru Telefone',
    phoneNumberPlaceholder: 'ez., 7723 4567',
    entryLabel: 'Detalla',
    phoneLabelPlaceholder: 'Telemóvel, Uma, Servisu...',
    removeButton: 'Hasai',
    moveUp: 'Muda sae',
    moveDown: 'Muda tun',
    moveUpAria: 'Muda {item} sae',
    moveDownAria: 'Muda {item} tun',
    primaryPhoneHint:
      'Numeru telefone primeiru mak uza ba asaun Telefone, Mensajen, no WhatsApp lalais.',
    emailsTitle: 'Email',
    addEmailButton: 'Aumenta Email',
    addAnotherEmailButton: 'Aumenta Email Seluk',
    noEmailsHint: 'Seidauk iha email.',
    emailAddressLabel: 'Email',
    emailAddressPlaceholder: 'naran@ezemplu.com',
    emailLabelPlaceholder: 'Pesoál, Servisu...',
    locationTitle: 'Hela Fatin no GPS',
    addressLabel: 'Hela Fatin',
    addressPlaceholder: 'Estrada, aldeia, suku, fatin besik...',
    gpsLabel: 'Koordenada GPS',
    gpsPlaceholder: 'ez., -8.556856, 125.560314',
    gpsHint: 'Ketik kode ba "latitude, longitude" iha offline, ka hili iha mapa bainhira online.',
    gpsValidBadge: 'Koordenada válidu ({lat}, {lng})',
    gpsInvalidHint: 'Presiza formatu desimál "lat, lng" (ez., -8.556856, 125.560314).',
    pickOnMapButton: 'Hili iha Mapa',
    offlineMapNotice: 'Offline — hatama koordenada manuál',
    notesTitle: 'Nota Médiku no Estra',
    medicalNotesLabel: 'Nota Médiku',
    medicalNotesPlaceholder: 'Alerjia, tipu raan, ai-moruk, avizu médiku urjente...',
    additionalNotesLabel: 'Nota Estra',
    additionalNotesPlaceholder: 'Nota jerál...',
    emergencyTitle: 'Kontaktu Emerjénsia',
    addEmergencyButton: 'Aumenta Kontaktu Emerjénsia',
    addAnotherEmergencyButton: 'Aumenta Kontaktu Emerjénsia Seluk',
    noEmergencyHint: 'Seidauk iha kontaktu emerjénsia.',
    emergencyCardTitle: 'Kontaktu Emerjénsia #{index}',
    emergencyNameLabel: 'Naran',
    emergencyNamePlaceholder: 'ez., Jose Soares',
    emergencyRelationshipLabel: 'Relasaun',
    emergencyRelationshipPlaceholder: 'ez., Feen/La’en, Maun/Alin',
    emergencyEmailLabel: 'Email',
    emergencyPhonesLabel: 'Numeru Telefone Emerjénsia',
    linkExistingLabel: 'Liga kontaktu ezistente',
    linkExistingPlaceholder: 'Buka kontaktu tuir naran, telefone, ka email...',
    linkedToLabel: 'Liga ho {name}',
    unlinkButton: 'Hasai ligasaun',
    linkedManagedHint:
      'Naran, email, no numeru telefone mai husi kontaktu ne’ebé liga. Atualiza iha kontaktu ne’e.',
    linkNoMatches: 'La hetan kontaktu ne’ebé hanesan.',
    linkNoContacts: 'La iha kontaktu seluk atu liga.',
    clearButton: 'Apaga Formuláriu',
    cancelButton: 'Kansela',
    saveButton: 'Save Kontaktu',
    savingButton: 'Saving hela...',
    draftRestoredBadge: 'Informasaun kontaktu ne’ebé seidauk save, hetan fali ona',
    notFoundError: 'Kontaktu la hetan. Karik Apaga tiha ona.',
    backToHome: 'Fila ba Kontaktu sira',
  },
  mapPicker: {
    title: 'Hili Fatin iha Mapa',
    closeLabel: 'Taka mapa',
    searchLabel: 'Buka fatin ka estrada',
    searchPlaceholder: 'Buka estrada, suku, ka fatin (ez., Bidau, Dili)...',
    searchButton: 'Buka',
    searching: 'Buka hela...',
    noResults: 'La hetan fatin ne’ebé hanesan. Koko buka seluk ka klik kedas iha mapa.',
    searchError: 'La konsege buka fatin agora. Ita bele klik ka dada pin iha mapa nafatin.',
    offlineWarning: 'Ita agora offline. Mapa no buka fatin presiza koneksaun internet.',
    instructions: 'Klik iha fatin naran de’it iha mapa ka dada pin hodi troka koordenada.',
    selectedCoordsLabel: 'Koordenada ne’ebé Hili',
    useCoordinatesButton: 'Uza Koordenada',
  },
  home: {
    searchLabel: 'Buka kontaktu',
    searchPlaceholder: 'Buka naran, telefone, email, hela fatin, nota, Grupu...',
    clearSearchLabel: 'Apaga buka',
    tagFilterLabel: 'Filtra tuir Grupu',
    allContactsOption: 'Kontaktu Hotu ({count})',
    resultsCount: 'Hatudu {shown} husi kontaktu {total}',
    clearFilters: 'Apaga filtru',
    loading: 'Karga hela kontaktu sira...',
    emptyDirectoryTitle: 'Seidauk iha kontaktu',
    emptyDirectoryDescription: 'Aumenta ita-nia kontaktu primeiru ka importa husi file backup.',
    addFirstContact: 'Aumenta Kontaktu',
    emptyFilteredTitle: 'La hetan kontaktu ne’ebé hanesan',
    emptyFilteredDescription:
      'Koko troka liafuan neʼebé Ita-Boot uza atu buka ka filtru Grupu ne’ebé hili.',
    emptyOnboarding: {
      title: 'Hakarak hahu lalais?',
      tourAddFirst: 'Tutoriál: Aumenta ita-nia kontaktu primeiru',
      tourImport: 'Tutoriál: Importa husi .json',
      skip: 'Husik ba oras nee',
    },
  },
  quickCard: {
    call: 'Telefone',
    sms: 'Mensajen',
    whatsapp: 'WhatsApp',
    openDetails: 'Loke detallu ba {name}',
  },
  contactDetail: {
    closeLabel: 'Taka detallu kontaktu',
    editButton: 'Troka',
    deleteButton: 'Apaga',
    deleteConfirmPrompt: 'Apaga permanente "{name}" husi aplikasaun ne’e?',
    deleteConfirmButton: 'Sin, Apaga',
    personalDetailsTitle: 'Detallu Pesoál',
    dateOfBirthLabel: 'Data Moris',
    directContactTitle: 'Kontaktu Diretu',
    locationTitle: 'Hela Fatin no GPS',
    openMapHint: 'Loke iha Mapa',
    medicalNotesTitle: 'Nota Médiku',
    additionalNotesTitle: 'Nota Estra',
    emergencyContactsTitle: 'Kontaktu Emerjénsia',
    noExtraDetails: 'La iha detallu Estra ne’ebé rai.',
  },
  transfer: {
    jsonCardTitle: 'Backup JSON (.json)',
    jsonCardHint:
      'Esporta backup JSON kompletu ka importa/kahur file backup JSON. Karta ida-ne’e iha nia ámbitu esporta rasik.',
    exportTitle: 'Esporta Backup JSON',
    exportHint:
      'Download kopia (backup) lokal ba kontaktu hotu, Grupu ne’ebé hili, ka ema espesífiku.',
    scopeLabel: 'Hili saida mak sei esporta:',
    scopeAll: 'Kontaktu Hotu',
    scopeTags: 'Tuir Grupu',
    scopeContacts: 'Kontaktu Espesífiku',
    selectTagsHint: 'Hili Grupu ida ka liu hodi esporta kontaktu sira ne’ebé hanesan:',
    noTagsAvailable: 'Seidauk iha Grupu.',
    filterContactsPlaceholder: 'Filtra kontaktu tuir naran...',
    selectAllVisible: 'Hili Hotu',
    clearSelection: 'Apaga',
    exportSummary: 'Kontaktu {contacts} no Grupu {tags} prontu atu esporta.',
    exportButton: 'Download Kopia ba backup (.json)',
    exportEmptyError: 'Hili pelumenus kontaktu ida atu esporta.',
    exportSuccess: 'Download ona {filename} (kontaktu {count}).',
    importTitle: 'Importa no Kahur (.json)',
    importHint:
      'Upload Backup File (.json). Kontaktu ne’ebé iha mudansa sei mosu sorin ba sorin atu halo komparasaun antes Ita-Boot save.',
    dropzoneTitle: 'Hili Backup File (.json)',
    dropzoneSubtitle: 'Klik hodi buka file iha aplikasaun ne’e',
    fileSelected: 'Load File: {name}',
    summaryTitle: 'Rezumu Antes Importa',
    summaryHint: 'Haree mudansa sira iha lista lokal antes Ita-Boot save.',
    statNew: 'Kontaktu foun atu aumenta',
    statAccepted: 'Mudansa ne’ebé simu',
    statSkipped: 'Mudansa ne’ebé husik',
    statUnchanged: 'Kontaktu ne’ebé la iha mudansa',
    statNewTags: 'Grupu foun atu sinkroniza',
    newTagsPreview: 'Grupu atu aumenta:',
    nothingToCommit: 'La iha kontaktu foun, mudansa, ka Grupu foun atu save.',
    confirmImportButton: 'Konfirma no Save Importasaun',
    importingButton: 'Importa hela...',
    cancelImportButton: 'Kansela Importasaun',
    importSuccess:
      'Importasaun kompletu: aumenta {added}, mudansa {updated}, no sinkroniza Grupu foun {tags}.',
    csvCardTitle: 'Esporta CSV (.csv)',
    csvCardHint:
      'Esporta spreadsheet ho nia ámbitu rasik no koluna ne’ebé bele hili. CSV mak esporta de’it, Ita-Boot bele uza hodi kria spreadsheet.',
    csvScopeLabel: 'ámbitu Esporta CSV',
    csvExportSummary: 'Kontaktu {contacts} prontu atu esporta ba CSV.',
    csvColumnsLabel: 'Koluna CSV',
    csvColumnsHint: 'Hili koluna sira ne’ebé atu inklui iha esportasaun spreadsheet.',
    csvSelectAll: 'Hili Hotu',
    csvClear: 'Hamoos',
    csvExportButton: 'Download Spreadsheet (.csv)',
    csvNoColumnsError: 'Hili pelumenus koluna ida atu esporta.',
    csvExportSuccess: 'Download ona {filename} (kontaktu {count}).',
    csvFields: {
      displayName: 'Naran Bolu',
      fullName: 'Naran Kompletu',
      dateOfBirth: 'Data Moris',
      phones: 'Numeru Telefone',
      emails: 'Email',
      tags: 'Grupu sira',
      address: 'Hela Fatin',
      gpsCoordinates: 'Koordenada GPS',
      emergencyContacts: 'Kontaktu Emerjénsia',
      medicalNotes: 'Nota Médiku',
      additionalNotes: 'Nota Estra',
      dateCreated: 'Data Kriasaun',
      lastUpdated: 'Data Mudansa Ikus',
    },
  },
  diffReview: {
    progress: 'Konflitu {current} husi {total}',
    incomingNewer: 'Foun liu mak ida-neʼebé Importa',
    existingNewer: 'Foun liu mak Dadus Lokal',
    sameOrUnknown: 'Tempu hanesan ka la disponivel',
    existingTimestampLabel: 'Lokal: {time}',
    incomingTimestampLabel: 'Importa: {time}',
    colField: 'Kampu',
    colExisting: 'Ezistente / Tuan',
    colIncoming: 'Importa / Foun',
    emptyValue: '—',
    acceptButton: 'Simu Mudansa Foun',
    skipButton: 'Mantén Ezistente (Husik)',
    fields: {
      displayName: 'Naran Hatudu',
      firstName: 'Naran Primeiru',
      middleName: 'Naran Klaran',
      lastName: 'Apelidu',
      dateOfBirth: 'Data Moris',
      phones: 'Numeru Telefone',
      emails: 'Email',
      address: 'Hela Fatin',
      gpsCoordinates: 'Koordenada GPS',
      medicalNotes: 'Nota Médiku',
      additionalNotes: 'Nota Estra',
      tags: 'Grupu sira',
      emergencyContacts: 'Kontaktu Emerjénsia',
    },
  },
  tutorials: {
    common: {
      next: 'Tuirmai',
      prev: 'Fila',
      done: 'Remata',
      close: 'Taka tutoriál',
      progress: '{current} husi {total}',
    },
    overview: {
      title: 'Informasaun Jerál kona-ba Aplikasaun',
      steps: {
        settings: {
          title: 'Hahu iha Konfigurasaun',
          description:
            'Hili lingua, kor, no estandar sira iha ne’e. Ita bele loke fali tutoriál iha tempu saida de’it.',
        },
        installCard: {
          title: 'Instala ba uzu offline',
          description:
            'Tau aplikasaun ne’e iha Ekran Prinsipal ka komputadór atu kontaktu sira disponível maski la iha ligasaun.',
        },
        bottomNav: {
          title: 'Naviga entre pájina sira',
          description:
            'Uza barra iha kraik ne’e atu muda pájina. Pontu sira tuirmai sei ba pájina seluk atu hatudu fatin ba funsaun ida-idak.',
        },
        tags: {
          title: 'Kria Grupu uluk',
          description:
            'Iha pájina Grupu: grupu ajuda organiza ema sira. Kria iha ne’e antes atu tau ba kontaktu.',
        },
        add: {
          title: 'Aumenta kontaktu',
          description:
            'Iha pájina Aumenta: save naran, telefone, GPS, nota, no kontaktu emerjénsia atu uza offline.',
        },
        search: {
          title: 'Buka no kontaktu ema',
          description:
            'Iha pájina Buka: buka no filtra lista, depois klik karta ida atu haree detallu ka uza asaun lalais Telefone/Mensajen/WhatsApp.',
        },
        backups: {
          title: 'Backup no restaura',
          description:
            'Iha pájina Backup: esporta backup JSON/CSV ka importa file .json atu kahur kontaktu ho seguru iha aplikasaun ne’e.',
        },
      },
    },
    addContact: {
      title: 'Aumenta Kontaktu',
      steps: {
        displayName: {
          title: 'Hahu ho Naran Bolu',
          description:
            'Ne’e mak kampu ida de’it ne’ebé presiza. Uza naran ne’ebé fasil atu hatene lalais iha emerjénsia.',
        },
        phones: {
          title: 'Aumenta numeru telefone',
          description:
            'Aumenta numeru ida ka liu. Numeru primeiru mak uza ba asaun lalais Telefone, Mensajen, no WhatsApp.',
        },
        tags: {
          title: 'Hili Grupu',
          description:
            'Hili Grupu ne’ebé iha ona atu organiza kontaktu. Se seidauk iha, kria iha tab Grupu—ita-nia draft sei save automátiku.',
        },
        gps: {
          title: 'Aumenta fatin (opsionál)',
          description: 'Hakerek koordenada GPS iha offline, ka uza mapa bainhira online.',
        },
        mapPicker: {
          title: 'Hili fatin iha mapa',
          description:
            'Bainhira online, klik Hili iha Mapa atu buka fatin no tau pin. Opsionál de’it.',
        },
        offlineGps: {
          title: 'Offline? Kole koordenada',
          description:
            'La presiza ligasaun: kole "latitude, longitude" desimál diretamente ba kampu GPS.',
        },
        notes: {
          title: 'Nota médiku no adisionál',
          description:
            'Hakerek alerjia, tipu raan, aimoruk, ka avizu médiku iha Nota Médiku, no informasaun seluk iha Nota Adisionál.',
        },
        emergencyContacts: {
          title: 'Aumenta kontaktu emerjénsia',
          description:
            'Tau naran, relasaun, email, no numeru telefone ida ka liu—ka buka no liga kontaktu ne’ebé kria tiha ona atu sira-nia dadus sempre atualiza hamutuk.',
        },
        save: {
          title: 'Save bainhira prontu',
          description:
            'Klik Save Kontaktu atu rai dadus ne’e iha aplikasaun ida-ne’e. Ita bele troka depois.',
        },
        goToTags: {
          title: 'Presiza Grupu uluk?',
          description:
            'Ba iha Grupu atu kria agora. La preokupa—draft kontaktu nian sei iha nafatin bainhira ita fila.',
        },
      },
    },
    findContact: {
      title: 'Buka & Kontaktu Ema',
      steps: {
        search: {
          title: 'Buka lalais',
          description:
            'Hakerek naran, telefone, email, hela fatin, nota, ka Grupu atu hetan ema lalais.',
        },
        filter: {
          title: 'Filtra tuir Grupu',
          description: 'Hamenus lista tuir grupu. Buka no filtru Grupu bele uza hamutuk.',
        },
        openCard: {
          title: 'Loke karta kontaktu',
          description:
            'Klik karta atu haree detallu hotu. Ita mos bele uza asaun lalais husi karta.',
        },
        quickActions: {
          title: 'Kontaktu ho klik ida',
          description: 'Uza Telefone, Mensajen, ka WhatsApp husi karta bainhira numeru iha.',
        },
        detailActions: {
          title: 'Asaun liu iha detallu',
          description:
            'Husi detallu ita bele troka, apaga, ka loke direksaun GPS bainhira koordenada iha.',
        },
        emptyTip: {
          title: 'Seidauk iha kontaktu atu buka',
          description:
            'Aumenta kontaktu primeiru ka importa backup .json atu koko buka no asaun lalais. Ita bele hahu tutoriál sira-ne’e husi Konfigurasaun ka pájina mamuk.',
        },
      },
    },
    backupRestore: {
      title: 'Backup & Restaura',
      steps: {
        jsonCard: {
          title: 'Backup JSON rai buat hotu',
          description:
            'Uza JSON ba backup kompletu ne’ebé bele restaura depois. Nia inklui detallu kontaktu atu kahur ho seguru.',
        },
        jsonExport: {
          title: 'Hili saida mak atu esporta',
          description:
            'Hili Kontaktu Hotu, Grupu ida, ka Kontaktu Espesífiku, depois download file backup .json.',
        },
        csvCard: {
          title: 'CSV ba spreadsheet',
          description:
            'CSV di’ak ba imprime ka fahe hanesan spreadsheet. CSV mak esporta de’it (la importa).',
        },
        csvColumns: {
          title: 'Hili koluna no ámbitu CSV',
          description: 'Hili koluna sira ne’ebé presiza, hili ámbitu, depois download file .csv.',
        },
        importHint: {
          title: 'Presiza restaura ka kahur?',
          description:
            'Uza importa JSON iha kraik atu haree mudansa antes save. Atu haree matadalan kompletu, loke “Importa Kontaktu atu Hahu”.',
        },
      },
    },
    importData: {
      title: 'Importa Kontaktu atu Hahu',
      steps: {
        chooseFile: {
          title: 'Hili file backup .json',
          description:
            'Klik área importa atu hili file backup husi aplikasaun ne’e. Tutoriál kontinua automátiku; sei la save antes ita konfirma.',
        },
        summary: {
          title: 'Haree rezumu',
          description:
            'Haree kontaktu hira mak foun, la muda, ka presiza revizaun antes ita kontinua.',
        },
        diff: {
          title: 'Rezolve diferensa ho seguru',
          description:
            'Ba kontaktu ne’ebé muda, kompara Ezistente ho Foun no hili Simu ka Husik ba ida-idak. Tutoriál kontinua bainhira rezumu mosu.',
        },
        confirm: {
          title: 'Konfirma no save',
          description: 'Bainhira prontu, konfirma atu kahur importasaun ba lista lokal.',
        },
      },
    },
  },
  firstRunTour: {
    title: 'Benvindu mai Aplikasaun Kontaktu Emerjénsia',
    message:
      'Hakarak haree tutoriál kona-ba uza aplikasaun neʼe ka lae? Ida-ne’e hatudu oinsá atu aumenta kontaktu, buka ema lalais, no halo backup. Ita bele taka iha tempu saida de’it.',
    accept: 'Hahu Tutoriál',
    dismiss: 'Tempu Seluk',
  },

  pwa: {
    install: {
      title: 'Halo Instalasaun Aplikasaun',
      message: 'Halo instalasaun ba "Emergency Contact App" atu bele uza offline.',
      iosTitle: 'Aumenta ba Pájina Primeiru',
      iosMessage: 'Halo instalasaun ba aplikasaun ne’e iha ita-nia iPhone/iPad atu uza offline.',
      install: 'Halo Instalasaun',
      howToInstall: 'Oinsá atu halo instalasaun',
      showSteps: 'Hatudu hakat sira',
    },
    ios: {
      title: 'instalasaun iha iPhone / iPad',
      subtitle: 'Safari la hatudu prompt instalasaunsaun. Uza hakat sira-ne’e:',
      step1: 'Klik butaun Share iha Safari.',
      step2: 'Halo scroll no hili "Add to Home Screen".',
      step3: 'Klik "Add" atu instalasaun Emergency Contact App.',
      note: 'Depois instalasaun, loke aplikasaun husi ita-nia Pájina Primeiru atu hetan esperiénsia offline di’ak liu.',
      done: 'Kompletu',
    },
    update: {
      title: 'Atualizasaun Foun',
      message:
        'Versaun foun prontu ona. Reinisia aplikasaun atu loke versaun foun no file offline foun.',
      updateNow: 'Reinisia & Atualiza',
      later: 'Depois',
    },
  },
}
