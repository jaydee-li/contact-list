import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PwaUpdateModal from '../components/PwaUpdateModal.vue'

describe('PwaUpdateModal', () => {
  it('renders as a bottom toast matching the install toast and emits update/close', async () => {
    const wrapper = mount(PwaUpdateModal, {
      props: { show: true, offlineReady: false },
    })

    expect(wrapper.find('.pwa-install-banner').exists()).toBe(true)
    expect(wrapper.find('.pwa-install-banner__inner.card').exists()).toBe(true)
    expect(wrapper.find('.pwa-install-banner__title').text()).toBe('Update Available')

    const buttons = wrapper.findAll('.pwa-install-banner__actions button')
    expect(buttons).toHaveLength(2)
    expect(buttons[0].text()).toBe('Restart & Update')
    expect(buttons[1].text()).toBe('Later')

    await buttons[0].trigger('click')
    expect(wrapper.emitted('update')).toHaveLength(1)

    await buttons[1].trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
