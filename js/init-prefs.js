/* Anti-FOUC: aplica o tema e o idioma salvos/do navegador antes da renderização. */
(function () {
  'use strict';

  try {
    var saved = localStorage.getItem('tpt_theme');
    var prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = saved === 'dark' || saved === 'light' ? saved : prefersDark ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B1120' : '#131B3A');

    var rawLang = (localStorage.getItem('tpt_lang') || navigator.language || '').toLowerCase();
    var htmlLang =
      rawLang === 'es' || rawLang.indexOf('es-') === 0
        ? 'es'
        : rawLang === 'en' || rawLang.indexOf('en-') === 0
          ? 'en'
          : 'pt-BR';
    document.documentElement.setAttribute('lang', htmlLang);
  } catch (_) {}
})();
