'use strict';

const { test, expect } = require('@playwright/test');
const { setupOfflineSafeRoutes, mockTasksApi } = require('./helpers');

test.describe('Autenticação opcional (Supabase mockado) e acesso sem login', () => {
  test('permite estudar sem login, abre/fecha modal com Esc e valida e-mail', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);

    await page.goto('/');

    // Plataforma continua utilizável sem login
    await expect(page.locator('#auth-open-btn')).toBeVisible();
    await expect(page.locator('#auth-user-menu')).toBeHidden();
    await page.click('#tab-aulas');
    await expect(page.locator('#view-aulas')).toBeVisible();

    // Abre modal de login
    await page.click('#auth-open-btn');
    await expect(page.locator('#auth-modal')).toBeVisible();
    await expect(page.locator('#auth-google-btn')).toBeVisible();

    // Validação de e-mail inválido
    await page.fill('#auth-email-input', 'invalido');
    await page.click('#auth-email-submit');
    await expect(page.locator('#auth-form-error')).toBeVisible();

    // Fecha com Escape
    await page.keyboard.press('Escape');
    await expect(page.locator('#auth-modal')).toBeHidden();
    expect(pageErrors).toEqual([]);
  });

  test('exibe usuário logado, sincroniza progresso da nuvem e mantém local ao sair', async ({ page }) => {
    await setupOfflineSafeRoutes(page);
    await mockTasksApi(page);

    await page.addInitScript(() => {
      const mockSession = {
        user: {
          id: 'e2e-user-1',
          email: 'ana@exemplo.com',
          user_metadata: { full_name: 'Ana Souza' },
        },
      };
      let currentSession = mockSession;
      let authCb = null;

      window.supabase = {
        createClient() {
          return {
            auth: {
              async getSession() {
                return { data: { session: currentSession }, error: null };
              },
              onAuthStateChange(cb) {
                authCb = cb;
                return { data: { subscription: { unsubscribe() {} } } };
              },
              async signInWithOAuth() {
                return { data: {}, error: null };
              },
              async signInWithOtp() {
                return { data: {}, error: null };
              },
              async signOut() {
                currentSession = null;
                if (authCb) authCb('SIGNED_OUT', null);
                return { error: null };
              },
            },
            from() {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        async maybeSingle() {
                          return {
                            data: {
                              data: {
                                completed: { python: ['aula-1'] },
                                challenges: {},
                                completedCards: [],
                              },
                            },
                            error: null,
                          };
                        },
                      };
                    },
                  };
                },
                async upsert() {
                  return { error: null };
                },
              };
            },
          };
        },
      };
    });

    await page.goto('/');

    await expect(page.locator('#auth-open-btn')).toBeHidden();
    await expect(page.locator('#auth-user-menu')).toBeVisible();
    await expect(page.locator('#auth-user-avatar')).toHaveText('A');
    await expect(page.locator('#auth-user-name')).toHaveText('Ana Souza');

    // Progresso vindo da nuvem foi mesclado ao localStorage
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('tpt_progress')));
    expect(stored.completed.python).toContain('aula-1');

    // Ao sair, volta ao botão Entrar mas mantém o progresso local
    await page.click('#auth-logout-btn');
    await expect(page.locator('#auth-user-menu')).toBeHidden();
    await expect(page.locator('#auth-open-btn')).toBeVisible();

    const storedAfterLogout = await page.evaluate(() => JSON.parse(localStorage.getItem('tpt_progress')));
    expect(storedAfterLogout.completed.python).toContain('aula-1');
  });
});
