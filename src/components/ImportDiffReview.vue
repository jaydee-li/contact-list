<script setup>
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n.js'
import { formatLegalName } from '../services/jsonTransferService.js'

/** @typedef {import('../services/jsonTransferService.js').ModifiedContactReviewItem} ModifiedContactReviewItem */

const props = defineProps({
  /** @type {import('vue').PropType<ModifiedContactReviewItem>} */
  item: {
    type: Object,
    required: true,
  },
  currentIndex: {
    type: Number,
    required: true,
  },
  totalCount: {
    type: Number,
    required: true,
  },
})

const emit = defineEmits(['accept', 'skip', 'cancel'])

const { t } = useI18n()

const displayTitle = computed(
  () => props.item.incoming.displayName || props.item.existing.displayName,
)

const legalName = computed(
  () => formatLegalName(props.item.incoming) || formatLegalName(props.item.existing),
)

const versionBadgeClass = computed(() => {
  if (props.item.newerSide === 'incoming-newer') return 'badge badge--success'
  if (props.item.newerSide === 'existing-newer') return 'badge badge--warning'
  return 'badge badge--muted'
})

const versionBadgeText = computed(() => {
  if (props.item.newerSide === 'incoming-newer') return t('diffReview.incomingNewer')
  if (props.item.newerSide === 'existing-newer') return t('diffReview.existingNewer')
  return t('diffReview.sameOrUnknown')
})

/**
 * Formats an extracted epoch millisecond timestamp for display.
 * @param {number | null} timestampMs
 * @returns {string}
 */
function formatTimestamp(timestampMs) {
  if (timestampMs === null || !Number.isFinite(timestampMs)) return ''
  return new Date(timestampMs).toLocaleString()
}

const existingTimeText = computed(() => formatTimestamp(props.item.existingTimestamp))
const incomingTimeText = computed(() => formatTimestamp(props.item.incomingTimestamp))
</script>

<template>
  <div class="diff-review">
    <!-- Top Header: Display Name, Muted Legal Name, Progress & Chronological Badge -->
    <div class="diff-header">
      <div class="detail-header__titles">
        <span class="diff-progress">
          {{ t('diffReview.progress', { current: currentIndex + 1, total: totalCount }) }}
        </span>
        <h4 class="detail-header__display-name">{{ displayTitle }}</h4>
        <p v-if="legalName" class="detail-header__legal-name">{{ legalName }}</p>
      </div>

      <div class="stack-sm" style="align-items: flex-end">
        <span :class="versionBadgeClass">{{ versionBadgeText }}</span>
        <div
          v-if="existingTimeText || incomingTimeText"
          class="field-hint"
          style="text-align: right"
        >
          <div v-if="existingTimeText">
            {{ t('diffReview.existingTimestampLabel', { time: existingTimeText }) }}
          </div>
          <div v-if="incomingTimeText">
            {{ t('diffReview.incomingTimestampLabel', { time: incomingTimeText }) }}
          </div>
        </div>
      </div>
    </div>

    <!-- Side-by-Side Diff Table (Changed Fields Only) -->
    <div class="diff-table-wrap">
      <table class="diff-table">
        <thead>
          <tr>
            <th scope="col" class="diff-col-field">{{ t('diffReview.colField') }}</th>
            <th scope="col">{{ t('diffReview.colExisting') }}</th>
            <th scope="col">{{ t('diffReview.colIncoming') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="diff in item.diffs" :key="diff.fieldKey">
            <th scope="row" class="diff-col-field">
              {{ t(`diffReview.fields.${diff.fieldKey}`) }}
            </th>
            <td class="diff-col-old diff-multiline">
              {{ diff.existingValue || t('diffReview.emptyValue') }}
            </td>
            <td class="diff-col-new diff-multiline">
              {{ diff.incomingValue || t('diffReview.emptyValue') }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Review Actions -->
    <div class="form-footer-actions">
      <button type="button" class="btn btn-ghost" @click="emit('cancel')">
        {{ t('transfer.cancelImportButton') }}
      </button>
      <button type="button" class="btn btn-secondary" @click="emit('skip')">
        {{ t('diffReview.skipButton') }}
      </button>
      <button type="button" class="btn btn-primary" @click="emit('accept')">
        {{ t('diffReview.acceptButton') }}
      </button>
    </div>
  </div>
</template>
