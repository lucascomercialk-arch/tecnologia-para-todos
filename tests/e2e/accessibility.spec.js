'use strict';

const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { setupOfflineSafeRoutes, mockTasksApi, mockMetricsApi } = require('./helpers');

function formatViolations(violations) {
  if (!violations.length) return 'Nenhuma violação.';
  return violations
    .map((v) => {
      const targets = (v.nodes || [])
        .slice(0, 5)
        .map((n) => `    - ${(n.target || []).join(' > ')}${n.failureSummary ? `: ${n.failureSummary.replace(/\s+/g, ' ').trim()}` : ''}`)
        .join('\n');
      return `[${v.impact}] ${v.id}: ${v.help}\n  Ref: ${v.helpUrl}\n${targets}`;
    })
    .join('\n\n');
}

async function expectNoSeriousA11yViolations(page, viewName) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const blocking = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious'
  );
  expect(blocking, `Acessibilidade (${viewName}):\n${formatViolations(blocking)}`).toEqual([]);
}

test.describe('Acessibilidade automatizada com axe-core (Ref: #17)', () => {
  test.beforeEach(async ({ page }) => {
    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);
    await mockMetricsApi(page);
  });

  test('Home não possui violações críticas ou sérias', async ({ page }) => {
    await page.goto('/#inicio');
    await expect(page.locator('#view-inicio')).toBeVisible();
    await expectNoSeriousA11yViolations(page, 'Home');
  });

  test('Hub de Trilhas não possui violações críticas ou sérias', async ({ page }) => {
    await page.goto('/#inicio');
    await page.click('#tab-aulas');
    await expect(page.locator('#tracks-hub-view')).toBeVisible();
    await expectNoSeriousA11yViolations(page, 'Hub de Trilhas');
  });

  test('Visualização de Aula não possui violações críticas ou sérias', async ({ page }) => {
    await page.goto('/#inicio');
    await page.click('#tab-aulas');
    await page.click('[data-open-track="python"]');
    await expect(page.locator('#track-detail-view')).toBeVisible();
    await expect(page.locator('#lesson-cards')).toBeVisible();
    await expectNoSeriousA11yViolations(page, 'Visualização de Aula');
  });

  test('Glossário não possui violações críticas ou sérias', async ({ page }) => {
    await page.goto('/#inicio');
    await page.click('#tab-glossario');
    await expect(page.locator('#glossary-grid')).toBeVisible();
    await expectNoSeriousA11yViolations(page, 'Glossário');
  });

  test('Playground (Python e Modo Web) não possui violações críticas ou sérias', async ({ page }) => {
    await page.goto('/#inicio');
    await page.click('#tab-playground');
    await expect(page.locator('.fallback-editor')).toBeVisible();
    await expectNoSeriousA11yViolations(page, 'Playground Python');

    await page.click('#pg-mode-web');
    await expect(page.locator('#pg-web-preview')).toBeVisible();
    await expectNoSeriousA11yViolations(page, 'Playground Modo Web');
  });
});
