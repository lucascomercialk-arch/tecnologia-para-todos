'use strict';

const { test, expect } = require('@playwright/test');
const { setupOfflineSafeRoutes, mockTasksApi, mockMetricsApi } = require('./helpers');

test.describe('Progresso local, certificado no Canvas e telemetria', () => {
  test('persiste progresso offline, bloqueia certificado até 100%, valida nome e gera PNG em PT/ES/EN', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);
    await mockMetricsApi(page, { mode: 'offline' }); // 100% offline: API falha silenciosamente

    await page.goto('/#aulas');
    await expect(page.locator('#view-aulas')).toBeVisible();
    await page.click('[data-open-track="python"]');
    await expect(page.locator('#track-progress-summary')).toContainText('0 de 3 aulas concluídas · 0%');

    const certBtn = page.locator('#open-certificate-btn');
    await expect(certBtn).toBeDisabled();

    // Verifica ausência de overflow horizontal na Trilha de Aulas
    const overflowLessons = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflowLessons.scrollWidth).toBeLessThanOrEqual(overflowLessons.clientWidth);

    // Marca Aula 1 e Aula 2 como concluídas
    await page.click('#lesson-complete-btn');
    await expect(page.locator('#lesson-complete-btn')).toContainText('Concluída');
    await expect(page.locator('#track-progress-summary')).toContainText('1 de 3 aulas concluídas · 33%');
    await expect(certBtn).toBeDisabled();

    await page.click('[data-select-lesson="aula-2"]');
    await page.click('#lesson-complete-btn');
    await expect(page.locator('#track-progress-summary')).toContainText('2 de 3 aulas concluídas · 67%');
    await expect(certBtn).toBeDisabled();

    // Recarrega a página -> progresso persiste em localStorage (tpt_progress)
    await page.reload();
    await page.click('[data-open-track="python"]');
    await expect(page.locator('#track-progress-summary')).toContainText('2 de 3 aulas concluídas · 67%');
    await expect(certBtn).toBeDisabled();

    const storedProgress = await page.evaluate(() => JSON.parse(localStorage.getItem('tpt_progress') || '{}'));
    expect(storedProgress.anon_id).toMatch(/^usr_[a-f0-9]{8,16}$/);
    expect(storedProgress.completed.python).toEqual(['aula-1', 'aula-2']);

    // Conclui Aula 3 -> desbloqueia certificado em 100%
    await page.click('[data-select-lesson="aula-3"]');
    await page.click('#lesson-complete-btn');
    await expect(page.locator('#track-progress-summary')).toContainText('3 de 3 aulas concluídas · 100%');
    await expect(certBtn).toBeEnabled();

    // Abre modal do certificado e valida ausência de overflow
    await certBtn.click();
    await expect(page.locator('#certificate-modal')).toBeVisible();
    const overflowModal = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflowModal.scrollWidth).toBeLessThanOrEqual(overflowModal.clientWidth);

    // Bloqueia nomes inválidos antes de gerar PNG
    await page.fill('#cert-student-name', 'Ab');
    await page.click('#cert-download-btn');
    await expect(page.locator('#cert-form-error')).toBeVisible();
    await expect(page.locator('#cert-form-error')).toContainText('3 e 80 caracteres');

    await page.fill('#cert-student-name', 'Ana 🚀 <script>');
    await page.click('#cert-download-btn');
    await expect(page.locator('#cert-form-error')).toBeVisible();
    await expect(page.locator('#cert-form-error')).toContainText('Use apenas letras');

    // Permite abrir os Termos de Uso a partir do modal do certificado sem fechá-lo
    await page.click('#cert-open-terms-btn');
    await expect(page.locator('#legal-modal')).toBeVisible();
    await expect(page.locator('#legal-tab-terms')).toHaveAttribute('aria-selected', 'true');
    await page.click('#legal-modal-close');
    await expect(page.locator('#legal-modal')).toBeHidden();
    await expect(page.locator('#certificate-modal')).toBeVisible();

    // Bloqueia emissão quando o nome é válido mas os Termos de Uso não foram aceitos
    await page.fill('#cert-student-name', 'Ana Clara da Silva');
    await expect(page.locator('#cert-accept-terms')).not.toBeChecked();
    await page.click('#cert-download-btn');
    await expect(page.locator('#cert-form-error')).toBeVisible();
    await expect(page.locator('#cert-form-error')).toContainText('Termos de Uso');
    await expect(page.locator('#certificate-modal')).toBeVisible();
    const acceptancesBefore = await page.evaluate(() => localStorage.getItem('tpt_cert_terms_acceptance'));
    expect(acceptancesBefore).toBeNull();

    // Emite certificado válido em PT, ES e EN (incluindo nome extenso de 78 chars)
    const scenarios = [
      { lang: 'pt', name: 'Ana Clara da Silva' },
      { lang: 'es', name: 'María José Peña López' },
      { lang: 'en', name: 'Alexandrina Constantina Montgomery-Fitzwilliam of Jaraguá do Sul Catarina' },
    ];

    for (const sc of scenarios) {
      if (await page.locator('#certificate-modal').isHidden()) {
        await certBtn.click();
        await expect(page.locator('#certificate-modal')).toBeVisible();
      }
      await page.fill('#cert-student-name', sc.name);
      await page.locator(`#cert-form label.cert-lang-option:has(input[value="${sc.lang}"])`).click();
      await expect(page.locator(`#cert-form input[name="cert-lang"][value="${sc.lang}"]`)).toBeChecked();
      await page.check('#cert-accept-terms');
      await expect(page.locator('#cert-accept-terms')).toBeChecked();

      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.click('#cert-download-btn'),
      ]);
      expect(download.suggestedFilename()).toBe('certificado-python-tecnologia-para-todos.png');
      const pngDataUrl = await page.evaluate(() => document.getElementById('cert-canvas').toDataURL('image/png'));
      expect(pngDataUrl).toMatch(/^data:image\/png;base64,[A-Za-z0-9+/=]{100,}$/);
      await expect(page.locator('#certificate-modal')).toBeHidden();
    }

    const storedAcceptances = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('tpt_cert_terms_acceptance') || '[]')
    );
    expect(storedAcceptances).toHaveLength(3);
    expect(storedAcceptances.map((r) => r.studentName)).toEqual([
      'Ana Clara da Silva',
      'María José Peña López',
      'Alexandrina Constantina Montgomery-Fitzwilliam of Jaraguá do Sul Catarina',
    ]);
    for (const rec of storedAcceptances) {
      expect(rec.track).toBe('python');
      expect(rec.termsVersion).toBe('1.0');
      expect(rec.accepted).toBe(true);
      expect(rec.issuanceId).toMatch(/^cert_/);
      expect(Number.isNaN(Date.parse(rec.acceptedAt))).toBe(false);
    }

    expect(pageErrors).toEqual([]);
  });

  test('envia telemetria anônima para /api/metrics com debounce e sem vazar código ou nome', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);
    const metricsMock = await mockMetricsApi(page, { mode: 'online' });

    await page.goto('/');
    await expect.poll(async () => (await metricsMock.getEvents()).some((e) => e.event_type === 'tab_view' && e.meta.tab === 'inicio')).toBe(true);

    // Troca para aba Aulas, entra na trilha Python e conclui Aula 1 (cliques repetidos na mesma aula sofrem debounce no cliente)
    await page.click('#tab-aulas');
    await expect.poll(async () => (await metricsMock.getEvents()).some((e) => e.event_type === 'tab_view' && e.meta.tab === 'aulas')).toBe(true);
    await page.click('[data-open-track="python"]');

    await expect(page.locator('#lesson-complete-btn')).toBeVisible();
    await page.evaluate(() => {
      document.getElementById('lesson-complete-btn').click(); // marca concluída -> envia
      document.getElementById('lesson-complete-btn').click(); // desmarca
      document.getElementById('lesson-complete-btn').click(); // marca novamente em <1s -> bloqueado pelo debounce
    });

    await expect.poll(async () => (await metricsMock.getEvents()).filter((e) => e.event_type === 'lesson_completed').length).toBe(1);

    // Conclui Aula 2 e Aula 3 para emitir certificado e verifica playground_run (sucesso e erro)
    await page.click('[data-select-lesson="aula-2"]');
    await page.click('#lesson-complete-btn');
    await page.click('[data-select-lesson="aula-3"]');
    await page.click('#lesson-complete-btn');
    await expect.poll(async () => (await metricsMock.getEvents()).filter((e) => e.event_type === 'lesson_completed').length).toBe(3);

    // Emite certificado (nome nunca deve ir para meta)
    await page.click('#open-certificate-btn');
    await page.fill('#cert-student-name', 'Lucas Rafael Kammer');
    await page.check('#cert-accept-terms');
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#cert-download-btn'),
    ]);
    expect(dl.suggestedFilename()).toBe('certificado-python-tecnologia-para-todos.png');
    await expect.poll(async () => (await metricsMock.getEvents()).some((e) => e.event_type === 'certificate_issued')).toBe(true);

    // Playground: execução com sucesso e com erro
    await page.click('#tab-playground');
    const editor = page.locator('.fallback-editor');
    await expect(editor).toBeVisible();
    await editor.fill('print("Segredo privado")');
    await page.click('#pg-run');
    await expect.poll(async () => (await metricsMock.getEvents()).some((e) => e.event_type === 'playground_run' && e.meta.success === true)).toBe(true);

    await page.waitForTimeout(1600); // aguarda janela de debounce do playground_run (1500ms)
    await editor.fill('import modulo_inexistente');
    await page.click('#pg-run');
    await expect.poll(async () =>
      (await metricsMock.getEvents()).some((e) => e.event_type === 'playground_run' && e.meta.success === false && e.meta.error_type === 'ModuleNotFoundError')
    ).toBe(true);

    // Garante que nenhum evento contém dados pessoais ou código-fonte
    const capturedEvents = await metricsMock.getEvents();
    const serializedAll = JSON.stringify(capturedEvents);
    expect(serializedAll).not.toContain('Lucas Rafael Kammer');
    expect(serializedAll).not.toContain('Segredo privado');
    expect(serializedAll).not.toContain('modulo_inexistente');
    for (const ev of capturedEvents) {
      expect(ev.anon_id).toMatch(/^usr_[a-f0-9]{8,16}$/);
    }
    expect(pageErrors).toEqual([]);
  });
});
