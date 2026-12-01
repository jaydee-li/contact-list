/**
 * @fileoverview Tetun Dili (`tet`) UI dictionary for Overseer Contact Manager.
 */

export default {
  app: {
    title: 'Jestor Kontaktu Supervizor',
  },
  common: {
    dismiss: 'Taka',
    cancel: 'Kansela',
    confirm: 'Konfirma',
    save: 'Rai',
    delete: 'Hamoos',
  },
  nav: {
    ariaLabel: 'Navegasaun prinsipal',
    home: 'Uma',
    tags: 'Etiketa',
    add: 'Aumenta',
    transfer: 'Importa / Esporta',
    settings: 'Konfigurasaun',
  },
  views: {
    home: {
      title: 'Kontaktu sira',
      subtitle: 'Buka, filtra tuir etiketa, no kontaktu iha offline.',
    },
    tags: {
      title: 'Etiketa sira',
      subtitle: 'Kria, troka naran, halibur, no organiza grupu kontaktu.',
    },
    add: {
      title: 'Aumenta Kontaktu',
      editTitle: 'Edita Kontaktu',
      subtitle: 'Kria ka atualiza dadus kontaktu lokal.',
    },
    transfer: {
      title: 'Importa / Esporta',
      subtitle: 'Halo kopia ka halibur kontaktu ho ficheiru .json.',
    },
    settings: {
      title: 'Konfigurasaun',
      subtitle: 'Hili lian, padraun, kor tema, no dadus lokal.',
    },
  },
  settings: {
    preferencesTitle: 'Preferénsia Aplikasaun',
    languageLabel: 'Lian',
    languageHint: 'Troka interface entre Inglés no Tetun Dili.',
    defaultGroupLabel: 'Grupu Padraun bainhira Loke',
    defaultGroupHint: 'Filtra Uma ba etiketa ida-ne’e bainhira aplikasaun loke.',
    allContactsOption: 'La iha / Kontaktu Hotu',
    defaultCountryCodeLabel: 'Kódigu Nasaun Padraun',
    defaultCountryCodeHint: 'Prefixu telefone padraun ba numeru foun no WhatsApp.',
    themeTitle: 'Kor Tema',
    baseColorLabel: 'Kor Baze Personalizadu',
    baseColorHint:
      'Hili kor ida hodi kria kor kotuk, testu kontraste aas, kartaun, no kor asentu 180°.',
    colorModeLabel: 'Modu Padraun (bainhira kor personalizadu la ativu)',
    darkMode: 'Nakukun',
    lightMode: 'Naroman',
    clearCustomColor: 'Uza Modu Padraun',
    customColorActive: 'Kor personalizadu ativu',
    previewTitle: 'Ezemplu Kor Tema',
    previewDisplayName: 'Maria Soares',
    previewMutedText: 'Ezemplu testu sekundáriu no detallu',
    previewAccentButton: 'Asaun Asentu',
    resetSectionTitle: 'Repoin Konfigurasaun Aplikasaun',
    resetSectionDescription:
      'Hamoos preferénsia iha dispozitivu (lian, kor tema, grupu padraun, kódigu nasaun) husi localStorage. Kontaktu no etiketa iha IndexedDB sei la muda.',
    resetButton: 'Repoin Konfigurasaun',
    resetSuccess: 'Preferénsia aplikasaun repoin ona ba padraun.',
    dangerZoneTitle: 'Hamoos Dadus Lokal Hotu (Privacidade)',
    dangerZoneDescription:
      'Hamoos permanente kontaktu no etiketa hotu husi dispozitivu ida-ne’e (IndexedDB) no hamoos rascunho kontaktu ne’ebé seidauk rai.',
    wipeStepOneButton: 'Hamoos Dadus Lokal Hotu',
    wipeConfirmTitle: 'Konfirma Hamoos Dadus Permanente',
    wipeConfirmPrompt:
      'Ida-ne’e sei hamoos permanente kontaktu, etiketa, no rascunho hotu husi dispozitivu ida-ne’e. Hakerek DELETE hodi konfirma.',
    wipeConfirmPlaceholder: 'Hakerek DELETE',
    wipeConfirmWord: 'DELETE',
    wipeConfirmButton: 'Sin, Hamoos Hotu',
    wipeSuccess: 'Kontaktu lokal, etiketa, no rascunho hotu hamoos ona.',
  },
  tags: {
    createLabel: 'Naran Etiketa Foun',
    createPlaceholder: 'ez., bidau, mediku, idozu',
    createButton: 'Aumenta Etiketa',
    emptyError: 'Favór hatama naran etiketa.',
    duplicateError: 'Etiketa ida-ne’e iha ona.',
    renameExistsError: 'Etiketa ida-ne’e iha ona. Uza Halibur hodi tau hamutuk.',
    untaggedLabel: 'Laiha Etiketa',
    untaggedHint: 'Kontaktu sira ne’ebé seidauk iha etiketa',
    emptyTitle: 'Seidauk iha etiketa',
    emptyDescription: 'Kria ita-nia etiketa dahuluk iha leten hodi organiza kontaktu sira.',
    renameButton: 'Troka Naran',
    mergeButton: 'Halibur',
    deleteButton: 'Hamoos',
    renameLabel: 'Naran foun ba "{tag}"',
    mergeLabel: 'Halibur "{tag}" ba',
    mergeSelectPlaceholder: 'Hili etiketa alvu...',
    mergeConfirmButton: 'Halibur Etiketa',
    deleteConfirmPrompt:
      'Hasai "{tag}" husi kontaktu {count}? Kontaktu rasik sei la hamoos.',
    deleteConfirmButton: 'Hasai Etiketa',
    filterHint: 'Klik hodi haree iha Uma',
  },
}
