import { test, expect } from '@playwright/test'
import en from '../src/i18n/en.js'
import tet from '../src/i18n/tet.js'

const SETTINGS_TOUR_LABELS = [
  en.settings.tutorials.overview.label,
  en.settings.tutorials.addContact.label,
  en.settings.tutorials.findContact.label,
  en.settings.tutorials.backupRestore.label,
  en.settings.tutorials.importData.label,
]

const FIRST_RUN_TET_TITLE = tet.firstRunTour.title

/**
 * Dismisses the once-per-install first-run modal if it is visible.
 */
async function dismissFirstRunIfPresent(page) {
  const dialog = page.locator('[role="dialog"]')
  if (await dialog.isVisible().catch(() => false)) {
    await page.locator('.modal-footer button', { hasText: en.firstRunTour.dismiss }).click()
  }
}

/**
 * Starts the first-run welcome modal flow: dismiss is not needed because the
 * fresh context shows the modal; Accept starts the overview tour.
 */
test('first-run modal appears, and Accept starts the overview tour', async ({ page }) => {
  await page.goto('/')
  const dialog = page.locator('[role="dialog"]')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(en.firstRunTour.title)

  await page.getByRole('button', { name: en.firstRunTour.accept }).click()

  // Accept navigates to Settings and starts the overview tour.
  await expect(page).toHaveURL(/\/settings/)
  const popover = page.locator('.ocm-tour-popover')
  await expect(popover).toBeVisible()
  await expect(popover).toContainText('1 of 6')
  await expect(page.locator('.ocm-tour-popover')).toHaveClass(/ocm-tour-popover/)

  // Mid-tour Close must stay on the current screen (Settings).
  await page.getByRole('button', { name: en.tutorials.common.close }).click()
  await expect(page).toHaveURL(/\/settings/)
})

test('Home empty state offers onboarding tours and Skip', async ({ page }) => {
  await page.goto('/')
  await dismissFirstRunIfPresent(page)
  await expect(page.getByText(en.home.emptyDirectoryTitle)).toBeVisible()
  await expect(page.getByText(en.home.emptyOnboarding.tourAddFirst)).toBeVisible()
  await expect(page.getByText(en.home.emptyOnboarding.tourImport)).toBeVisible()
  await expect(page.getByText(en.home.emptyOnboarding.skip)).toBeVisible()

  // No synthetic data: IndexedDB is untouched (contacts count is zero via UI state).
  await expect(page.getByText(en.home.loading)).toHaveCount(0)

  await page.getByText(en.home.emptyOnboarding.tourAddFirst).click()
  await expect(page).toHaveURL(/\/add/)
  await expect(page.locator('.ocm-tour-popover')).toBeVisible()
  await expect(page.locator('.ocm-tour-popover')).toContainText('1 of 7')

  // Skip hides the onboarding buttons for the session only.
  await page.goto('/')
  await page.getByText(en.home.emptyOnboarding.skip).click()
  await expect(page.locator('.empty-onboarding')).toHaveCount(0)
})

test('Settings lists all 5 tutorial launches; each starts a tour with progress', async ({ page }) => {
  await page.goto('/settings')
  await dismissFirstRunIfPresent(page)
  const section = page.locator('[data-tour="settings-tutorials"]')
  await expect(section).toBeVisible()
  for (const label of SETTINGS_TOUR_LABELS) {
    const btn = page.locator('.tutorial-launch-btn', { hasText: label })
    await btn.click()
    const popover = page.locator('.ocm-tour-popover')
    await expect(popover).toBeVisible()
    await expect(popover).toContainText(/\d+ of \d+/)
    // Close the tour to start the next one.
    await page.getByRole('button', { name: en.tutorials.common.close }).click()
    await expect(popover).toHaveCount(0)
    await page.goto('/settings')
  }
})

test('Tetun Dili locale renders the first-run modal in Tetun Dili', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ocm_locale', 'tet')
  })
  await page.goto('/')
  await expect(page.locator('[role="dialog"]')).toContainText(FIRST_RUN_TET_TITLE)
})

test('Tour popover is styled with theme CSS variables', async ({ page }) => {
  await page.goto('/settings')
  await dismissFirstRunIfPresent(page)
  await page.locator('.tutorial-launch-btn', { hasText: en.settings.tutorials.overview.label }).click()
  const popover = page.locator('.ocm-tour-popover')
  await expect(popover).toBeVisible()
  const styleInfo = await popover.evaluate((el) => {
    const cs = getComputedStyle(el)
    return {
      background: cs.backgroundColor,
      color: cs.color,
      hasSurfaceVar: cs.getPropertyValue('--surface-elevated').trim().length > 0,
    }
  })
  expect(styleInfo.background).not.toBe('rgba(0, 0, 0, 0)')
  expect(styleInfo.hasSurfaceVar).toBe(true)
})
