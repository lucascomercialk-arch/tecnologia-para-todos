'use strict';

const { test, expect } = require('@playwright/test');
const { setupOfflineSafeRoutes, mockTasksApi } = require('./helpers');

test.describe('Navegação das aulas e glossário', () => {
  test('navega pelas Aulas 1, 2 e 3, marca progresso no Playground e traduz conteúdo', async ({ page }) => {
    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);

    await page.goto('/');
    await page.locator('#view-inicio [data-go-tab="aulas"]').first().click();

    await expect(page.locator('#view-aulas')).toBeVisible();
    await expect(page).toHaveURL(/#aulas$/);
    await page.click('[data-open-track="python"]');
    await expect(page.locator('#lesson-hero')).toContainText('Primeiros Passos');

    // Troca para Aula 2 e depois Aula 3
    await page.click('[data-select-lesson="aula-2"]');
    await expect(page.locator('#lesson-hero')).toContainText('Listas e Repetições');

    await page.click('[data-select-lesson="aula-3"]');
    await expect(page.locator('#lesson-hero')).toContainText('Bibliotecas Básicas');
    await expect(page.locator('#lesson-cards')).toContainText('random.randint()');
    await expect(page.locator('#lesson-cards')).toContainText('time.sleep()');

    // Traduz Aula 3 para Inglês em tempo real
    await page.click('[data-set-lang="en"]');
    await expect(page.locator('#lesson-hero')).toContainText('Basic Libraries');
    await expect(page.locator('#lesson-cards')).toContainText('What is a library?');

    // Clica em "Try in Playground" em um card da Aula 3
    const firstTryBtn = page.locator('#lesson-cards [data-try-code]').first();
    await firstTryBtn.click();

    await expect(page.locator('#view-playground')).toBeVisible();
    await expect(page).toHaveURL(/#playground$/);
    const editorVal = await page.locator('.fallback-editor').inputValue();
    expect(editorVal).toContain('random');

    // Volta para Aulas e confirma card marcado como testado
    await page.click('#tab-aulas');
    await expect(page.locator('#lesson-cards')).toContainText('✓ Tried');
    const savedDone = await page.evaluate(() => JSON.parse(localStorage.getItem('tpt.completedCards') || '[]'));
    expect(savedDone.length).toBeGreaterThan(0);
  });

  test('filtra categorias e busca termos no glossário em múltiplos idiomas', async ({ page }) => {
    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);

    await page.goto('/');
    await page.click('#tab-glossario');
    await expect(page.locator('#view-glossario')).toBeVisible();

    // Filtra por Bibliotecas
    await page.click('[data-glossary-cat="Bibliotecas"]');
    await expect(page.locator('#glossary-grid')).toContainText('time.sleep()');
    await expect(page.locator('#glossary-grid')).toContainText('random.randint()');

    // Muda para inglês e valida categoria traduzida
    await page.click('[data-set-lang="en"]');
    await expect(page.locator('[data-glossary-cat="Bibliotecas"]')).toContainText('Libraries');
    await expect(page.locator('#glossary-grid')).toContainText('library / module');

    // Busca termo específico e também termo inexistente
    await page.click('[data-glossary-cat="all"]');
    await page.fill('#glossary-search', 'while');
    await expect(page.locator('#glossary-grid')).toContainText('while');

    await page.fill('#glossary-search', 'palavra_que_nao_existe_123');
    await expect(page.locator('#glossary-empty')).toBeVisible();
  });

  test('exibe definições do Glossário inline nas aulas com clique, teclado, mobile e i18n sem bloquear o Playground', async ({ page }) => {
    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);

    await page.goto('/#aulas');
    await expect(page.locator('#view-aulas')).toBeVisible();
    await page.click('[data-open-track="python"]');
    await expect(page.locator('#lesson-hero')).toContainText('Primeiros Passos');

    // Nunca altera blocos de código ou saídas esperadas
    expect(
      await page
        .locator('#lesson-cards .code-block .inline-glossary-term, #lesson-cards .output-box .inline-glossary-term')
        .count()
    ).toBe(0);

    const varTerm = page
      .locator('#lesson-cards .inline-glossary-term[data-glossary-term="variável"]')
      .first();
    await expect(varTerm).toBeVisible();
    await expect(varTerm).toHaveAttribute('aria-expanded', 'false');

    // Clique/toque abre popover sem sair da aba Aulas e sem overflow horizontal
    await varTerm.click();
    await expect(page).toHaveURL(/#aulas$/);
    await expect(page.locator('#glossary-popover')).toBeVisible();
    await expect(page.locator('#glossary-popover-title')).toHaveText('variável');
    await expect(page.locator('#glossary-popover-desc')).toContainText('Uma caixa com nome que guarda um valor');
    await expect(varTerm).toHaveAttribute('aria-expanded', 'true');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);

    // Botão fechar fecha popover e redefine aria-expanded
    await page.click('#glossary-popover-close');
    await expect(page.locator('#glossary-popover')).toBeHidden();
    await expect(varTerm).toHaveAttribute('aria-expanded', 'false');

    // Ativação via teclado (Enter) e fechamento via Escape retornando o foco
    await varTerm.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#glossary-popover')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#glossary-popover')).toBeHidden();
    await expect(varTerm).toBeFocused();

    // Troca de idioma para EN atualiza termos inline e definição no popover
    await page.click('[data-set-lang="en"]');
    const enVarTerm = page
      .locator('#lesson-cards .inline-glossary-term[data-glossary-term="variável"]')
      .first();
    await expect(enVarTerm).toBeVisible();
    await expect(enVarTerm).toHaveText('variable');
    await enVarTerm.click();
    await expect(page.locator('#glossary-popover-title')).toHaveText('variable');
    await expect(page.locator('#glossary-popover-desc')).toContainText('A labeled box that stores a value');

    // Com o popover aberto, botões da aula continuam utilizáveis sem bloqueio
    const firstTryBtn = page.locator('#lesson-cards [data-try-code]').first();
    await firstTryBtn.click();
    await expect(page.locator('#view-playground')).toBeVisible();
    await expect(page.locator('#glossary-popover')).toBeHidden();
  });

  test('exibe chips por matéria com contadores, busca sem acentos, fallback cruzado e deep-linking seguro', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);

    // Deep-link válido (#glossario?track=logic) pré-seleciona Lógica com aria-pressed="true"
    await page.goto('/#glossario?track=logic');
    await expect(page.locator('#view-glossario')).toBeVisible();
    await expect(page.locator('[data-glossary-track="logic"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-glossary-track="all"]')).toContainText('Todos (');

    // Busca sem acentos ("variavel" encontra "variável" em Lógica)
    await page.fill('#glossary-search', 'variavel');
    await expect(page.locator('#glossary-grid')).toContainText('variável');

    // Seleciona matéria Geral com busca "print()" -> dispara fallback cruzado e mantém busca ao clicar em Todos
    await page.click('[data-glossary-track="general"]');
    await page.fill('#glossary-search', 'print()');
    await expect(page.locator('#glossary-cross-fallback')).toBeVisible();
    await expect(page.locator('#glossary-cross-btn')).toContainText('Ver 1 resultado(s) em Todos');

    await page.click('#glossary-cross-btn');
    await expect(page.locator('[data-glossary-track="all"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#glossary-search')).toHaveValue('print()');
    await expect(page.locator('#glossary-grid')).toContainText('print()');
    await expect(page.locator('#glossary-grid')).toContainText('🐍 Python');

    // Parâmetro malicioso na URL cai com segurança em "all" sem XSS nem pageerror
    await page.goto('/#glossario?track=%3Cscript%3Ealert(1)%3C/script%3E');
    await expect(page.locator('[data-glossary-track="all"]')).toHaveAttribute('aria-pressed', 'true');

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
    expect(pageErrors).toEqual([]);
  });
});
