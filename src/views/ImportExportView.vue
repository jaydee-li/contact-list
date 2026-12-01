<script setup>
import { useI18n } from '../composables/useI18n.js'

const { t } = useI18n()
</script>

<template>
  <section aria-labelledby="transfer-view-title">
    <header class="view-header">
      <div>
        <h1 id="transfer-view-title" class="view-title">{{ t('views.transfer.title') }}</h1>
        <p class="view-subtitle">{{ t('views.transfer.subtitle') }}</p>
      </div>
    </header>
  </section>
</template>
