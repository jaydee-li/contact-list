# Guided Tutorials (driver.js) — Step 2 Fixes Plan

> **STATUS: PLAN ONLY — DO NOT BUILD / IMPLEMENT YET.**

## Goal

Fix the defects found by the Step 2 `@reviewer` run so that the tutorial engine (`src/tutorials/definitions.js`, `src/composables/useTutorial.js`), the driver.js CSS import, and theme styling satisfy the Step 2 gate criteria:

- `npm run build` passes.
- driver.js is bundled locally (runtime JS included; no CDN/runtime network calls).
- No contact/tag mutation in engine code.
- No service-worker changes.

## Confirmed decisions (from the review)

1. **Progress ("1 of N")** — compute the progress text per step from the runnable step list:
   - Replace the broken `progressText: t('tutorials.common.progress', { current: '{{current}}', total: '{{total}}' })` (which yields the literal `{{current}} of {{total}}`) with a computed call: `t('tutorials.common.progress', { current: runnableIndex + 1, total: activeSteps.length })`.
   - Set `showProgress: true` and the computed `progressText` on each step's popover (or driver-level with correct values—but the total is dynamic due to runtime filtering, so per-step is the reliable choice).
2. **Prev/Next/Done/Close button labels and enablement** (driver.js 1.x options, verified against the official docs):
   - `showButtons: ['previous', 'next', 'close']` on all steps.
   - On the first runnable step, disable Previous: `disableButtons: ['previous']`.
   - `nextBtnText: t('tutorials.common.next')`; `doneBtnText: t('tutorials.common.done')` (driver.js shows the done text on the next button of the last step).
   - Add `closeBtnLabel: t('tutorials.common.close')` (sets the close button's screen-reader label).
3. **`isLast` derivation** — derive from the runnable sequence (e.g., no next runnable index), not from the raw index, so trailing runtime skips are handled.
4. **driver.js runtime bundling** — add a side-effect import of the engine module in the entry (`src/main.js`): `import './composables/useTutorial.js'`. This pulls in the `driver.js` runtime without creating any UI entry point (Step 2 remains inert).
5. **`quick-card-actions` anchor** — move from the ContactQuickCard root to the `.contact-card__actions` container (bind via a `data-tour` prop on ContactQuickCard), so the selector targets the call/SMS/WhatsApp container.
6. **`import-data` tour anchors** — add distinct `data-tour` hooks in ImportExportView for the four steps (file input, summary, diff review, confirm button) and update `src/tutorials/definitions.js` selectors accordingly.

## Files to change

- `src/main.js` — add side-effect import of `useTutorial.js`.
- `src/composables/useTutorial.js` — progress text computation, prev/next/done/close labels, `disableButtons` for first step, `isLast` fix.
- `src/views/HomeView.vue` + `src/components/ContactQuickCard.vue` — `quick-card-actions` anchor placement.
- `src/views/ImportExportView.vue` — new `data-tour` anchors for the import flow.
- `src/tutorials/definitions.js` — update the `import-data` step selectors.
- `src/views/SettingsView.vue` — remove the stray hidden `<div data-tour="settings-tutorials" hidden aria-hidden="true"></div>` placeholder.

## To-do list

- [x] Fix `progressText` computation in `useTutorial.js` (`showStep`).
- [x] Fix prev/next/done/close button labels and disable Previous on the first step.
- [x] Fix `isLast` derivation (use the runnable sequence).
- [x] Add import of `useTutorial` in `src/main.js` (retained via `app.provide('ocmTutorial', useTutorial)` so Vite/Rolldown does not tree-shake `driver.js` runtime JS).
- [x] Move the `quick-card-actions` anchor to the `.contact-card__actions` container.
- [x] Add distinct `data-tour` anchors for the import flow (file input, summary, diff review, confirm) and update the `import-data` step selectors in `definitions.js`.
- [x] Re-run `npm run build` and the `@reviewer`; record the result in the review log.

## Review log

| Step | Gate        | Result | Reason / suggested adjustment |
| ---- | ----------- | ------ | ----------------------------- |
| 2    | `@reviewer` | Pass   | No findings. Initial review surfaced 6 engine/anchor/CSS issues (duplicate `beforeShow` + 2.5s stall, missing `navToken` race guard, missing `when` guards for `quick-actions`/`import-data`, modal left open on Back, `firstContactWithPhoneId` fallback, ineffective mobile `margin-bottom`); all fixed, rebuilt (`index-D8B6a72h.js`, 542.26 kB), linted (`oxlint` 0 warnings/errors), and re-verified clean by `@reviewer`. |
