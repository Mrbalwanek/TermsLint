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

async function openDemoExamples(page, module) {
  const details = page.locator(`details[data-demo-examples="${module}"]`);
  if ((await details.getAttribute('open')) === null) {
    await details.locator('summary').click();
  }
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
  const parsedFields = page.locator('.parsed-fields');
  await expect(parsedFields).toBeVisible();
  await expect(parsedFields.locator('table')).toBeVisible();
  await expect(parsedFields).toContainText('null');
  await expect(parsedFields).toContainText('Age requirement in offer');
  await expect(parsedFields).toContainText('18+');
  await expect(parsedFields.locator('summary')).toHaveCount(0);
  const employerMessage = page.locator('#employer-message textarea');
  await expect(employerMessage).toBeVisible();
  expect(await employerMessage.inputValue()).toContain('Hello');
  await page.addScriptTag({ content: axeSource });
  expect(await scanForViolations(page), 'generated report violations').toEqual([]);

  await page.locator('.quote-button').first().click();
  await expect(page.locator('.quote-lens')).toBeVisible();
  expect(await scanForViolations(page), 'quote lens violations').toEqual([]);
  await page.locator('.quote-lens-close').click();

  await page.locator('.interaction-filter[data-filter="review"]').click();
  expect(await scanForViolations(page), 'filtered report violations').toEqual([]);

  await page.locator('button[data-lang="pl"]').click();
  await expect(page.locator('.parsed-fields .section-label')).toHaveText('Rozpoznane i efektywne pola');
  await expect(parsedFields).toContainText('Wymóg wieku w ogłoszeniu');
  expect(await employerMessage.inputValue()).toContain('Dzień dobry');
  expect(await scanForViolations(page), 'Polish report violations').toEqual([]);
});

test('help icons stay out of copied labels and wrapped form controls align', async ({ page }) => {
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('button[data-lang="pl"]').click();

  const label = page.locator('label[for="workStartPeriod"]');
  const row = label.locator('xpath=..');
  const helpButton = row.locator('.field-help-button');
  expect(await helpButton.textContent()).toBe('');
  await expect(helpButton).toHaveAttribute('aria-label', 'Pokaż wyjaśnienie tego pola');
  expect(await row.innerText()).not.toContain('??');

  await page.locator('#offer-form > details').first().locator('summary').click();
  const rowDeltas = await page.evaluate(() => {
    const grid = document.querySelector('#offer-form > details .form-grid');
    const rows = new Map();
    for (const field of grid.children) {
      if (field.hidden) continue;
      const control = field.querySelector(':scope > .control');
      if (!control) continue;
      const key = field.offsetTop;
      if (!rows.has(key)) rows.set(key, []);
      rows.get(key).push(control.getBoundingClientRect().top);
    }
    return [...rows.values()]
      .filter((positions) => positions.length > 1)
      .map((positions) => Math.max(...positions) - Math.min(...positions));
  });
  expect(rowDeltas.length).toBeGreaterThan(0);
  expect(rowDeltas.every((delta) => delta <= 1)).toBe(true);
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

test('synthetic examples show unknown and needs_review outcomes instead of only a clean report', async ({ page }) => {
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('label[for="offer-source-text"]').click();
  await expect(page.locator('[data-sample="vague"]')).toBeHidden();
  await openDemoExamples(page, 'offer');

  await page.locator('[data-sample="vague"]').click();
  await page.locator('#ageYears').fill('20');
  await page.locator('#offer-form button[type="submit"]').click();
  await expect(page.locator('.status-banner--needs_review')).toBeVisible();
  await expect(page.locator('#results')).toContainText('Missing contract type');
  await expect(page.locator('.parsed-fields')).toContainText('Age requirement in offer');
  await expect(page.locator('.parsed-fields')).toContainText('Not provided');
  await expect(page.locator('.summary-status')).toHaveText(['Unknown', 'Unknown']);

  await page.locator('[data-sample="minor"]').click();
  await page.locator('#ageYears').fill('17');
  await page.locator('#offer-form button[type="submit"]').click();
  await expect(page.locator('.status-banner--needs_review')).toBeVisible();
  await expect(page.locator('#results')).toContainText('Night work for a minor');

  await page.locator('[data-sample="range"]').click();
  await page.locator('#ageYears').fill('20');
  await page.locator('#offer-form button[type="submit"]').click();
  await expect(page.locator('.status-banner--needs_review')).toBeVisible();
  await expect(page.locator('#results')).toContainText('Pay range crosses hourly minimum');
});

test('scholarship demo examples are collapsed and fill synthetic review cases', async ({ page }) => {
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#tab-scholarships').click();
  await page.locator('label[for="scholarship-source-text"]').click();

  await expect(page.locator('[data-scholarship-sample="complete"]')).toBeHidden();
  await openDemoExamples(page, 'scholarships');

  const statusTile = page.locator('[data-scholarship-summary="status"]');
  await page.locator('[data-scholarship-sample="complete"]').click();
  await expect(page.locator('#scholarship-text')).toHaveValue(/^DEMO —/);
  await page.locator('#scholarship-form button[type="submit"]').click();
  await expect(page.locator('#scholarship-result')).toContainText('No flags found');
  await expect(statusTile).toHaveClass(/dashboard-summary-item--ok/);

  await page.locator('[data-scholarship-sample="incomplete"]').click();
  await page.locator('#scholarship-form button[type="submit"]').click();
  await expect(page.locator('#scholarship-result')).toContainText('Needs review');
  await expect(page.locator('#scholarship-result')).toContainText('Missing application deadline');
  await expect(statusTile).toHaveClass(/dashboard-summary-item--flag/);

  await page.locator('[data-scholarship-sample="gpaBelow"]').click();
  await page.locator('#scholarship-form button[type="submit"]').click();
  await expect(page.locator('#scholarship-result')).toContainText('Issues found');
  await expect(page.locator('#scholarship-result')).toContainText('GPA below requirement');
  await expect(statusTile).toHaveClass(/dashboard-summary-item--flag/);
});

test('scholarship context controls align when the payout label wraps', async ({ page }) => {
  await page.setViewportSize({ width: 1532, height: 900 });
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('button[data-lang="pl"]').click();
  await page.locator('#tab-scholarships').click();
  await page.locator('label[for="scholarship-source-text"]').click();

  const geometry = await page.evaluate(() => [
    'scholarship-today',
    'scholarship-age',
    'scholarship-gpa',
    'scholarship-education',
    'scholarship-months',
  ].map((id) => {
    const rect = document.getElementById(id).getBoundingClientRect();
    return { id, top: rect.top, height: rect.height };
  }));
  const tops = geometry.map(({ top }) => top);
  const heights = geometry.map(({ height }) => height);
  expect(Math.max(...tops) - Math.min(...tops), JSON.stringify(geometry)).toBeLessThanOrEqual(1);
  expect(Math.max(...heights) - Math.min(...heights), JSON.stringify(geometry)).toBeLessThanOrEqual(1);
});

test('scholarship deadline colors and clear action reset the whole form', async ({ page }) => {
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('button[data-lang="pl"]').click();
  const initialToday = await page.locator('#scholarship-today').inputValue();
  await page.locator('#tab-scholarships').click();
  await page.locator('label[for="scholarship-source-text"]').click();
  await openDemoExamples(page, 'scholarships');
  await page.locator('[data-scholarship-sample="complete"]').click();

  const daysLeftTile = page.locator('[data-scholarship-summary="days-left"]');
  const statusTile = page.locator('[data-scholarship-summary="status"]');
  const submit = page.locator('#scholarship-form button[type="submit"]');

  await page.locator('#scholarship-today').fill('2027-01-24');
  await submit.click();
  await expect(daysLeftTile).toHaveClass(/dashboard-summary-item--review/);
  await expect(daysLeftTile).toContainText('7');
  await expect(statusTile).toHaveClass(/dashboard-summary-item--flag/);
  await expect(statusTile).toContainText('Wymaga weryfikacji');

  await page.locator('#scholarship-today').fill('2027-01-23');
  await submit.click();
  await expect(daysLeftTile).not.toHaveClass(/dashboard-summary-item--(?:review|flag)/);
  await expect(daysLeftTile).toContainText('8');
  await expect(statusTile).toHaveClass(/dashboard-summary-item--ok/);
  await expect(statusTile).toContainText('Brak wykrytych flag');

  await page.locator('#scholarship-today').fill('2027-02-01');
  await submit.click();
  await expect(daysLeftTile).toHaveClass(/dashboard-summary-item--flag/);
  await expect(daysLeftTile).toContainText('-1');
  await expect(statusTile).toHaveClass(/dashboard-summary-item--flag/);
  await expect(statusTile).toContainText('Wykryto problemy');

  await expect(page.locator('#scholarship-clear')).toHaveText('Wyczyść');
  await page.locator('#scholarship-clear').click();
  await expect(page.locator('#scholarship-result')).toBeHidden();
  expect(await page.locator('#scholarship-result').textContent()).toBe('');
  await expect(page.locator('#scholarship-status')).toHaveText('');
  await expect(page.locator('#scholarship-text')).toHaveValue('');
  await expect(page.locator('#scholarship-age')).toHaveValue('');
  await expect(page.locator('#scholarship-gpa')).toHaveValue('');
  await expect(page.locator('#scholarship-education')).toHaveValue('unknown');
  await expect(page.locator('#scholarship-months')).toHaveValue('none');
  await expect(page.locator('#scholarship-custom-months-field')).toBeHidden();
  await expect(page.locator('#scholarship-months-custom')).toBeDisabled();
  await expect(page.locator('#scholarship-today')).toHaveValue(initialToday);
  await expect(page.locator('#scholarship-source-text')).toBeChecked();
});

test('scholarship clear removes search results without switching source', async ({ page }) => {
  const results = [{
    title: 'Scholarship result',
    url: 'https://example.com/scholarship',
    description: 'Synthetic scholarship search result.',
    category: 'likely_listing',
  }];
  await page.route('**/api/search-web', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, results, provider: 'test', searchType: 'scholarship' }),
    });
  });

  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('button[data-lang="pl"]').click();
  await page.locator('#tab-scholarships').click();
  const query = page.locator('#scholarship-search-query');
  const search = page.locator('#scholarship-search-form button[type="submit"]');
  const resultPanel = page.locator('#scholarship-search-results');
  const searchStatus = page.locator('#scholarship-search-status');

  await query.fill('stypendium');
  await search.click();
  await expect(resultPanel).toBeVisible();
  await expect(resultPanel).toContainText('Scholarship result');
  await page.locator('#scholarship-age').fill('20');
  await page.locator('#scholarship-clear').click();

  await expect(query).toHaveValue('');
  await expect(resultPanel).toBeHidden();
  expect(await resultPanel.textContent()).toBe('');
  await expect(searchStatus).toHaveText('');
  await expect(page.locator('#scholarship-source-search')).toBeChecked();
  await expect(page.locator('#module-scholarships')).toBeVisible();
  await expect(page.locator('#scholarship-age')).toHaveValue('');

  await query.fill('stypendium');
  await search.click();
  await expect(resultPanel).toBeVisible();
  await expect(page.locator('#scholarship-search-clear')).toHaveText('Wyczyść wyniki wyszukiwania');
  await page.locator('#scholarship-search-clear').click();
  await expect(query).toHaveValue('');
  await expect(resultPanel).toBeHidden();
  expect(await resultPanel.textContent()).toBe('');
  await expect(searchStatus).toHaveText('');
  await expect(page.locator('#scholarship-source-search')).toBeChecked();
});

test('college demo examples fill synthetic form values without submitting', async ({ page }) => {
  let gradbuddyCalls = 0;
  await page.route('**/api/gradbuddy-plan', async (route) => {
    gradbuddyCalls += 1;
    await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#tab-college').click();
  await expect(page.locator('[data-college-sample="economics"]')).toBeHidden();
  await openDemoExamples(page, 'college');

  await page.locator('[data-college-sample="computerScience"]').click();
  await expect(page.locator('#gb-college')).toHaveValue('173045');
  await expect(page.locator('#gb-major')).toHaveValue('Computer Science');
  await expect(page.locator('#gb-degree-type')).toHaveValue('bachelors');
  await expect(page.locator('#gb-state')).toHaveValue('MN');
  await expect(page.locator('#gb-family-income')).toHaveValue('60000');
  await expect(page.locator('#gb-parent-contribution')).toHaveValue('5000');
  await expect(page.locator('#gradbuddy-status')).toContainText('Synthetic demo data loaded');
  expect(gradbuddyCalls).toBe(0);
});

test('college result shows readable localized details instead of raw JSON', async ({ page }) => {
  const response = {
    ok: true,
    context: {
      college_id: '173045',
      college_name: 'Augsburg University',
      degree_type: 'bachelors',
      state: 'MN',
      housing: 'on_campus',
      major_family: { name: 'Computer Science' },
    },
    person: {
      major: 'Computer Science',
      degree_type: 'bachelors',
      state: 'MN',
      starting_income: 82286,
    },
    defaults: {
      college: { id: '173045', name: 'Augsburg University' },
      costs: {
        tuition: 50686,
        room_and_board: 18839,
        other_expenses: 4829,
        total: 74354,
        housing: 'on_campus',
        years: 4,
      },
      aid: { grants: 47093 },
      salary: { amount: 82286, basis: { projected_to_year: 2031 } },
    },
    outcome: {
      kind: 'no-plan',
      reason: 'over-budget',
      borrowed_if_funded: { borrowed: 95247 },
      minimum_feasible_budget: 1401,
    },
    result: {
      success: false,
      total_borrowed: 0,
      minimum_monthly_payment: 1400.38,
      minimum_feasible_budget: 1401,
      first_year_income: 82286,
      total_cost: 0,
    },
    lowest_fixed_payment: {
      monthly_payment: 1401,
      result: { total_cost: 181013 },
    },
    explanation: {
      title: 'Paying this back would take more than your budget',
      lead: "You'd borrow $95,247 for college, and paying it back takes at least $1,410 a month. That is more than your budget.",
      details: [
        "With a $82,286 starting salary, we budget 20% of it for loan payments, about $1,371 a month. This plan's loans would need about $1,410 a month. Keeping loan payments to about 20% of your salary before taxes leaves room for rent, food and savings.",
        'At that payment, the loans would be paid off in 2042, for $181,013 in total.',
        'A provider detail without a Polish translation',
      ],
    },
    link: { url: 'https://example.com/college-plan' },
  };
  await page.route('**/api/gradbuddy-plan', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(response) });
  });

  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('button[data-lang="pl"]').click();
  await page.locator('#tab-college').click();
  await page.locator('#gradbuddy-form button[type="submit"]').click();

  await expect(page.locator('#gradbuddy-result')).toBeVisible();
  await expect(page.locator('#gradbuddy-title')).toHaveText('Spłata pożyczki przekroczyłaby Twój budżet');
  await expect(page.locator('#gradbuddy-summary')).toContainText('Szacowana kwota potrzebna');
  await expect(page.locator('#gradbuddy-summary')).toContainText('Przy początkowym wynagrodzeniu');
  await expect(page.locator('#gradbuddy-summary')).not.toContainText('A provider detail without a Polish translation');
  await expect(page.locator('#gradbuddy-summary')).not.toContainText('$0.00');
  await expect(page.locator('#gradbuddy-status')).toContainText('Nie znaleziono pasującego planu');
  await expect(page.locator('#gradbuddy-details-content')).toContainText('Koszty studiów');
  await expect(page.locator('#gradbuddy-details-content')).toContainText('Augsburg University');
  await expect(page.locator('#gradbuddy-details-content')).not.toContainText('"borrowing_strategy"');
  await expect(page.locator('#gradbuddy-json')).toHaveCount(0);

  await page.locator('#gradbuddy-details summary').click();
  await expect(page.locator('#gradbuddy-details-content')).toBeVisible();
  await page.locator('button[data-lang="en"]').click();
  await expect(page.locator('#gradbuddy-title')).toHaveText('Paying this back would take more than your budget');
  await expect(page.locator('#gradbuddy-summary')).toContainText('A provider detail without a Polish translation');
  await expect(page.locator('#gradbuddy-details-content')).toContainText('Study costs');
  await expect(page.locator('#gradbuddy-details-content')).toContainText('Bachelor’s degree');
});

test('college plans can be saved and compared in EN and PL', async ({ page }) => {
  const makeResponse = (name, id, borrowed, monthly, total, contribution) => ({
    ok: true,
    context: {
      college_id: id,
      college_name: name,
      degree_type: 'bachelors',
      state: 'MN',
      major_family: { name: 'Economics' },
    },
    person: {
      major: 'Economics',
      degree_type: 'bachelors',
      state: 'MN',
      parent_contribution: contribution,
    },
    defaults: {
      college: { id, name },
      costs: { total: 50000 },
      aid: {},
      salary: {},
    },
    outcome: { kind: 'plan' },
    result: {
      total_borrowed: borrowed,
      total_cost: total,
      minimum_feasible_budget: 1000,
      success: true,
    },
    headline: { monthly_payment: monthly },
    link: { url: `https://example.com/plans/${id}` },
    explanation: { title: 'Plan ready', lead: 'A synthetic plan.', details: [] },
  });
  const responses = {
    174066: makeResponse('University of Minnesota-Twin Cities', '174066', 10000, 1000, 20000, 2500),
    173045: makeResponse('Augsburg University', '173045', 20000, 2000, 40000, 5000),
  };
  let calls = 0;
  await page.route('**/api/gradbuddy-plan', async (route) => {
    calls += 1;
    const body = route.request().postDataJSON();
    const response = responses[String(body.person.college)] || responses[174066];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    });
  });

  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#tab-college').click();
  await page.locator('#gradbuddy-form button[type="submit"]').click();
  await expect(page.locator('#gradbuddy-result')).toBeVisible();
  await expect(page.locator('#college-save-a')).toBeEnabled();
  await page.locator('#college-save-a').click();
  await expect(page.locator('#college-compare')).toBeVisible();
  await expect(page.locator('#college-compare-content')).toContainText('Save both results');

  await page.locator('#gb-college').fill('173045');
  await page.locator('#gb-major').fill('Computer Science');
  await page.locator('#gb-parent-contribution').fill('5000');
  await expect(page.locator('#gradbuddy-result')).toBeHidden();
  await expect(page.locator('#college-save-b')).toBeDisabled();
  await page.locator('#gradbuddy-form button[type="submit"]').click();
  await expect(page.locator('#gradbuddy-result')).toBeVisible();
  await page.locator('#college-save-b').click();

  await expect(page.locator('.college-compare-table')).toBeVisible();
  await expect(page.locator('#college-compare-content')).toContainText('Variant A');
  await expect(page.locator('#college-compare-content')).toContainText('Variant B');
  await expect(page.locator('#college-compare-content')).toContainText('University of Minnesota-Twin Cities');
  await expect(page.locator('#college-compare-content')).toContainText('Augsburg University');
  await expect(page.locator('#college-compare-content')).toContainText('$10,000.00');
  await expect(page.locator('#college-compare-content')).toContainText('$20,000.00');
  await expect(page.locator('#college-compare-content')).toContainText('$2,500.00');
  await expect(page.locator('#college-compare-content')).toContainText('$5,000.00');
  await expect(page.locator('#college-compare-content')).not.toContainText('"borrowing_strategy"');
  expect(calls).toBe(2);

  await page.locator('button[data-lang="pl"]').click();
  await expect(page.locator('#college-compare-title')).toHaveText('Porównaj dwa plany studiów w USA');
  await expect(page.locator('#college-compare-content')).toContainText('Wariant A');
  await expect(page.locator('#college-compare-content')).toContainText('Uczelnia');
  await expect(page.locator('#college-compare-content')).toContainText('Kwota pożyczki / potrzebna');
  await expect(page.locator('.college-variant-actions-title')).toHaveText('Zapisz bieżący wynik do porównania');
  await expect(page.locator('.college-compare-table')).toHaveCSS('font-size', '15px');

  await page.locator('#college-clear-compare').click();
  await expect(page.locator('#college-compare')).toBeHidden();
});

test('manual text recovery works when search providers return challenges', async ({ page }) => {
  let searchCalls = 0;
  let fetchCalls = 0;
  const challenge = {
    ok: false,
    errorCode: 'SEARCH_PROVIDER_CHALLENGE',
    error: 'The search provider is showing a verification challenge. Try again later or paste the text manually.',
  };

  // Simulate Pracuj.pl, DuckDuckGo, and Firecrawl failures at the browser API
  // boundary. The subsequent local parse must not make another provider call.
  await page.route('**/api/search-web', async (route) => {
    searchCalls += 1;
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify(challenge),
    });
  });
  await page.route('**/api/fetch-url', async (route) => {
    fetchCalls += 1;
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify(challenge),
    });
  });

  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#offer-search-query').fill('student');
  await page.locator('#offer-search-form button[type="submit"]').click();

  const recovery = page.locator('#offer-search-results .dashboard-fetch-error');
  await expect(recovery).toBeVisible();
  await expect(recovery).toContainText('Paste text manually');
  await recovery.locator('button').click();
  await expect(page.locator('#offer-source-text')).toBeChecked();
  await expect(page.locator('#rawText')).toBeVisible();

  await page.locator('#rawText').fill('Umowa zlecenie, 35 zł brutto/h');
  await page.locator('#workStartPeriod').selectOption('exact');
  await page.locator('#workDate').fill('2027-01-05');
  await page.locator('#ageYears').fill('20');
  const callsBeforeLocalCheck = searchCalls;
  await page.locator('#offer-form button[type="submit"]').click();

  await expect(page.locator('.status-banner--needs_review')).toBeVisible();
  await expect(page.locator('#results .error-box')).toHaveCount(0);
  expect(searchCalls).toBe(callsBeforeLocalCheck);
  expect(fetchCalls).toBe(0);
});

test('live fetch trimming notice and provider recovery remain available', async ({ page }) => {
  let failFetch = false;
  await page.route('**/api/fetch-url', async (route) => {
    if (failFetch) {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: false,
          errorCode: 'SEARCH_PROVIDER_CHALLENGE',
          error: 'The search provider is showing a verification challenge. Try again later or paste the text manually.',
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        sourceMode: 'live',
        sourceUrl: 'https://example.com/offer',
        fetchedAt: '2026-12-26T12:00:00.000Z',
        rawText: 'Umowa zlecenie, 35 zł brutto/h\n### Więcej od tego ogłoszeniodawcy\nUmowa o pracę, 4 000 zł miesięcznie',
      }),
    });
  });

  // A live fetch keeps the original text visible and explains the analysis-only trim.
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('label[for="offer-source-link"]').click();
  await page.locator('#public-url').fill('https://example.com/offer');
  await page.locator('#public-url-form button[type="submit"]').click();
  await expect(page.locator('#public-url-result')).toBeVisible();
  await page.locator('#use-offer-text').click();
  await expect(page.locator('#source-trim-note')).toBeVisible();
  await expect(page.locator('#source-trim-note')).toContainText('Related listings omitted');
  expect(await page.locator('#rawText').inputValue()).toContain('Więcej od tego ogłoszeniodawcy');

  // Editing makes the text manually owned again, so the note and live trim go away.
  await page.locator('#rawText').fill('Umowa zlecenie, 35 zł brutto/h');
  await expect(page.locator('#source-trim-note')).toBeHidden();

  // The existing challenge recovery path remains available.
  failFetch = true;
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('label[for="offer-source-link"]').click();
  await page.locator('#public-url').fill('https://example.com/offer');
  await page.locator('#public-url-form button[type="submit"]').click();
  const recovery = page.locator('#public-url-recovery .dashboard-fetch-error');
  await expect(recovery).toBeVisible();
  await recovery.locator('button').click();
  await expect(page.locator('#offer-source-text')).toBeChecked();
  await expect(page.locator('#rawText')).toBeVisible();

  // An empty server-side fallback is authoritative and is not repeated in the browser.
  let searchCalls = 0;
  await page.route('**/api/search-web', async (route) => {
    searchCalls += 1;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, results: [], fallbackUsed: true, fallbackMode: 'job' }),
    });
  });
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#offer-search-query').fill('student');
  await page.locator('#offer-search-form button[type="submit"]').click();
  await expect(page.locator('#offer-search-results')).toContainText('No job offers found');
  expect(searchCalls).toBe(1);
});

test('scholarship page changes keep the current scroll position', async ({ page }) => {
  const results = Array.from({ length: 7 }, (_, index) => ({
    title: `Scholarship ${index + 1}`,
    url: `https://example.com/scholarship-${index + 1}`,
    description: `Synthetic scholarship description ${index + 1}`,
    category: 'likely_listing',
  }));
  await page.route('**/api/search-web', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, results, provider: 'test', searchType: 'scholarship' }),
    });
  });

  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#tab-scholarships').click();
  await page.locator('#scholarship-search-query').fill('stypendium');
  await page.locator('#scholarship-search-form button[type="submit"]').click();
  const pageStatus = page.locator('#scholarship-search-results .dashboard-search-page-status');
  await expect(pageStatus).toHaveText('Page 1 / 3');

  await page.evaluate(() => {
    document.querySelector('#scholarship-search-results [data-page="3"]')
      ?.scrollIntoView({ block: 'center' });
  });
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(0);
  await page.locator('#scholarship-search-results [data-page="3"]').click();
  await expect(pageStatus).toHaveText('Page 3 / 3');
  const after = await page.evaluate(() => window.scrollY);
  expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
});

test('search results use three-card pages and the filter hides cards visually', async ({ page }) => {
  const results = Array.from({ length: 7 }, (_, index) => ({
    title: `Result ${index + 1}`,
    url: `https://example.com/result-${index + 1}`,
    description: `Description ${index + 1}`,
    category: index >= 5 ? 'article_or_info' : 'likely_listing',
  }));
  await page.route('**/api/search-web', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, results, provider: 'test', searchType: 'scholarship' }),
    });
  });

  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#tab-scholarships').click();
  await page.locator('#scholarship-search-query').fill('student');
  await page.locator('#scholarship-search-form button[type="submit"]').click();

  const visibleCards = page.locator('#scholarship-search-results .dashboard-search-result:visible');
  const pagination = page.locator('#scholarship-search-results .dashboard-search-pagination');
  const pageStatus = page.locator('#scholarship-search-results .dashboard-search-page-status');
  const visibleTitles = () => page.locator('#scholarship-search-results .dashboard-search-result')
    .evaluateAll((cards) => cards
      .filter((card) => !card.hidden)
      .map((card) => card.querySelector('a')?.textContent));

  await expect(visibleCards).toHaveCount(3);
  await expect(pageStatus).toHaveText('Page 1 / 3');
  expect(await visibleTitles()).toEqual(['Result 1', 'Result 2', 'Result 3']);

  await page.locator('#scholarship-search-results [data-page="2"]').click();
  await expect(visibleCards).toHaveCount(3);
  await expect(pageStatus).toHaveText('Page 2 / 3');
  expect(await visibleTitles()).toEqual(['Result 4', 'Result 5', 'Result 6']);

  await pagination.getByRole('button', { name: 'Previous', exact: true }).click();
  await expect(pageStatus).toHaveText('Page 1 / 3');
  expect(await visibleTitles()).toEqual(['Result 1', 'Result 2', 'Result 3']);
  await pagination.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(pageStatus).toHaveText('Page 2 / 3');
  expect(await visibleTitles()).toEqual(['Result 4', 'Result 5', 'Result 6']);

  await page.locator('button[data-lang="pl"]').click();
  await expect(pageStatus).toHaveText('Strona 2 / 3');
  await expect(page.locator('#scholarship-search-results .dashboard-search-pagination')).toHaveAttribute(
    'aria-label',
    'Strony wyników wyszukiwania',
  );
  await page.locator('button[data-lang="en"]').click();

  await pagination.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(visibleCards).toHaveCount(1);
  await expect(pageStatus).toHaveText('Page 3 / 3');
  expect(await visibleTitles()).toEqual(['Result 7']);
  await expect(pagination.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();

  await page.locator('#scholarship-search-query').fill('scholarship for students');
  await page.locator('#scholarship-search-form button[type="submit"]').click();
  await expect(pageStatus).toHaveText('Page 1 / 3');
  await expect(visibleCards).toHaveCount(3);
  expect(await visibleTitles()).toEqual(['Result 1', 'Result 2', 'Result 3']);

  await pagination.locator('[data-page="3"]').click();
  await expect(pageStatus).toHaveText('Page 3 / 3');
  const filter = page.locator('#scholarship-search-results .dashboard-search-filter input');
  await filter.check();
  await expect(page.locator('#scholarship-search-status')).toHaveText('5 result(s). Choose Load & check.');
  await expect(pageStatus).toHaveText('Page 1 / 2');
  await expect(visibleCards).toHaveCount(3);
  expect(await visibleTitles()).toEqual(['Result 1', 'Result 2', 'Result 3']);
  const hiddenDisplays = await page.locator('#scholarship-search-results .dashboard-search-result')
    .evaluateAll((cards) => cards
      .filter((card) => card.hidden)
      .map((card) => getComputedStyle(card).display));
  expect(hiddenDisplays.length).toBeGreaterThan(0);
  expect(hiddenDisplays.every((display) => display === 'none')).toBe(true);

  await page.locator('#scholarship-search-results [data-page="2"]').click();
  await expect(visibleCards).toHaveCount(2);
  expect(await visibleTitles()).toEqual(['Result 4', 'Result 5']);

  await filter.uncheck();
  await expect(pageStatus).toHaveText('Page 1 / 3');
  await expect(visibleCards).toHaveCount(3);
  await page.addScriptTag({ content: axeSource });
  expect(await scanForViolations(page)).toEqual([]);
});

test('search cards trim descriptions and explain search list pages', async ({ page }) => {
  const results = [
    {
      title: 'Praca w Warszawie – Aktualne oferty pracy',
      url: 'https://pl.jooble.org/jobs/warszawa',
      description: 'Zbiorcza lista ofert',
    },
    {
      title: 'Student offer',
      url: 'https://www.pracuj.pl/praca/student-oferta,oferta,123',
      description: 'x'.repeat(400),
    },
  ];
  await page.route('**/api/search-web', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, results }),
    });
  });

  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#tab-scholarships').click();
  await page.locator('#scholarship-search-query').fill('student');
  await page.locator('#scholarship-search-form button[type="submit"]').click();

  const cards = page.locator('#scholarship-search-results .dashboard-search-result');
  const studentCard = cards.filter({ hasText: 'Student offer' });
  const searchListCard = cards.filter({ hasText: 'Praca w Warszawie' });
  await expect(cards).toHaveCount(2);
  await expect(studentCard).toContainText('Student offer');
  await expect(searchListCard).toHaveClass(/dashboard-search-result--search_list/);
  await expect(searchListCard.locator('.result-category')).toHaveText(
    'Multiple offers on one page — not a single offer',
  );
  await expect(searchListCard.locator('.dashboard-search-list-hint')).toHaveText(
    'Do not load this page as one offer. Open it, choose one specific offer, then paste that offer’s link or text.',
  );
  await expect(searchListCard.getByRole('button', { name: 'Load & check', exact: true })).toHaveCount(0);
  await expect(searchListCard.getByRole('link', { name: 'Open page & choose one offer', exact: true })).toBeVisible();
  await expect(studentCard.getByRole('button', { name: 'Load & check', exact: true })).toBeVisible();

  const descriptionText = await studentCard.locator('.dashboard-search-result-description').textContent();
  expect(descriptionText).toBe(`${'x'.repeat(217)}...`);
  expect(descriptionText.length).toBe(220);

  await page.locator('button[data-lang="pl"]').click();
  await expect(searchListCard.locator('.result-category')).toHaveText(
    'Strona zbiorcza — wiele ofert, nie jedna oferta',
  );
  await expect(searchListCard.locator('.dashboard-search-list-hint')).toHaveText(
    'Nie ładuj tej strony jako jednej oferty. Otwórz ją, wybierz jedno konkretne ogłoszenie, a potem wklej link lub tekst tej oferty.',
  );
  await expect(searchListCard.getByRole('button', { name: 'Załaduj i sprawdź', exact: true })).toHaveCount(0);
  await expect(searchListCard.getByRole('link', { name: 'Otwórz stronę i wybierz jedną ofertę', exact: true })).toBeVisible();
});

test('job search hides aggregator-only results behind a toggle', async ({ page }) => {
  let fetchCalls = 0;
  const results = [{
    title: 'Wyniki wyszukiwania – wiele ofert',
    url: 'https://pl.jooble.org/jobs/warszawa',
    description: 'Zbiorcza lista ofert',
    category: 'search_list',
  }];
  await page.route('**/api/search-web', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, results }),
    });
  });
  await page.route('**/api/fetch-url', async (route) => {
    fetchCalls += 1;
    await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#offer-search-query').fill('praca warszawa 2027');
  await page.locator('#offer-search-form button[type="submit"]').click();

  const resultPanel = page.locator('#offer-search-results');
  await expect(resultPanel).toContainText('No individual offers found — refine the role and city.');
  await expect(resultPanel).toContainText('cashier Warsaw');
  await expect(resultPanel.locator('.dashboard-search-guidance-title')).toHaveCount(1);
  await expect(page.locator('#offer-search-status')).toHaveText('');
  await expect(resultPanel.locator('.dashboard-search-result')).toHaveCount(0);
  const showButton = resultPanel.getByRole('button', { name: 'Show aggregate pages (1)' });
  await expect(showButton).toBeVisible();
  await showButton.click();

  const card = resultPanel.locator('.dashboard-search-result');
  await expect(card).toBeVisible();
  await expect(card).toHaveClass(/dashboard-search-result--search_list/);
  await expect(card.locator('.result-category')).toHaveText(
    'Multiple offers on one page — not a single offer',
  );
  await expect(card.getByRole('button', { name: 'Load & check', exact: true })).toHaveCount(0);
  await expect(card.getByRole('link', { name: 'Open page & choose one offer', exact: true })).toBeVisible();
  await expect(page.locator('#offer-search-status')).toHaveText(
    '1 search-list result(s). Open a page and choose one specific offer.',
  );

  const hideButton = resultPanel.getByRole('button', { name: 'Hide aggregate pages (1)' });
  await expect(hideButton).toBeVisible();
  const toggleMargin = await hideButton.evaluate((node) => Number.parseFloat(getComputedStyle(node).marginTop));
  expect(toggleMargin).toBeGreaterThan(0);
  await hideButton.click();
  await expect(resultPanel).toContainText('No individual offers found — refine the role and city.');
  await expect(resultPanel.locator('.dashboard-search-result')).toHaveCount(0);
  expect(fetchCalls).toBe(0);
});

test('scholarship search lists use the same safe card and styling', async ({ page }) => {
  const results = [{
    title: 'Jobs in Warsaw',
    url: 'https://pl.jooble.org/jobs/warszawa',
    description: 'Zbiorcza lista wyników',
    category: 'likely_listing',
  }];
  await page.route('**/api/search-web', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, results, searchType: 'scholarship' }),
    });
  });

  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#tab-scholarships').click();
  await page.locator('#scholarship-search-query').fill('stypendium');
  await page.locator('#scholarship-search-form button[type="submit"]').click();

  const card = page.locator('#scholarship-search-results .dashboard-search-result');
  await expect(card).toBeVisible();
  await expect(card).toHaveClass(/dashboard-search-result--search_list/);
  await expect(card).toHaveCSS('border-top-style', 'dashed');
  await expect(card.locator('.result-category')).toHaveText(
    'Multiple offers on one page — not a single offer',
  );
  await expect(card.locator('.result-category')).toHaveCSS('border-top-width', '0px');
  await expect(card.getByRole('button', { name: 'Load & check', exact: true })).toHaveCount(0);
  const openLink = card.getByRole('link', { name: 'Open page & choose one offer', exact: true });
  await expect(openLink).toBeVisible();
  await expect(openLink).toHaveCSS('text-decoration-line', 'none');
  await expect(page.locator('#scholarship-search-status')).toHaveText(
    '1 search-list result(s). Open a page and choose one specific offer.',
  );

  await page.locator('button[data-lang="pl"]').click();
  await expect(card.locator('.result-category')).toHaveText(
    'Strona zbiorcza — wiele ofert, nie jedna oferta',
  );
  await expect(card.getByRole('button', { name: 'Załaduj i sprawdź', exact: true })).toHaveCount(0);
});

test('search results are not capped at ten and a lone search-list page has the right status', async ({ page }) => {
  const results = [
    {
      title: 'Student offer',
      url: 'https://www.pracuj.pl/praca/student-oferta,oferta,123',
      description: 'Single offer',
      category: 'likely_listing',
    },
    ...Array.from({ length: 12 }, (_, index) => ({
      title: `Jobs in Warsaw ${index + 1}`,
      url: `https://pl.jooble.org/jobs/warszawa?result=${index + 1}`,
      description: 'Multiple offers',
      category: 'search_list',
    })),
  ];
  await page.route('**/api/search-web', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, results }),
    });
  });

  await page.goto('/public/index.html', { waitUntil: 'networkidle' });
  await page.locator('#tab-scholarships').click();
  await page.locator('#scholarship-search-query').fill('stypendium');
  await page.locator('#scholarship-search-form button[type="submit"]').click();

  const cards = page.locator('#scholarship-search-results .dashboard-search-result');
  await expect(cards).toHaveCount(13);
  await expect(page.locator('#scholarship-search-status')).toHaveText(
    '13 result(s). Choose Load & check.',
  );

  await page.locator('#scholarship-search-results [data-page="5"]').click();
  const visibleCard = page.locator('#scholarship-search-results .dashboard-search-result:visible');
  await expect(visibleCard).toHaveCount(1);
  await expect(visibleCard).toHaveClass(/dashboard-search-result--search_list/);
  await expect(page.locator('#scholarship-search-status')).toHaveText(
    '1 search-list result(s). Open a page and choose one specific offer.',
  );
  await expect(visibleCard.getByRole('button', { name: 'Load & check', exact: true })).toHaveCount(0);
  await expect(visibleCard.getByRole('link', { name: 'Open page & choose one offer', exact: true })).toBeVisible();
});