import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import { routes } from '../router/index.js'

describe('App', () => {
  it('mounts and renders the active view with all 5 bottom navigation tabs', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes,
    })

    await router.push('/')
    await router.isReady()

    const wrapper = mount(App, {
      global: {
        plugins: [createPinia(), router],
      },
    })

    expect(wrapper.find('h1').text()).toBe('Contacts')

    const navLinks = wrapper.findAll('.bottom-nav__btn')
    expect(navLinks).toHaveLength(5)
    expect(navLinks.map((link) => link.text())).toEqual([
      'Home',
      'Tags',
      'Add Contact',
      'Import / Export',
      'Settings',
    ])

    await router.push('/tags')
    expect(wrapper.find('h1').text()).toBe('Tags')
    expect(wrapper.find('.bottom-nav').exists()).toBe(true)
  })
})
