<script setup>
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n.js'

const props = defineProps({
  id: {
    type: String,
    default: '',
  },
})

const { t } = useI18n()
const isEditing = computed(() => Boolean(props.id))
</script>

<template>
  <section aria-labelledby="contact-form-view-title">
    <header class="view-header">
      <div>
        <h1 id="contact-form-view-title" class="view-title">
          {{ isEditing ? t('views.add.editTitle') : t('views.add.title') }}
        </h1>
        <p class="view-subtitle">{{ t('views.add.subtitle') }}</p>
      </div>
    </header>
  </section>
</template>
