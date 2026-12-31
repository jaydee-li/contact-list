import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

const mockDb = vi.hoisted(() => ({
  contacts: [],
  tags: [],
}))

vi.mock('../services/contactStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllContacts: vi.fn(async () => structuredClone(mockDb.contacts)),
    saveContactsBulk: vi.fn(async (updated) => {
      const byId = new Map(mockDb.contacts.map((c) => [c.id, c]))
      for (const item of updated) {
        byId.set(item.id, structuredClone(item))
      }
      mockDb.contacts = [...byId.values()]
      return structuredClone(updated)
    }),
  }
})

vi.mock('../services/tagStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllTags: vi.fn(async () => [...mockDb.tags]),
    saveAllTags: vi.fn(async (nextTags) => {
      const normalized = actual.normalizeTagsCollection(nextTags)
      mockDb.tags = normalized
      return [...normalized]
    }),
  }
})

import TagsView from '../views/TagsView.vue'
import { routes } from '../router/index.js'
import { useI18n } from '../composables/useI18n.js'
import { useUiStore } from '../stores/useUiStore.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { UNTAGGED_FILTER } from '../utils/contactSearch.js'

const UNTOUCHED_UPDATED_AT = '018f0000-0000-7000-8000-000000000099'

function seedSampleData() {
  mockDb.tags = ['bidau', 'comoro', 'medical']
  mockDb.contacts = [
    {
      id: '018f0000-0000-7000-8000-000000000001',
      updatedAt: '018f0000-0000-7000-8000-000000000010',
      displayName: 'Maria Soares',
      firstName: 'Maria',
      middleName: '',
      lastName: 'Soares',
      phones: [],
      emails: [],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: ['bidau', 'medical'],
      emergencyContacts: [],
    },
    {
      id: '018f0000-0000-7000-8000-000000000002',
      updatedAt: UNTOUCHED_UPDATED_AT,
      displayName: 'Joao Martins',
      firstName: 'Joao',
      middleName: '',
      lastName: 'Martins',
      phones: [],
      emails: [],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: ['comoro'],
      emergencyContacts: [],
    },
    {
      id: '018f0000-0000-7000-8000-000000000003',
      updatedAt: UNTOUCHED_UPDATED_AT,
      displayName: 'Ana Costa',
      firstName: 'Ana',
      middleName: '',
      lastName: 'Costa',
      phones: [],
      emails: [],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: [],
      emergencyContacts: [],
    },
  ]
}

async function mountTagsView() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes,
  })
  await router.push('/tags')
  await router.isReady()

  const wrapper = mount(TagsView, {
    global: {
      plugins: [pinia, router],
    },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('TagsView', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useI18n().resetLocale()
    seedSampleData()
  })

  it('creates normalized tags, prevents duplicates, and shows counts', async () => {
    const { wrapper } = await mountTagsView()
    const tagsStore = useTagsStore()

    expect(wrapper.text()).toContain('Bidau')
    expect(wrapper.text()).toContain('Untagged')

    await wrapper.find('#new-tag-input').setValue('   ')
    await wrapper.find('.tag-create-form').trigger('submit')
    expect(wrapper.find('.field-error').text()).toBe('Please enter a tag name.')

    await wrapper.find('#new-tag-input').setValue('  Bidau ')
    await wrapper.find('.tag-create-form').trigger('submit')
    expect(wrapper.find('.field-error').text()).toBe('That tag already exists.')

    await wrapper.find('#new-tag-input').setValue('  Elderly Care  ')
    await wrapper.find('.tag-create-form').trigger('submit')
    await flushPromises()

    expect(tagsStore.tags).toContain('elderly care')
    expect(wrapper.find('#new-tag-input').element.value).toBe('')
  })

  it('jumps to Home pre-filtered when tapping a tag row or Untagged', async () => {
    const { wrapper, router } = await mountTagsView()
    const uiStore = useUiStore()

    const bidauTrigger = wrapper
      .findAll('.tag-row__trigger')
      .find((btn) => btn.text().includes('Bidau'))
    await bidauTrigger.trigger('click')
    await flushPromises()

    expect(uiStore.selectedTagFilter).toBe('bidau')
    expect(router.currentRoute.value.name).toBe('home')

    const untaggedTrigger = wrapper.find('.tag-row--untagged .tag-row__trigger')
    await untaggedTrigger.trigger('click')
    await flushPromises()

    expect(uiStore.selectedTagFilter).toBe(UNTAGGED_FILTER)
  })

  it('renames, merges, and deletes tags while refreshing updatedAt only on modified contacts', async () => {
    const { wrapper } = await mountTagsView()
    const contactsStore = useContactsStore()
    const tagsStore = useTagsStore()

    // 1. Rename 'bidau' -> 'bidau west'
    const bidauRow = wrapper.findAll('.tag-row').find((row) => row.text().includes('Bidau'))
    await bidauRow
      .findAll('button')
      .find((b) => b.text() === 'Rename')
      .trigger('click')
    await bidauRow.find('input').setValue('Bidau West')
    await bidauRow.find('form').trigger('submit')
    await flushPromises()

    expect(tagsStore.tags).toContain('bidau west')
    expect(tagsStore.tags).not.toContain('bidau')
    const mariaAfterRename = contactsStore.contacts.find((c) => c.displayName === 'Maria Soares')
    const joaoAfterRename = contactsStore.contacts.find((c) => c.displayName === 'Joao Martins')
    expect(mariaAfterRename.tags).toEqual(['bidau west', 'medical'])
    expect(mariaAfterRename.updatedAt).not.toBe('018f0000-0000-7000-8000-000000000010')
    expect(joaoAfterRename.updatedAt).toBe(UNTOUCHED_UPDATED_AT)

    // 2. Merge 'bidau west' -> 'medical'
    const westRow = wrapper.findAll('.tag-row').find((row) => row.text().includes('Bidau West'))
    await westRow
      .findAll('button')
      .find((b) => b.text() === 'Merge')
      .trigger('click')
    await flushPromises()

    const mergeRow = () =>
      wrapper.findAll('.tag-row').find((row) => row.text().includes('Bidau West'))
    await mergeRow().find('select').setValue('medical')
    await flushPromises()
    await mergeRow().find('form.tag-inline-panel').trigger('submit')
    await flushPromises()
    await flushPromises()

    expect(tagsStore.tags).not.toContain('bidau west')
    const mariaAfterMerge = contactsStore.contacts.find((c) => c.displayName === 'Maria Soares')
    expect(mariaAfterMerge.tags).toEqual(['medical'])

    // 3. Delete 'comoro' (removes tag without deleting Joao Martins)
    const comoroRow = wrapper.findAll('.tag-row').find((row) => row.text().includes('Comoro'))
    await comoroRow
      .findAll('button')
      .find((b) => b.text() === 'Delete')
      .trigger('click')
    expect(comoroRow.text()).toContain('Remove "Comoro" from 1 contact(s)?')
    await comoroRow
      .findAll('button')
      .find((b) => b.text() === 'Remove Tag')
      .trigger('click')
    await flushPromises()

    expect(tagsStore.tags).not.toContain('comoro')
    expect(contactsStore.contacts).toHaveLength(3)
    const joaoAfterDelete = contactsStore.contacts.find((c) => c.displayName === 'Joao Martins')
    expect(joaoAfterDelete.tags).toEqual([])
    expect(joaoAfterDelete.updatedAt).not.toBe(UNTOUCHED_UPDATED_AT)
  })
})
