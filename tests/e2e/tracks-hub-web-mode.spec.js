'use strict';

const { test, expect } = require('@playwright/test');
const { setupOfflineSafeRoutes, mockTasksApi, mockMetricsApi } = require('./helpers');

test.describe('Hub de Trilhas, Lógica, HTML & CSS e Modo Web isolado', () => {
  test('exibe Hub com progresso geral, trilhas futuras, quiz de Lógica e persistência multi-trilha', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);
    const metricsMock = await mockMetricsApi(page, { mode: 'online' });

    await page.goto('/#aulas');
    await expect(page.locator('#tracks-hub-view')).toBeVisible();
    await expect(page.locator('#hub-overall-summary')).toContainText('0 de 16 aulas concluídas no total · 0%');

    // Cards ativos e futuros ("Em breve")
    await expect(page.locator('[data-track-card="logic"]')).toContainText('Lógica de Programação');
    await expect(page.locator('[data-track-card="python"]')).toContainText('Python');
    await expect(page.locator('[data-track-card="html_css"]')).toContainText('HTML & CSS');
    await expect(page.locator('[data-track-card="javascript"]')).toContainText('Em breve');
    await expect(page.locator('[data-track-card="git_github"] button')).toBeDisabled();

    // Entra na trilha Lógica, responde quiz sem digitação e conclui Aula 1
    await page.click('[data-open-track="logic"]');
    await expect(page.locator('#track-detail-view')).toBeVisible();
    await expect(page.locator('#lesson-hero')).toContainText('O Computador é Literal');

    const quiz = page.locator('[data-logic-quiz="l1-quiz"]');
    await expect(quiz).toBeVisible();
    await quiz.locator('label.logic-quiz-option:has(input[value="b"])').click();
    await quiz.locator('[data-quiz-check="l1-quiz"]').click();
    await expect(quiz.locator('.logic-quiz-feedback.is-correct')).toBeVisible();

    await page.click('#lesson-complete-btn');
    await expect(page.locator('#track-progress-summary')).toContainText('1 de 5 aulas concluídas · 20%');

    await expect.poll(async () =>
      (await metricsMock.getEvents()).some(
        (e) => e.event_type === 'lesson_completed' && e.meta.track === 'logic' && e.meta.lesson_id === 'logic-1'
      )
    ).toBe(true);

    // Volta para o Hub, recarrega página e valida persistência geral
    await page.click('#back-to-hub-btn');
    await expect(page.locator('#tracks-hub-view')).toBeVisible();
    await expect(page.locator('#hub-overall-summary')).toContainText('1 de 16 aulas concluídas no total · 6%');

    await page.reload();
    await expect(page.locator('#hub-overall-summary')).toContainText('1 de 16 aulas concluídas no total · 6%');
    await expect(page.locator('[data-track-card="logic"]')).toContainText('Continuar');

    // Verifica ausência de overflow horizontal no Hub e dentro de uma trilha
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
    expect(pageErrors).toEqual([]);
  });

  test('abre aula de HTML & CSS no Modo Web com iframe sandboxado, preview ao vivo e download .html', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);

    await page.goto('/#aulas');
    await page.click('[data-open-track="html_css"]');
    await expect(page.locator('#lesson-hero')).toContainText('O Esqueleto da Página');

    // Navega até a Aula 8 (Projeto Final Vitrine) e abre no Modo Web
    await page.click('[data-select-lesson="web-8"]');
    await expect(page.locator('#lesson-hero')).toContainText('Bonito no Celular Também');
    await page.click('[data-try-web-card="w8-projeto-vitrine"]');

    await expect(page.locator('#view-playground')).toBeVisible();
    await expect(page.locator('#pg-web-workspace')).toBeVisible();

    const iframe = page.locator('#pg-web-preview');
    await expect(iframe).toBeVisible();
    // Segurança: atributo sandbox obrigatoriamente vazio (sem allow-scripts nem allow-same-origin)
    expect(await iframe.getAttribute('sandbox')).toBe('');

    const initialSrcdoc = await iframe.getAttribute('srcdoc');
    expect(initialSrcdoc).toContain('Vitrine da Comunidade');

    // Edita HTML e CSS e confirma atualização em tempo real no srcdoc
    await page.fill('#pg-web-html', '<h1>Minha Página Customizada</h1><p>Feita no Modo Web!</p>');
    await expect.poll(async () => (await iframe.getAttribute('srcdoc')) || '').toContain('Minha Página Customizada');

    await page.click('#pg-web-tab-css');
    await page.fill('#pg-web-css', 'h1 { color: #193DD0; }');
    await expect.poll(async () => (await iframe.getAttribute('srcdoc')) || '').toContain('color: #193DD0;');

    // Baixa arquivo .html
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#pg-web-download'),
    ]);
    expect(download.suggestedFilename()).toBe('minha_pagina.html');

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
    expect(pageErrors).toEqual([]);
  });
});
