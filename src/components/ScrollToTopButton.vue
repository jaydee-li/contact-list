<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from '../composables/useI18n.js'

const props = defineProps({
  threshold: {
    type: Number,
    default: 240,
  },
})

const { t } = useI18n()
const isVisible = ref(false)

/**
 * Updates button visibility based on current scroll position.
 */
function updateVisibility() {
  isVisible.value = window.scrollY > props.threshold
}

/**
 * Scrolls the page back to the top.
 */
function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  updateVisibility()
  window.addEventListener('scroll', updateVisibility, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateVisibility)
})
</script>

<template>
  <button
    v-show="isVisible"
    type="button"
    class="scroll-top-btn"
    :aria-label="t('common.backToTop')"
    @click="scrollToTop"
  >
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="m18 15-6-6-6 6" />
    </svg>
  </button>
</template>
