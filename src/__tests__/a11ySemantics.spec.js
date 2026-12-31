/**
 * @fileoverview Focused accessibility and ARIA semantics tests for Phase 4 updates.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

vi.mock('../services/contactStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllContacts: vi.fn(async () => [
      {
        id: 'c1',
        updatedAt: 'u1',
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
        tags: [],
        emergencyContacts: [],
      },
    ]),
    deleteContact: vi.fn(async () => {}),
  }
})

vi.mock('../services/tagStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllTags: vi.fn(async () => []),
  }
})

import IosInstallModal from '../components/IosInstallModal.vue'
import ContactDetailModal from '../components/ContactDetailModal.vue'
import ContactFormView from '../views/ContactFormView.vue'
import SettingsView from '../views/SettingsView.vue'
import en from '../i18n/en.js'
import { useI18n } from '../composables/useI18n.js'
import { routes } from '../router/index.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import pkg from '../../package.json'

describe('Phase 4 ARIA semantics and localized labels', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    useI18n().resetLocale()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    useI18n().resetLocale()
    document.body.innerHTML = ''
  })

  it('IosInstallModal only emits close on Escape when show is true and resolves aria-labelledby', async () => {
    const wrapper = mount(IosInstallModal, {
      props: { show: false },
      attachTo: document.body,
    })

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(wrapper.emitted('close')).toBeUndefined()

    await wrapper.setProps({ show: true })
    await flushPromises()

    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    const labelledBy = dialog.getAttribute('aria-labelledby')
    expect(labelledBy).toBe('ios-install-modal-title')
    expect(document.getElementById(labelledBy)?.textContent).toBe(en.pwa.ios.title)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(wrapper.emitted('close')).toHaveLength(1)

    wrapper.unmount()
  })

  it('ContactDetailModal uses role="group" for inline delete confirmation and keeps confirm/cancel working', async () => {
    const contactsStore = useContactsStore()
    const contact = {
      id: 'c1',
      updatedAt: 'u1',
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
      tags: [],
      emergencyContacts: [],
    }
    contactsStore.contacts = [contact]

    const wrapper = mount(ContactDetailModal, {
      props: { contact },
    })

    const deleteBtn = wrapper.findAll('button').find((b) => b.text() === 'Delete')
    await deleteBtn.trigger('click')

    const confirmBox = wrapper.find('.confirm-box')
    expect(confirmBox.attributes('role')).toBe('group')
    expect(confirmBox.attributes('aria-labelledby')).toBe('contact-detail-delete-prompt')
    expect(wrapper.find('#contact-detail-delete-prompt').text()).toContain('Maria Soares')

    const cancelBtn = confirmBox.findAll('button').find((b) => b.text() === 'Cancel')
    await cancelBtn.trigger('click')
    expect(wrapper.find('.confirm-box').exists()).toBe(false)

    await deleteBtn.trigger('click')
    const confirmDeleteBtn = wrapper
      .find('.confirm-box')
      .findAll('button')
      .find((b) => b.text() === 'Yes, Delete')
    await confirmDeleteBtn.trigger('click')
    await flushPromises()
    expect(wrapper.emitted('deleted')).toEqual([['c1']])
  })

  it('ContactFormView emergency link results use role="group" and no listbox', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await router.push('/add')
    await router.isReady()

    const wrapper = mount(ContactFormView, {
      global: {
        plugins: [createPinia(), router],
      },
    })
    await flushPromises()

    const linkInput = wrapper.find('input[id^="ec-link-"]')
    await linkInput.setValue('Maria')
    await flushPromises()

    const linkResults = wrapper.find('.link-results')
    expect(linkResults.exists()).toBe(true)
    expect(linkResults.attributes('role')).toBe('group')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
  })

  it('SettingsView localizes version badge in en/tet and renders non-button preview span', async () => {
    const wrapper = mount(SettingsView)
    await flushPromises()

    expect(wrapper.find('.app-version').text()).toBe(`App Version ${pkg.version}`)

    const previewCard = wrapper.find('.theme-preview-card')
    expect(previewCard.find('button').exists()).toBe(false)
    const previewSpan = previewCard.find('span.btn.btn-primary.btn-sm')
    expect(previewSpan.exists()).toBe(true)
    expect(previewSpan.text()).toBe('Accent Action')

    await wrapper.find('#settings-locale').setValue('tet')
    expect(wrapper.find('.app-version').text()).toBe(`Versaun aplikasaun ${pkg.version}`)
  })
})
