import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const leafletState = vi.hoisted(() => ({
  mapHandlers: {},
  markerHandlers: {},
  setView: vi.fn(),
  setLatLng: vi.fn(),
  remove: vi.fn(),
  divIcon: vi.fn((opts) => ({ options: opts })),
  map: vi.fn(),
  markerLatLng: { lat: -8.556856, lng: 125.560314 },
}))

vi.mock('leaflet', () => {
  const mapStub = {
    on: vi.fn((evt, handler) => {
      leafletState.mapHandlers[evt] = handler
    }),
    setView: leafletState.setView,
    invalidateSize: vi.fn(),
    remove: leafletState.remove,
  }
  const markerStub = {
    addTo: vi.fn(() => markerStub),
    on: vi.fn((evt, handler) => {
      leafletState.markerHandlers[evt] = handler
    }),
    setLatLng: leafletState.setLatLng,
    getLatLng: vi.fn(() => leafletState.markerLatLng),
  }

  leafletState.map.mockImplementation(() => mapStub)

  return {
    default: {
      map: leafletState.map,
      tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
      divIcon: leafletState.divIcon,
      marker: vi.fn(() => markerStub),
    },
  }
})

import MapPickerModal from '../components/MapPickerModal.vue'
import { useI18n } from '../composables/useI18n.js'

describe('MapPickerModal', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    useI18n().resetLocale()
    leafletState.mapHandlers = {}
    leafletState.markerHandlers = {}
    leafletState.setView.mockClear()
    leafletState.setLatLng.mockClear()
    leafletState.remove.mockClear()
    leafletState.divIcon.mockClear()
    leafletState.map.mockClear()
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('initializes Leaflet with custom divIcon centered on Dili default and updates on click/drag', async () => {
    const wrapper = mount(MapPickerModal, {
      props: {
        open: true,
        initialCoordinates: '',
      },
    })
    await flushPromises()

    expect(leafletState.map).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({
        center: [-8.556856, 125.560314],
        zoom: 13,
      }),
    )
    expect(leafletState.divIcon).toHaveBeenCalledWith(
      expect.objectContaining({ className: 'ocm-map-pin' }),
    )
    expect(wrapper.find('.map-coords-value').text()).toBe('-8.556856, 125.560314')

    // Simulate map click
    leafletState.mapHandlers.click({ latlng: { lat: -8.561234, lng: 125.571234 } })
    await flushPromises()
    expect(wrapper.find('.map-coords-value').text()).toBe('-8.561234, 125.571234')

    // Simulate marker dragend
    leafletState.markerLatLng = { lat: -8.57, lng: 125.58 }
    leafletState.markerHandlers.dragend()
    await flushPromises()
    expect(wrapper.find('.map-coords-value').text()).toBe('-8.570000, 125.580000')

    await wrapper.find('.modal-footer .btn-primary').trigger('click')
    expect(wrapper.emitted('select')).toEqual([['-8.570000, 125.580000']])
    expect(wrapper.emitted('close')).toHaveLength(1)

    wrapper.unmount()
    expect(leafletState.remove).toHaveBeenCalledTimes(1)
  })

  it('centers on valid initialCoordinates and supports Nominatim place search', async () => {
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => [
        {
          place_id: 42,
          display_name: 'Bidau, Dili, Timor-Leste',
          lat: '-8.552100',
          lon: '125.589200',
        },
      ],
    }))

    const wrapper = mount(MapPickerModal, {
      props: {
        open: true,
        initialCoordinates: '-8.555, 125.565',
      },
    })
    await flushPromises()

    expect(leafletState.map).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({
        center: [-8.555, 125.565],
        zoom: 16,
      }),
    )

    await wrapper.find('#map-search-input').setValue('Bidau')
    await wrapper.find('form.map-search-form').trigger('submit')
    await flushPromises()

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://nominatim.openstreetmap.org/search?format=json&limit=5&q=Bidau',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    )

    const resultBtn = wrapper.find('.map-search-result-btn')
    expect(resultBtn.text()).toBe('Bidau, Dili, Timor-Leste')
    await resultBtn.trigger('click')
    await flushPromises()

    expect(leafletState.setView).toHaveBeenCalledWith([-8.5521, 125.5892], 16)
    expect(wrapper.find('.map-coords-value').text()).toBe('-8.552100, 125.589200')
  })
})
