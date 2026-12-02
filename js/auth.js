/* =========================================================
   Tecnologia para Todos — Autenticação Opcional (Supabase)
   ---------------------------------------------------------
   • Login 100% opcional (Google OAuth + Magic Link por e-mail).
   • Carrega @supabase/supabase-js com versão fixa e SRI (SHA-384).
   • Degrada graciosamente offline: se o SDK não carregar, a
     plataforma continua funcionando normalmente sem erros.
   • Zero innerHTML (Anti-XSS).
   ========================================================= */
(function (root) {
  'use strict';

  const TPT = (root.TPT = root.TPT || {});

  const SUPABASE_SDK_URL =
    'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js';
  const SUPABASE_SDK_SRI =
    'sha384-rwykjmWNwVxboyFmvK9OXN0wj9hnMHA2aAHtits54DuACyCq0M2PrSNxhRb+hvXT';
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const FALLBACK_REDIRECT_URL = 'https://tecnologia-para-todos.lucascomercialk.workers.dev/';

  const listeners = new Set();
  let initialized = false;
  let sdkPromise = null;
  let clientInstance = null;
  let authSubscription = null;
  let currentUser = null;
  let lastTriggerEl = null;
  let busy = false;

  function t(key, vars) {
    return TPT.i18n && typeof TPT.i18n.t === 'function' ? TPT.i18n.t(key, vars) : key;
  }

  function notify(msg) {
    if (typeof TPT.showToast === 'function') TPT.showToast(msg);
  }

  function getConfig() {
    const cfg = root.TPT_SUPABASE_CONFIG;
    if (!cfg || typeof cfg.url !== 'string' || typeof cfg.publishableKey !== 'string') {
      return null;
    }
    const url = cfg.url.trim();
    const publishableKey = cfg.publishableKey.trim();
    if (!url || !publishableKey) return null;
    return { url, publishableKey };
  }

  function getRedirectUrl() {
    try {
      if (root.location && (root.location.protocol === 'https:' || root.location.protocol === 'http:')) {
        return `${root.location.origin}${root.location.pathname || '/'}`;
      }
    } catch (_) {}
    return FALLBACK_REDIRECT_URL;
  }

  function loadSdk() {
    if (root.supabase && typeof root.supabase.createClient === 'function') {
      return Promise.resolve(root.supabase);
    }
    if (sdkPromise) return sdkPromise;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return Promise.reject(new Error('Supabase SDK unavailable without DOM'));
    }

    sdkPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-tpt-supabase-sdk="1"]');
      if (existing) {
        existing.addEventListener('load', () => {
          if (root.supabase && typeof root.supabase.createClient === 'function') {
            resolve(root.supabase);
          } else {
            sdkPromise = null;
            reject(new Error('Supabase SDK failed to initialize'));
          }
        });
        existing.addEventListener('error', () => {
          sdkPromise = null;
          reject(new Error('Supabase SDK failed to load'));
        });
        return;
      }

      const script = document.createElement('script');
      script.src = SUPABASE_SDK_URL;
      script.integrity = SUPABASE_SDK_SRI;
      script.crossOrigin = 'anonymous';
      script.async = true;
      script.setAttribute('data-tpt-supabase-sdk', '1');
      script.onload = () => {
        if (root.supabase && typeof root.supabase.createClient === 'function') {
          resolve(root.supabase);
        } else {
          sdkPromise = null;
          reject(new Error('Supabase SDK global missing'));
        }
      };
      script.onerror = () => {
        sdkPromise = null;
        reject(new Error('Supabase SDK network error'));
      };
      (document.head || document.documentElement).appendChild(script);
    });

    return sdkPromise;
  }

  async function ensureClient() {
    if (clientInstance) return clientInstance;
    const cfg = getConfig();
    if (!cfg) {
      throw new Error('Supabase configuration missing');
    }
    const sdk = await loadSdk();
    clientInstance = sdk.createClient(cfg.url, cfg.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    return clientInstance;
  }

  function getUser() {
    return currentUser;
  }

  function isLoggedIn() {
    return Boolean(currentUser);
  }

  function getDisplayName(user) {
    const target = user || currentUser;
    if (!target) return '';
    const meta = target.user_metadata && typeof target.user_metadata === 'object' ? target.user_metadata : {};
    const candidate = meta.full_name || meta.name || meta.preferred_username || '';
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
    if (typeof target.email === 'string' && target.email.includes('@')) {
      return target.email.split('@')[0].trim();
    }
    return '';
  }

  function getInitial(user) {
    const name = getDisplayName(user);
    if (!name) return 'U';
    return name.charAt(0).toUpperCase();
  }

  function emitChange(eventName) {
    const snapshot = currentUser;
    listeners.forEach((cb) => {
      try {
        cb(snapshot, eventName);
      } catch (_) {}
    });
  }

  function setCurrentUser(user, eventName) {
    const prevId = currentUser ? currentUser.id : null;
    const nextId = user ? user.id : null;
    currentUser = user || null;
    updateHeaderUi();
    if (prevId !== nextId || eventName === 'SIGNED_IN' || eventName === 'SIGNED_OUT') {
      emitChange(eventName || (currentUser ? 'SIGNED_IN' : 'SIGNED_OUT'));
    }
  }

  function updateHeaderUi() {
    if (typeof document === 'undefined') return;
    const openBtn = document.getElementById('auth-open-btn');
    const userMenu = document.getElementById('auth-user-menu');
    const avatarEl = document.getElementById('auth-user-avatar');
    const nameEl = document.getElementById('auth-user-name');

    if (currentUser) {
      const displayName = getDisplayName(currentUser) || 'Aluno';
      if (openBtn) {
        openBtn.hidden = true;
        openBtn.classList.add('hidden');
      }
      if (userMenu) {
        userMenu.hidden = false;
        userMenu.classList.remove('hidden');
      }
      if (avatarEl) avatarEl.textContent = getInitial(currentUser);
      if (nameEl) nameEl.textContent = displayName;
    } else {
      if (openBtn) {
        openBtn.hidden = false;
        openBtn.classList.remove('hidden');
      }
      if (userMenu) {
        userMenu.hidden = true;
        userMenu.classList.add('hidden');
      }
      if (avatarEl) avatarEl.textContent = '';
      if (nameEl) nameEl.textContent = '';
    }
  }

  function showModalError(msg) {
    if (typeof document === 'undefined') return;
    const box = document.getElementById('auth-form-error');
    if (!box) return;
    if (!msg) {
      box.textContent = '';
      box.classList.add('hidden');
      return;
    }
    box.textContent = msg;
    box.classList.remove('hidden');
  }

  function showModalStatus(msg) {
    if (typeof document === 'undefined') return;
    const box = document.getElementById('auth-form-status');
    if (!box) return;
    if (!msg) {
      box.textContent = '';
      box.classList.add('hidden');
      return;
    }
    box.textContent = msg;
    box.classList.remove('hidden');
  }

  function setBusyState(isBusy) {
    busy = Boolean(isBusy);
    if (typeof document === 'undefined') return;
    const googleBtn = document.getElementById('auth-google-btn');
    const emailBtn = document.getElementById('auth-email-submit');
    if (googleBtn) googleBtn.disabled = busy;
    if (emailBtn) emailBtn.disabled = busy;
  }

  function getModalFocusableElements(modal) {
    if (!modal || typeof modal.querySelectorAll !== 'function') return [];
    const selector =
      'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';
    return Array.from(modal.querySelectorAll(selector)).filter(
      (el) => !el.hidden && !el.classList.contains('hidden')
    );
  }

  function openModal() {
    if (typeof document === 'undefined') return false;
    const modal = document.getElementById('auth-modal');
    if (!modal) return false;
    lastTriggerEl = document.activeElement;
    showModalError('');
    showModalStatus('');
    modal.hidden = false;
    const googleBtn = document.getElementById('auth-google-btn');
    const emailInput = document.getElementById('auth-email-input');
    const target = googleBtn || emailInput;
    if (target && typeof target.focus === 'function') {
      setTimeout(() => target.focus(), 10);
    }
    return true;
  }

  function closeModal() {
    if (typeof document === 'undefined') return;
    const modal = document.getElementById('auth-modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    showModalError('');
    showModalStatus('');
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
    lastTriggerEl = null;
  }

  function isRateLimitError(err) {
    if (!err) return false;
    if (err.status === 429) return true;
    const msg = String(err.message || '').toLowerCase();
    return msg.includes('rate limit') || msg.includes('too many requests');
  }

  async function signInWithGoogle() {
    if (busy) return { ok: false, reason: 'busy' };
    showModalError('');
    showModalStatus(t('auth.status.redirecting'));
    setBusyState(true);
    try {
      const client = await ensureClient();
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: getRedirectUrl() },
      });
      if (error) {
        showModalStatus('');
        showModalError(t('auth.errors.googleFailed'));
        return { ok: false, error };
      }
      return { ok: true };
    } catch (err) {
      showModalStatus('');
      showModalError(t('auth.errors.unavailable'));
      return { ok: false, error: err };
    } finally {
      setBusyState(false);
    }
  }

  async function signInWithEmail(rawEmail) {
    if (busy) return { ok: false, reason: 'busy' };
    const email = String(rawEmail || '').trim().toLowerCase();
    showModalError('');
    showModalStatus('');

    if (!EMAIL_RE.test(email)) {
      showModalError(t('auth.errors.invalidEmail'));
      return { ok: false, reason: 'validation' };
    }

    setBusyState(true);
    showModalStatus(t('auth.status.sending'));
    try {
      const client = await ensureClient();
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: getRedirectUrl() },
      });
      if (error) {
        showModalStatus('');
        showModalError(
          isRateLimitError(error) ? t('auth.errors.rateLimit') : t('auth.errors.emailFailed')
        );
        return { ok: false, error };
      }
      showModalStatus(t('auth.status.emailSent', { email }));
      return { ok: true, email };
    } catch (err) {
      showModalStatus('');
      showModalError(t('auth.errors.unavailable'));
      return { ok: false, error: err };
    } finally {
      setBusyState(false);
    }
  }

  async function signOut() {
    try {
      const client = await ensureClient();
      await client.auth.signOut();
    } catch (_) {}
    setCurrentUser(null, 'SIGNED_OUT');
    notify(t('auth.toasts.signedOut'));
    return { ok: true };
  }

  function bindDomEvents() {
    if (typeof document === 'undefined') return;
    const openBtn = document.getElementById('auth-open-btn');
    const logoutBtn = document.getElementById('auth-logout-btn');
    const modal = document.getElementById('auth-modal');
    const googleBtn = document.getElementById('auth-google-btn');
    const emailForm = document.getElementById('auth-email-form');
    const emailInput = document.getElementById('auth-email-input');

    if (openBtn) {
      openBtn.addEventListener('click', () => openModal());
    }
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        signOut();
      });
    }
    if (googleBtn) {
      googleBtn.addEventListener('click', () => {
        signInWithGoogle();
      });
    }
    if (emailInput) {
      emailInput.addEventListener('input', () => {
        showModalError('');
      });
    }
    if (emailForm) {
      emailForm.addEventListener('submit', (e) => {
        e.preventDefault();
        signInWithEmail(emailInput ? emailInput.value : '');
      });
    }
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target && typeof e.target.closest === 'function' && e.target.closest('[data-close-auth-modal]')) {
          closeModal();
        }
      });
    }
    document.addEventListener('keydown', (e) => {
      if (!modal || modal.hidden) return;
      if (e.key === 'Escape') {
        closeModal();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = getModalFocusableElements(modal);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  async function restoreSession() {
    if (!getConfig()) return null;
    try {
      const client = await ensureClient();
      if (!authSubscription && client.auth && typeof client.auth.onAuthStateChange === 'function') {
        const { data } = client.auth.onAuthStateChange((event, session) => {
          const nextUser = session && session.user ? session.user : null;
          const wasLoggedIn = Boolean(currentUser);
          setCurrentUser(nextUser, event);
          if (event === 'SIGNED_IN' && !wasLoggedIn && nextUser) {
            closeModal();
            notify(t('auth.toasts.signedIn', { name: getDisplayName(nextUser) || 'Aluno' }));
          }
        });
        authSubscription = data && data.subscription ? data.subscription : null;
      }
      const { data } = await client.auth.getSession();
      const user = data && data.session && data.session.user ? data.session.user : null;
      if (user) {
        setCurrentUser(user, 'INITIAL_SESSION');
      } else {
        updateHeaderUi();
      }
      return user;
    } catch (_) {
      updateHeaderUi();
      return null;
    }
  }

  function init() {
    if (initialized) return Promise.resolve(currentUser);
    initialized = true;
    bindDomEvents();
    updateHeaderUi();
    return restoreSession();
  }

  function onChange(cb) {
    if (typeof cb === 'function') listeners.add(cb);
    return () => listeners.delete(cb);
  }

  TPT.auth = {
    SUPABASE_SDK_URL,
    SUPABASE_SDK_SRI,
    init,
    openModal,
    closeModal,
    signInWithGoogle,
    signInWithEmail,
    signOut,
    getUser,
    getDisplayName,
    isLoggedIn,
    getClient: ensureClient,
    onChange,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TPT.auth;
  }
})(typeof window !== 'undefined' ? window : globalThis);
