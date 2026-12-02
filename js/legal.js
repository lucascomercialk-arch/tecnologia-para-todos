/* =========================================================
   Tecnologia para Todos — Modal Legal (Termos de Uso & LGPD)
   ---------------------------------------------------------
   • Exibe Termos de Uso e Política de Privacidade (LGPD) em
     PT, ES e EN a partir de TPT.i18n.
   • Zero innerHTML (Anti-XSS): cria nós apenas via DOM e
     textContent.
   • Gerencia foco, fechamento por ESC (em fase de captura para
     não fechar modais abaixo) e atualização ao trocar idioma.
   ========================================================= */
(function (root) {
  'use strict';

  const TPT = (root.TPT = root.TPT || {});

  const GITHUB_DOCS_BASE =
    'https://github.com/lucascomercialk-arch/tecnologia-para-todos/blob/main/docs/';

  const DOC_FILES = {
    terms: 'TERMOS_DE_USO.md',
    privacy: 'PRIVACIDADE_LGPD.md',
  };

  const TERMS_SECTIONS = [
    { titleKey: 'legal.terms.s1Title', bodyKey: 'legal.terms.s1Body' },
    { titleKey: 'legal.terms.s2Title', bodyKey: 'legal.terms.s2Body' },
    { titleKey: 'legal.terms.s3Title', bodyKey: 'legal.terms.s3Body' },
    { titleKey: 'legal.terms.s4Title', bodyKey: 'legal.terms.s4Body' },
    { titleKey: 'legal.terms.s5Title', bodyKey: 'legal.terms.s5Body' },
    { titleKey: 'legal.terms.s6Title', bodyKey: 'legal.terms.s6Body' },
  ];

  const PRIVACY_SECTIONS = [
    { titleKey: 'legal.privacy.s1Title', bodyKey: 'legal.privacy.s1Body' },
    { titleKey: 'legal.privacy.s2Title', bodyKey: 'legal.privacy.s2Body' },
    { titleKey: 'legal.privacy.s3Title', bodyKey: 'legal.privacy.s3Body' },
    { titleKey: 'legal.privacy.s4Title', bodyKey: 'legal.privacy.s4Body' },
    { titleKey: 'legal.privacy.s5Title', bodyKey: 'legal.privacy.s5Body' },
    { titleKey: 'legal.privacy.s6Title', bodyKey: 'legal.privacy.s6Body' },
  ];

  let activeTab = 'terms';
  let initialized = false;
  let lastTriggerEl = null;

  function t(key, vars) {
    return TPT.i18n && typeof TPT.i18n.t === 'function' ? TPT.i18n.t(key, vars) : key;
  }

  function normalizeTab(rawTab) {
    return rawTab === 'privacy' ? 'privacy' : 'terms';
  }

  function getDocUrl(tab) {
    const file = DOC_FILES[normalizeTab(tab)] || DOC_FILES.terms;
    return `${GITHUB_DOCS_BASE}${file}`;
  }

  function getFocusableElements(modal) {
    if (!modal || typeof modal.querySelectorAll !== 'function') return [];
    const selector =
      'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(modal.querySelectorAll(selector)).filter(
      (el) => !el.hidden && !(el.classList && el.classList.contains('hidden'))
    );
  }

  function clearChildren(node) {
    if (!node) return;
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function renderContent() {
    if (typeof document === 'undefined') return false;
    const container = document.getElementById('legal-content');
    const termsTabBtn = document.getElementById('legal-tab-terms');
    const privacyTabBtn = document.getElementById('legal-tab-privacy');
    const docsLink = document.getElementById('legal-full-docs-link');

    const tab = normalizeTab(activeTab);
    if (termsTabBtn) {
      const isTerms = tab === 'terms';
      termsTabBtn.setAttribute('aria-selected', isTerms ? 'true' : 'false');
      if (termsTabBtn.classList) termsTabBtn.classList.toggle('is-active', isTerms);
    }
    if (privacyTabBtn) {
      const isPrivacy = tab === 'privacy';
      privacyTabBtn.setAttribute('aria-selected', isPrivacy ? 'true' : 'false');
      if (privacyTabBtn.classList) privacyTabBtn.classList.toggle('is-active', isPrivacy);
    }
    if (docsLink) {
      docsLink.setAttribute('href', getDocUrl(tab));
    }

    if (!container) return false;
    clearChildren(container);

    const sections = tab === 'privacy' ? PRIVACY_SECTIONS : TERMS_SECTIONS;
    sections.forEach((sec) => {
      const article = document.createElement('article');
      article.className = 'legal-section';

      const heading = document.createElement('h3');
      heading.className = 'legal-section-title';
      heading.textContent = t(sec.titleKey);

      const paragraph = document.createElement('p');
      paragraph.className = 'legal-section-body';
      paragraph.textContent = t(sec.bodyKey);

      article.appendChild(heading);
      article.appendChild(paragraph);
      container.appendChild(article);
    });

    if (typeof container.scrollTop === 'number') {
      container.scrollTop = 0;
    }
    return true;
  }

  function switchTab(tab) {
    activeTab = normalizeTab(tab);
    renderContent();
    return activeTab;
  }

  function openModal(tab, triggerEl) {
    if (typeof document === 'undefined') return false;
    const modal = document.getElementById('legal-modal');
    if (!modal) return false;

    lastTriggerEl = triggerEl || document.activeElement || null;
    activeTab = normalizeTab(tab);
    renderContent();
    modal.hidden = false;

    const targetTabBtn = document.getElementById(
      activeTab === 'privacy' ? 'legal-tab-privacy' : 'legal-tab-terms'
    );
    const closeBtn = document.getElementById('legal-modal-close');
    const focusTarget = targetTabBtn || closeBtn;
    if (focusTarget && typeof focusTarget.focus === 'function') {
      setTimeout(() => focusTarget.focus(), 10);
    }
    return true;
  }

  function closeModal() {
    if (typeof document === 'undefined') return false;
    const modal = document.getElementById('legal-modal');
    if (!modal || modal.hidden) return false;
    modal.hidden = true;
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
    lastTriggerEl = null;
    return true;
  }

  function bindDomEvents() {
    if (typeof document === 'undefined') return;
    const modal = document.getElementById('legal-modal');
    const termsTabBtn = document.getElementById('legal-tab-terms');
    const privacyTabBtn = document.getElementById('legal-tab-privacy');

    document.addEventListener('click', (e) => {
      if (!e || !e.target || typeof e.target.closest !== 'function') return;
      const openTrigger = e.target.closest('[data-open-legal]');
      if (openTrigger) {
        e.preventDefault();
        openModal(openTrigger.getAttribute('data-open-legal'), openTrigger);
        return;
      }
      if (modal && !modal.hidden && e.target.closest('[data-close-legal-modal]')) {
        closeModal();
      }
    });

    if (termsTabBtn) {
      termsTabBtn.addEventListener('click', () => switchTab('terms'));
    }
    if (privacyTabBtn) {
      privacyTabBtn.addEventListener('click', () => switchTab('privacy'));
    }

    document.addEventListener(
      'keydown',
      (e) => {
        if (!modal || modal.hidden) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          if (typeof e.stopImmediatePropagation === 'function') {
            e.stopImmediatePropagation();
          }
          closeModal();
          return;
        }
        if (e.key === 'Tab') {
          const focusables = getFocusableElements(modal);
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
      },
      true
    );
  }

  function init() {
    if (initialized) return;
    initialized = true;
    bindDomEvents();
    renderContent();
    if (TPT.i18n && typeof TPT.i18n.onChange === 'function') {
      TPT.i18n.onChange(() => {
        renderContent();
      });
    }
  }

  TPT.legal = {
    TERMS_SECTIONS,
    PRIVACY_SECTIONS,
    getDocUrl,
    openModal,
    closeModal,
    switchTab,
    renderContent,
    init,
    getActiveTab: () => activeTab,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TPT.legal;
  }
})(typeof window !== 'undefined' ? window : globalThis);
