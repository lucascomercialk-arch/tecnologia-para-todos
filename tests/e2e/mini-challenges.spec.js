'use strict';

const { test, expect } = require('@playwright/test');
const { setupOfflineSafeRoutes, mockTasksApi, mockMetricsApi } = require('./helpers');

test.describe('Mini-desafios com dicas graduais e retomada de progresso', () => {
  test('revela dicas gradualmente sem entregar resposta, permite tentar novamente e persiste conclusão', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);
    await mockMetricsApi(page, { mode: 'offline' });

    await page.goto('/#aulas');
    await expect(page.locator('#view-aulas')).toBeVisible();
    await page.click('[data-open-track="python"]');

    // Aviso claro de progresso local e contador inicial de mini-desafios
    await expect(page.locator('#track-storage-note')).toBeVisible();
    await expect(page.locator('#track-storage-note')).toContainText('dispositivo/navegador');
    await expect(page.locator('#track-challenges-summary')).toContainText('0 de 3 mini-desafios concluídos');

    const mcPanel = page.locator('[data-mini-challenge="a1-desafio-1"]');
    await expect(mcPanel).toBeVisible();

    // Inicialmente nenhuma dica é exibida nem a resposta completa
    const hintsHost = mcPanel.locator('.mini-challenge-hints');
    await expect(hintsHost).toBeHidden();

    // Solicita as 3 dicas gradualmente (1 -> 2 -> 3)
    const hintBtn = mcPanel.locator('[data-mc-hint="a1-desafio-1"]');
    await expect(hintBtn).toContainText('(1/3)');
    await hintBtn.click();
    await expect(hintsHost).toBeVisible();
    await expect(mcPanel.locator('.mini-challenge-hint-item')).toHaveCount(1);
    await expect(mcPanel.locator('.mini-challenge-hint-item').nth(0)).toContainText('Dica 1:');

    await expect(hintBtn).toContainText('(2/3)');
    await hintBtn.click();
    await expect(mcPanel.locator('.mini-challenge-hint-item')).toHaveCount(2);

    await expect(hintBtn).toContainText('(3/3)');
    await hintBtn.click();
    await expect(mcPanel.locator('.mini-challenge-hint-item')).toHaveCount(3);
    await expect(hintBtn).toBeDisabled();

    // Feedback ainda não mostrou a resposta correta antes da tentativa
    await expect(mcPanel.locator('.mini-challenge-feedback.is-correct')).toHaveCount(0);

    // Seleciona alternativa errada, verifica feedback e usa "Tentar novamente"
    await mcPanel.locator('label.mini-challenge-option:has(input[value="a"])').click();
    await mcPanel.locator('[data-mc-check="a1-desafio-1"]').click();
    await expect(mcPanel.locator('.mini-challenge-feedback.is-wrong')).toBeVisible();

    await mcPanel.locator('[data-mc-retry="a1-desafio-1"]').click();
    await expect(mcPanel.locator('.mini-challenge-feedback')).toHaveCount(0);
    await expect(mcPanel.locator('input[name="mc-a1-desafio-1"]:checked')).toHaveCount(0);

    // Seleciona alternativa correta e verifica persistência após reload
    await mcPanel.locator('label.mini-challenge-option:has(input[value="b"])').click();
    await mcPanel.locator('[data-mc-check="a1-desafio-1"]').click();
    await expect(mcPanel.locator('.mini-challenge-feedback.is-correct')).toBeVisible();
    await expect(mcPanel.locator('.mini-challenge-feedback.is-correct')).toContainText('int()');
    await expect(page.locator('#track-challenges-summary')).toContainText('1 de 3 mini-desafios concluídos');

    await page.reload();
    await page.click('[data-open-track="python"]');
    await expect(page.locator('#track-challenges-summary')).toContainText('1 de 3 mini-desafios concluídos');
    await expect(page.locator('[data-mini-challenge="a1-desafio-1"]')).toContainText('Desafio concluído');

    // Concluir Aula 1 estando na Aula 1, mudar para Aula 1->3 ou retomar próxima pendente via botão Continuar
    await page.click('#lesson-complete-btn');
    await expect(page.locator('#continue-next-lesson-btn')).toContainText('Aula 2');
    await page.click('#continue-next-lesson-btn');
    await expect(page.locator('#lesson-hero')).toContainText('Listas e Repetições');

    // Verifica que o desafio da Aula 2 exibe o bloco de código e funciona também
    const mcPanel2 = page.locator('[data-mini-challenge="a2-desafio-2"]');
    await expect(mcPanel2).toBeVisible();
    await expect(mcPanel2.locator('pre')).toContainText('cidades.append("Manaus")');

    // Tradução em Inglês dos mini-desafios
    await page.click('[data-set-lang="en"]');
    await expect(page.locator('#track-challenges-summary')).toContainText('1 of 3 mini-challenges completed');
    await expect(mcPanel2).toContainText('What will it display');

    expect(pageErrors).toEqual([]);
  });
});
