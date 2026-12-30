import { test, expect } from '@playwright/test';
import fs from 'node:fs';

const axeSource = fs.readFileSync(
  new URL('../node_modules/axe-core/axe.min.js', import.meta.url),
  'utf8',
);
async function scanForViolations(page) {
  return page.evaluate(async () => {
    // Measure settled styles, not transient colors from finite CSS animations.
    await Promise.all(
      document.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
    );
    const result = await window.axe.run(document);
    return result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => ({
        target: node.target,
        summary: node.failureSummary,
      })),
    }));
  });
}

async function openOfferReport(page) {
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('label[for="offer-source-text"]').click();
  await page.locator('#rawText').fill(
    'Umowa zlecenie, 35 zł/h, nocne zmiany od 22:00, wymagane 18+, bezpłatny dzień próbny.',
  );
  await page.locator('#workStartPeriod').selectOption('exact');
  await page.locator('#workDate').fill('2027-01-05');
  await page.locator('#ageYears').fill('20');
  await page.locator('#offer-form button[type="submit"]').click();
  await expect(page.locator('.board-card[data-card-id="flag-0"]')).toBeVisible();
}

test('axe scans pass in EN and PL for every module', async ({ page }) => {
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.addScriptTag({ content: axeSource });

  for (const lang of ['en', 'pl']) {
    await page.locator(`button[data-lang="${lang}"]`).click();
    for (const module of ['offer', 'scholarships', 'college']) {
      await page.locator(`#tab-${module}`).click();
      const violations = await scanForViolations(page);
      expect(violations, `${lang}/${module} accessibility violations`).toEqual([]);
    }
  }
});

test('tabs, source radios, language switch, help popup, and custom months work by keyboard', async ({ page }) => {
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });

  await page.locator('#offer-source-search').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#offer-source-link')).toBeFocused();
  await expect(page.locator('#offer-source-link')).toBeChecked();
  await expect(page.locator('[data-source-panel="link"][data-source-module="offer"]')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#offer-source-text')).toBeFocused();
  await expect(page.locator('#offer-source-text')).toBeChecked();
  await expect(page.locator('[data-source-panel="text"][data-source-module="offer"]')).toBeVisible();

  await page.locator('#tab-offer').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tab-scholarships')).toBeFocused();
  await expect(page.locator('#tab-scholarships')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#module-scholarships')).toBeVisible();

  await page.keyboard.press('End');
  await expect(page.locator('#tab-college')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.locator('#tab-offer')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#tab-college')).toBeFocused();

  await page.locator('button[data-lang="pl"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
  expect(await page.locator('.edition').textContent()).toBe('Oferty pracy / PL');
  await expect(page.locator('button[data-lang="pl"]')).toHaveAttribute('aria-pressed', 'true');

  await page.locator('#tab-scholarships').click();
  const helpButton = page.locator('button[aria-controls="field-help-scholarship-months"]');
  const helpPopup = page.locator('#field-help-scholarship-months');
  await helpButton.click();
  await expect(helpPopup).toBeVisible();
  await expect(helpButton).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(helpPopup).toBeHidden();
  await expect(helpButton).toHaveAttribute('aria-expanded', 'false');

  const payoutPeriod = page.locator('#scholarship-months');
  const customMonths = page.locator('#scholarship-months-custom');
  await payoutPeriod.selectOption('custom');
  await expect(page.locator('#scholarship-custom-months-field')).toBeVisible();
  await expect(customMonths).toBeEnabled();
  await expect(customMonths).toHaveAttribute('required', '');
  await payoutPeriod.selectOption('none');
  await expect(page.locator('#scholarship-custom-months-field')).toBeHidden();
  await expect(customMonths).toBeDisabled();
});

test('page zoom controls work, persist, and stay within narrow viewports', async ({ page }) => {
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await expect(page.locator('#zoom-value')).toHaveText('100%');

  await page.locator('#zoom-in').click();
  await expect(page.locator('#zoom-value')).toHaveText('110%');
  await expect(page.locator('body')).toHaveAttribute('data-zoom', '1.1');

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#zoom-value')).toHaveText('110%');
  await page.locator('#zoom-reset').click();
  await expect(page.locator('#zoom-value')).toHaveText('100%');

  await page.locator('button[data-lang="pl"]').click();
  await expect(page.locator('#zoom-controls')).toHaveAttribute('aria-label', 'Powiększenie strony');
  await page.locator('#zoom-in').click();

  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(
      dimensions.viewportWidth,
    );
  }
});

test('decision-board keyboard moves preserve focus', async ({ page }) => {
  await openOfferReport(page);

  const card = page.locator('.board-card[data-card-id="flag-0"]');
  await card.focus();
  await page.keyboard.press('Enter');
  await expect(card).toHaveAttribute('data-stage', 'discuss');
  await expect(card).toBeFocused();

  await page.keyboard.press('Space');
  await expect(card).toHaveAttribute('data-stage', 'done');
  await expect(card).toBeFocused();

  const stageButton = card.locator('.board-card-stage');
  await stageButton.focus();
  await page.keyboard.press('Enter');
  await expect(card).toHaveAttribute('data-stage', 'review');
  await expect(stageButton).toBeFocused();
});

test('generated report, quote lens, and filters pass axe', async ({ page }) => {
  await openOfferReport(page);
  await page.addScriptTag({ content: axeSource });
  expect(await scanForViolations(page), 'generated report violations').toEqual([]);

  await page.locator('.quote-button').first().click();
  await expect(page.locator('.quote-lens')).toBeVisible();
  expect(await scanForViolations(page), 'quote lens violations').toEqual([]);
  await page.locator('.quote-lens-close').click();

  await page.locator('.interaction-filter[data-filter="review"]').click();
  expect(await scanForViolations(page), 'filtered report violations').toEqual([]);

  await page.locator('button[data-lang="pl"]').click();
  expect(await scanForViolations(page), 'Polish report violations').toEqual([]);
});

test('Polish header and help popup stay inside narrow viewports', async ({ page }) => {
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('button[data-lang="pl"]').click();
  await page.locator('#tab-scholarships').click();

  for (const width of [1600, 1280, 1024, 768, 560, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(50);
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(
      dimensions.viewportWidth,
    );

    const helpButton = page.locator('button[aria-controls="field-help-scholarship-months"]');
    const helpPopup = page.locator('#field-help-scholarship-months');
    await helpButton.click();
    await expect(helpPopup).toBeVisible();
    const box = await helpPopup.boundingBox();
    expect(box).not.toBeNull();
    expect(box.x).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
    await page.keyboard.press('Escape');
    await expect(helpPopup).toBeHidden();
  }
});