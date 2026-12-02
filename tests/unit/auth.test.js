import { describe, expect, it, vi } from 'vitest';
import { createBrowserContext } from './vm-env.js';

function createMockSupabase(initialSession = null) {
  let authCallback = null;
  const calls = {
    createClient: [],
    signInWithOAuth: [],
    signInWithOtp: [],
    signOut: 0,
  };

  const client = {
    auth: {
      async getSession() {
        return { data: { session: initialSession }, error: null };
      },
      onAuthStateChange(cb) {
        authCallback = cb;
        return {
          data: {
            subscription: {
              unsubscribe() {},
            },
          },
        };
      },
      async signInWithOAuth(opts) {
        calls.signInWithOAuth.push(opts);
        return { data: {}, error: null };
      },
      async signInWithOtp(opts) {
        calls.signInWithOtp.push(opts);
        return { data: {}, error: null };
      },
      async signOut() {
        calls.signOut += 1;
        return { error: null };
      },
    },
  };

  const supabaseGlobal = {
    createClient(url, key, options) {
      calls.createClient.push({ url, key, options });
      return client;
    },
  };

  return {
    supabaseGlobal,
    client,
    calls,
    triggerAuth(event, session) {
      if (authCallback) authCallback(event, session);
    },
  };
}

function makeFakeElement(id) {
  const listeners = new Map();
  const classes = new Set();
  return {
    id,
    hidden: id === 'auth-modal' || id === 'auth-user-menu' || id === 'auth-form-error' || id === 'auth-form-status',
    disabled: false,
    value: '',
    textContent: '',
    classList: {
      add(...items) {
        items.forEach((c) => classes.add(c));
      },
      remove(...items) {
        items.forEach((c) => classes.delete(c));
      },
      contains(c) {
        return classes.has(c);
      },
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, evt = {}) {
      (listeners.get(type) || []).forEach((fn) => fn(evt));
    },
    querySelectorAll() {
      return [];
    },
    focus: vi.fn(),
  };
}

function loadAuthContext({ withSupabase = true, initialSession = null } = {}) {
  const elements = new Map(
    [
      'auth-open-btn',
      'auth-user-menu',
      'auth-user-avatar',
      'auth-user-name',
      'auth-logout-btn',
      'auth-modal',
      'auth-google-btn',
      'auth-email-form',
      'auth-email-input',
      'auth-email-submit',
      'auth-form-status',
      'auth-form-error',
    ].map((id) => [id, makeFakeElement(id)])
  );

  const mock = withSupabase ? createMockSupabase(initialSession) : null;
  const docListeners = new Map();

  const { windowObj } = createBrowserContext(['data/i18n/ui.js', 'js/i18n.js', 'js/supabase-config.js', 'js/auth.js'], {
    location: { protocol: 'https:', origin: 'https://tecnologia-para-todos.lucascomercialk.workers.dev', pathname: '/' },
  });

  windowObj.document.getElementById = (id) => elements.get(id) || null;
  windowObj.document.addEventListener = (type, fn) => {
    if (!docListeners.has(type)) docListeners.set(type, []);
    docListeners.get(type).push(fn);
  };
  windowObj.document.activeElement = null;

  if (withSupabase) {
    windowObj.supabase = mock.supabaseGlobal;
  }

  windowObj.TPT.i18n.init();
  const toasts = [];
  windowObj.TPT.showToast = (msg) => toasts.push(msg);

  return { windowObj, elements, mock, toasts };
}

describe('js/auth.js — autenticação opcional com Supabase', () => {
  it('inicializa com usuário deslogado e degrada graciosamente quando offline/sem SDK', async () => {
    const { windowObj, elements } = loadAuthContext({ withSupabase: false });
    const auth = windowObj.TPT.auth;

    const user = await auth.init();
    expect(user).toBeNull();
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.getDisplayName()).toBe('');
    expect(elements.get('auth-open-btn').hidden).toBe(false);
    expect(elements.get('auth-user-menu').hidden).toBe(true);

    // Tentativa explícita de login sem DOM/SDK mostra erro amigável sem lançar exceção
    const res = await auth.signInWithGoogle();
    expect(res.ok).toBe(false);
    expect(elements.get('auth-form-error').textContent).toContain('offline');
  });

  it('restaura sessão, exibe nome/inicial e notifica listeners onChange', async () => {
    const session = {
      user: {
        id: 'usr-uuid-1',
        email: 'maria@exemplo.com',
        user_metadata: { full_name: 'Maria Oliveira' },
      },
    };
    const { windowObj, elements, mock } = loadAuthContext({ initialSession: session });
    const auth = windowObj.TPT.auth;

    const events = [];
    auth.onChange((u, ev) => events.push({ id: u ? u.id : null, ev }));

    await auth.init();

    expect(mock.calls.createClient).toHaveLength(1);
    expect(mock.calls.createClient[0].url).toBe('https://pucorzqakjuupnesihxb.supabase.co');
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.getDisplayName()).toBe('Maria Oliveira');
    expect(elements.get('auth-open-btn').hidden).toBe(true);
    expect(elements.get('auth-user-menu').hidden).toBe(false);
    expect(elements.get('auth-user-avatar').textContent).toBe('M');
    expect(elements.get('auth-user-name').textContent).toBe('Maria Oliveira');
    expect(events).toEqual([{ id: 'usr-uuid-1', ev: 'INITIAL_SESSION' }]);
  });

  it('valida e-mail, envia Magic Link, inicia Google OAuth e faz signOut', async () => {
    const { windowObj, elements, mock, toasts } = loadAuthContext();
    const auth = windowObj.TPT.auth;
    await auth.init();

    const invalid = await auth.signInWithEmail('email-invalido');
    expect(invalid).toEqual({ ok: false, reason: 'validation' });
    expect(mock.calls.signInWithOtp).toHaveLength(0);
    expect(elements.get('auth-form-error').textContent.length).toBeGreaterThan(5);

    const valid = await auth.signInWithEmail('  Aluno@Exemplo.com  ');
    expect(valid).toEqual({ ok: true, email: 'aluno@exemplo.com' });
    expect(mock.calls.signInWithOtp).toHaveLength(1);
    expect(mock.calls.signInWithOtp[0].email).toBe('aluno@exemplo.com');
    expect(elements.get('auth-form-status').textContent).toContain('aluno@exemplo.com');

    const googleRes = await auth.signInWithGoogle();
    expect(googleRes.ok).toBe(true);
    expect(mock.calls.signInWithOAuth).toHaveLength(1);
    expect(mock.calls.signInWithOAuth[0].provider).toBe('google');

    mock.triggerAuth('SIGNED_IN', {
      user: { id: 'u2', email: 'joao@exemplo.com', user_metadata: {} },
    });
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.getDisplayName()).toBe('joao');

    await auth.signOut();
    expect(mock.calls.signOut).toBe(1);
    expect(auth.isLoggedIn()).toBe(false);
    expect(elements.get('auth-user-menu').hidden).toBe(true);
    expect(toasts.some((msg) => msg.includes('saiu da conta'))).toBe(true);
  });
});
