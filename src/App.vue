<script setup>
import { RouterView } from 'vue-router'
import BottomNav from './components/BottomNav.vue'
import ErrorBanner from './components/ErrorBanner.vue'
import { useTheme } from './composables/useTheme.js'

const { applyTheme } = useTheme()
applyTheme()
</script>

<template>
  <div class="app-shell">
    <ErrorBanner />
    <main class="app-main app-container">
      <RouterView />
    </main>
    <BottomNav />
  </div>
</template>
