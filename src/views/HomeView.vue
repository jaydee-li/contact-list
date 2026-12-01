<script setup>
import { useI18n } from '../composables/useI18n.js'

const { t } = useI18n()
</script>

<template>
  <section aria-labelledby="home-view-title">
    <header class="view-header">
      <div>
        <h1 id="home-view-title" class="view-title">{{ t('views.home.title') }}</h1>
        <p class="view-subtitle">{{ t('views.home.subtitle') }}</p>
      </div>
    </header>
  </section>
</template>
