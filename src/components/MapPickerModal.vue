<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useI18n } from '../composables/useI18n.js'
import { useOnlineStatus } from '../composables/useOnlineStatus.js'
import { parseGpsCoordinates } from '../utils/gpsLink.js'

const DILI_DEFAULT = Object.freeze({ lat: -8.556856, lng: 125.560314 })
const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search'

const props = defineProps({
  open: {
    type: Boolean,
    default: true,
  },
  initialCoordinates: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close', 'select'])

const { t } = useI18n()
const { isOnline } = useOnlineStatus()

const mapContainerRef = ref(null)
const selectedLat = ref(DILI_DEFAULT.lat)
const selectedLng = ref(DILI_DEFAULT.lng)

const searchQuery = ref('')
const isSearching = ref(false)
const searchError = ref('')
const hasSearched = ref(false)
/** @type {import('vue').Ref<Array<{ place_id: string | number, display_name: string, lat: string, lon: string }>>} */
const searchResults = ref([])

/** @type {L.Map | null} */
let mapInstance = null
/** @type {L.Marker | null} */
let markerInstance = null
/** @type {ReturnType<typeof setTimeout> | null} */
let debounceTimer = null
/** @type {AbortController | null} */
let activeAbortController = null
/** @type {ReturnType<typeof setTimeout> | null} */
let invalidateTimer = null
/** @type {number | null} */
let invalidateFrameId = null
let initToken = 0

const formattedCoordinates = computed(
  () => `${selectedLat.value.toFixed(6)}, ${selectedLng.value.toFixed(6)}`,
)

/**
 * Updates the selected coordinates and moves the Leaflet marker.
 * @param {number} lat
 * @param {number} lng
 * @param {boolean} [panMap=false]
 */
function setSelectedPosition(lat, lng, panMap = false) {
  selectedLat.value = Number(lat)
  selectedLng.value = Number(lng)

  if (markerInstance) {
    markerInstance.setLatLng([selectedLat.value, selectedLng.value])
  }
  if (panMap && mapInstance) {
    mapInstance.setView([selectedLat.value, selectedLng.value], 16)
  }
}

/**
 * Creates the custom CSS `L.divIcon` marker pin so Vite production builds
 * never depend on Leaflet's default PNG marker assets.
 * @returns {L.DivIcon}
 */
function createCustomPinIcon() {
  return L.divIcon({
    className: 'ocm-map-pin',
    html: '<span class="ocm-map-pin__head"></span><span class="ocm-map-pin__tip"></span>',
    iconSize: [28, 36],
    iconAnchor: [14, 36],
  })
}

/**
 * Invalidates Leaflet layout measurements so click/drag coordinates align with
 * the visible map after modal layout settles.
 */
function invalidateMapSize() {
  mapInstance?.invalidateSize()
}

function handleWindowResize() {
  invalidateMapSize()
}

function addWindowListeners() {
  if (typeof window === 'undefined') return
  window.addEventListener('resize', handleWindowResize)
  window.addEventListener('orientationchange', handleWindowResize)
}

function removeWindowListeners() {
  if (typeof window === 'undefined') return
  window.removeEventListener('resize', handleWindowResize)
  window.removeEventListener('orientationchange', handleWindowResize)
}

/**
 * Tears down any active Leaflet map instance and pending timers/requests.
 */
function destroyMap() {
  initToken += 1
  if (invalidateTimer) {
    clearTimeout(invalidateTimer)
    invalidateTimer = null
  }
  if (invalidateFrameId !== null && typeof window !== 'undefined' && window.cancelAnimationFrame) {
    window.cancelAnimationFrame(invalidateFrameId)
    invalidateFrameId = null
  } else {
    invalidateFrameId = null
  }
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
  if (activeAbortController) {
    activeAbortController.abort()
    activeAbortController = null
  }
  if (mapInstance) {
    mapInstance.remove()
    mapInstance = null
  }
  markerInstance = null
}

/**
 * Initializes the Leaflet map centered on valid existing coordinates or Dili default.
 */
async function initMap() {
  const token = ++initToken
  await nextTick()
  if (token !== initToken || !props.open || !mapContainerRef.value) return

  destroyMap()
  const activeToken = initToken

  const parsed = parseGpsCoordinates(props.initialCoordinates)
  const startLat = parsed ? parsed.lat : DILI_DEFAULT.lat
  const startLng = parsed ? parsed.lng : DILI_DEFAULT.lng
  const startZoom = parsed ? 16 : 13

  selectedLat.value = startLat
  selectedLng.value = startLng

  mapInstance = L.map(mapContainerRef.value, {
    center: [startLat, startLng],
    zoom: startZoom,
  })

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(mapInstance)

  markerInstance = L.marker([startLat, startLng], {
    icon: createCustomPinIcon(),
    draggable: true,
  }).addTo(mapInstance)

  mapInstance.on('click', (event) => {
    setSelectedPosition(event.latlng.lat, event.latlng.lng)
  })

  markerInstance.on('dragend', () => {
    if (!markerInstance) return
    const pos = markerInstance.getLatLng()
    setSelectedPosition(pos.lat, pos.lng)
  })

  // Leaflet modals can measure before final layout; invalidate defensively.
  if (typeof mapInstance.whenReady === 'function') {
    mapInstance.whenReady(() => {
      if (activeToken !== initToken || !mapInstance) return
      invalidateMapSize()
    })
  }

  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    invalidateFrameId = window.requestAnimationFrame(() => {
      invalidateFrameId = null
      if (activeToken !== initToken || !mapInstance) return
      invalidateMapSize()
    })
  }

  invalidateTimer = setTimeout(() => {
    invalidateTimer = null
    if (activeToken !== initToken || !mapInstance) return
    invalidateMapSize()
  }, 150)
}

/**
 * Queries OpenStreetMap Nominatim for matching places and streets.
 * @param {string} rawQuery
 */
async function executeNominatimSearch(rawQuery) {
  const query = rawQuery.trim()
  if (!query) {
    searchResults.value = []
    searchError.value = ''
    hasSearched.value = false
    return
  }

  if (!isOnline.value) {
    searchError.value = t('mapPicker.offlineWarning')
    searchResults.value = []
    return
  }

  if (activeAbortController) {
    activeAbortController.abort()
  }
  activeAbortController = new AbortController()
  isSearching.value = true
  searchError.value = ''

  try {
    const url = `${NOMINATIM_ENDPOINT}?format=json&limit=5&q=${encodeURIComponent(query)}`
    const response = await fetch(url, {
      signal: activeAbortController.signal,
      headers: {
        Accept: 'application/json',
      },
    })

    if (!response.ok) {
      throw new Error(`Nominatim HTTP ${response.status}`)
    }

    const data = await response.json()
    searchResults.value = Array.isArray(data) ? data : []
    hasSearched.value = true
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return
    }
    searchError.value = t('mapPicker.searchError')
    searchResults.value = []
  } finally {
    isSearching.value = false
  }
}

/**
 * Handles debounced search-as-you-type input.
 */
function handleSearchInput() {
  searchError.value = ''
  hasSearched.value = false
  if (debounceTimer) {
    clearTimeout(debounceTimer)
  }
  const trimmed = searchQuery.value.trim()
  if (!trimmed) {
    searchResults.value = []
    return
  }
  debounceTimer = setTimeout(() => {
    executeNominatimSearch(trimmed)
  }, 400)
}

/**
 * Submits immediate search when the user clicks Search or presses Enter.
 */
function handleSearchSubmit() {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
  executeNominatimSearch(searchQuery.value)
}

/**
 * Moves the map and pin to the selected Nominatim search result.
 * @param {{ lat: string, lon: string, display_name: string }} result
 */
function selectSearchResult(result) {
  const lat = Number(result.lat)
  const lng = Number(result.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return

  setSelectedPosition(lat, lng, true)
  searchResults.value = []
  hasSearched.value = false
}

/**
 * Emits the selected formatted coordinates and closes the modal.
 */
function confirmSelection() {
  emit('select', formattedCoordinates.value)
  emit('close')
}

/**
 * Handles Escape key to close the modal.
 * @param {KeyboardEvent} event
 */
function handleKeydown(event) {
  if (event.key === 'Escape' && props.open) {
    emit('close')
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      addWindowListeners()
      initMap()
    } else {
      removeWindowListeners()
      destroyMap()
    }
  },
)

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeydown)
  }
  if (props.open) {
    addWindowListeners()
    initMap()
  }
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown)
  }
  removeWindowListeners()
  destroyMap()
})
</script>

<template>
  <div
    v-if="open"
    class="modal-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="map-picker-title"
    @click.self="emit('close')"
  >
    <div class="modal-dialog map-picker-dialog">
      <header class="modal-header">
        <div>
          <h2 id="map-picker-title" class="detail-header__display-name">
            {{ t('mapPicker.title') }}
          </h2>
          <p class="field-hint">{{ t('mapPicker.instructions') }}</p>
        </div>
        <button
          type="button"
          class="btn btn-icon btn-ghost"
          :aria-label="t('mapPicker.closeLabel')"
          @click="emit('close')"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </header>

      <div class="modal-body map-picker-body">
        <div v-if="!isOnline" class="badge badge--warning" role="status">
          {{ t('mapPicker.offlineWarning') }}
        </div>

        <!-- Online Nominatim Place Search -->
        <form class="map-search-form" @submit.prevent="handleSearchSubmit">
          <label for="map-search-input" class="sr-only">{{ t('mapPicker.searchLabel') }}</label>
          <input
            id="map-search-input"
            v-model="searchQuery"
            type="search"
            class="input"
            :placeholder="t('mapPicker.searchPlaceholder')"
            :disabled="!isOnline"
            @input="handleSearchInput"
          />
          <button
            type="submit"
            class="btn btn-secondary"
            :disabled="!isOnline || isSearching || !searchQuery.trim()"
          >
            {{ isSearching ? t('mapPicker.searching') : t('mapPicker.searchButton') }}
          </button>
        </form>

        <p v-if="searchError" class="field-error" role="alert">{{ searchError }}</p>

        <ul v-if="searchResults.length > 0" class="map-search-results">
          <li v-for="result in searchResults" :key="result.place_id">
            <button
              type="button"
              class="map-search-result-btn"
              @click="selectSearchResult(result)"
            >
              {{ result.display_name }}
            </button>
          </li>
        </ul>

        <p v-else-if="hasSearched && !isSearching && !searchError" class="field-hint">
          {{ t('mapPicker.noResults') }}
        </p>

        <!-- Leaflet Map Container -->
        <div ref="mapContainerRef" class="map-picker-canvas" />

        <div class="map-coords-readout">
          <span class="field-label">{{ t('mapPicker.selectedCoordsLabel') }}</span>
          <code class="map-coords-value">{{ formattedCoordinates }}</code>
        </div>
      </div>

      <footer class="modal-footer">
        <button type="button" class="btn btn-secondary" @click="emit('close')">
          {{ t('common.cancel') }}
        </button>
        <button type="button" class="btn btn-primary" @click="confirmSelection">
          {{ t('mapPicker.useCoordinatesButton') }}
        </button>
      </footer>
    </div>
  </div>
</template>
