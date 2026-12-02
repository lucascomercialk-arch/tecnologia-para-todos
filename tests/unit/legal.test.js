import { describe, expect, it, vi } from 'vitest';
import { createBrowserContext } from './vm-env.js';

function createNode(tagName, attrs = {}) {
  const attributes = new Map(Object.entries(attrs));
  const listeners = new Map();
  const classes = new Set();
  const children = [];

  const el = {
    tagName: tagName.toUpperCase(),
    id: attrs.id || '',
    hidden: Boolean(attrs.hidden),
    className: '',
    textContent: '',
    scrollTop: 0,
    children,
    get firstChild() {
      return children[0] || null;
    },
    classList: {
      add(...items) {
        items.forEach((c) => classes.add(c));
      },
      remove(...items) {
        items.forEach((c) => classes.delete(c));
      },
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
          return classes.has(c);
        }
        if (force) classes.add(c);
        else classes.delete(c);
        return classes.has(c);
      },
      contains(c) {
        return classes.has(c);
      },
    },
    setAttribute(k, v) {
      attributes.set(k, String(v));
    },
    getAttribute(k) {
      return attributes.has(k) ? attributes.get(k) : null;
    },
    appendChild(child) {
      children.push(child);
      return child;
    },
    removeChild(child) {
      const idx = children.indexOf(child);
      if (idx >= 0) children.splice(idx, 1);
      return child;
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
    closest() {
      return null;
    },
    focus: vi.fn(),
  };

  return el;
}

function loadLegalContext() {
  const docListeners = new Map();
  const elements = new Map([
    ['legal-modal', createNode('div', { id: 'legal-modal', hidden: true })],
    ['legal-content', createNode('div', { id: 'legal-content' })],
    ['legal-tab-terms', createNode('button', { id: 'legal-tab-terms' })],
    ['legal-tab-privacy', createNode('button', { id: 'legal-tab-privacy' })],
    ['legal-modal-close', createNode('button', { id: 'legal-modal-close' })],
    ['legal-full-docs-link', createNode('a', { id: 'legal-full-docs-link', href: '#' })],
  ]);

  const { ctx, windowObj } = createBrowserContext(['data/i18n/ui.js', 'js/i18n.js', 'js/legal.js']);

  ctx.document.getElementById = (id) => elements.get(id) || null;
  ctx.document.createElement = (tag) => createNode(tag);
  ctx.document.activeElement = null;
  ctx.document.addEventListener = (type, fn) => {
    if (!docListeners.has(type)) docListeners.set(type, []);
    docListeners.get(type).push(fn);
  };

  windowObj.TPT.i18n.init();
  windowObj.TPT.legal.init();

  return {
    legal: windowObj.TPT.legal,
    i18n: windowObj.TPT.i18n,
    elements,
    triggerDoc(type, evt) {
      (docListeners.get(type) || []).forEach((fn) => fn(evt));
    },
  };
}

describe('js/legal.js', () => {
  it('opens on terms or privacy tab and updates aria-selected and GitHub doc link', () => {
    const { legal, elements } = loadLegalContext();
    const modal = elements.get('legal-modal');
    const termsTab = elements.get('legal-tab-terms');
    const privacyTab = elements.get('legal-tab-privacy');
    const content = elements.get('legal-content');
    const docsLink = elements.get('legal-full-docs-link');

    expect(modal.hidden).toBe(true);

    legal.openModal('privacy');
    expect(modal.hidden).toBe(false);
    expect(legal.getActiveTab()).toBe('privacy');
    expect(privacyTab.getAttribute('aria-selected')).toBe('true');
    expect(termsTab.getAttribute('aria-selected')).toBe('false');
    expect(docsLink.getAttribute('href')).toContain('PRIVACIDADE_LGPD.md');
    expect(content.children.length).toBe(legal.PRIVACY_SECTIONS.length);
    expect(content.children[0].children[0].textContent).toContain('LGPD');

    legal.switchTab('terms');
    expect(legal.getActiveTab()).toBe('terms');
    expect(termsTab.getAttribute('aria-selected')).toBe('true');
    expect(privacyTab.getAttribute('aria-selected')).toBe('false');
    expect(docsLink.getAttribute('href')).toContain('TERMOS_DE_USO.md');
    expect(content.children.length).toBe(legal.TERMS_SECTIONS.length);
  });

  it('closes on Escape key and restores focus to trigger element', () => {
    const { legal, elements, triggerDoc } = loadLegalContext();
    const modal = elements.get('legal-modal');
    const trigger = createNode('button', { id: 'footer-privacy-btn' });

    legal.openModal('privacy', trigger);
    expect(modal.hidden).toBe(false);

    const preventDefault = vi.fn();
    const stopImmediatePropagation = vi.fn();
    triggerDoc('keydown', { key: 'Escape', preventDefault, stopImmediatePropagation });

    expect(modal.hidden).toBe(true);
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(stopImmediatePropagation).toHaveBeenCalledTimes(1);
    expect(trigger.focus).toHaveBeenCalledTimes(1);
  });

  it('re-renders sections when language switches across pt, es, and en', () => {
    const { legal, i18n, elements } = loadLegalContext();
    const content = elements.get('legal-content');

    legal.openModal('terms');
    const ptTitle = content.children[0].children[0].textContent;

    i18n.setLang('es');
    const esTitle = content.children[0].children[0].textContent;

    i18n.setLang('en');
    const enTitle = content.children[0].children[0].textContent;

    expect(ptTitle).not.toBe(esTitle);
    expect(ptTitle).not.toBe(enTitle);
    expect(esTitle).not.toBe(enTitle);
  });
});
