import { describe, expect, it } from 'vitest';
import { createBrowserContext } from './vm-env.js';

function loadGlossaryFilterContext() {
  return createBrowserContext(['js/glossary-filter.js', 'data/glossary.js']);
}

describe('js/glossary-filter.js — multi-tags, allowlist, busca cruzada e fallback', () => {
  it('aplica fallback ["general"] para itens sem tracks e valida schema oficial em data/glossary.js', () => {
    const { windowObj } = loadGlossaryFilterContext();
    const gf = windowObj.TPT.glossaryFilter;

    expect(gf.normalizeItemTracks({ term: 'legado' })).toEqual(['general']);
    expect(gf.normalizeItemTracks({ term: 'vazio', tracks: [] })).toEqual(['general']);
    expect(gf.normalizeItemTracks({ term: 'xss', tracks: ['<script>', 'python', 'PYTHON'] })).toEqual(['python']);

    for (const entry of windowObj.TPT_GLOSSARY) {
      expect(Array.isArray(entry.tracks)).toBe(true);
      expect(entry.tracks.length).toBeGreaterThan(0);
      expect(gf.normalizeItemTracks(entry)).toEqual([...new Set(entry.tracks)]);
    }
  });

  it('valida parâmetro ?track= contra allowlist fechada contra XSS/injeção', () => {
    const { windowObj } = loadGlossaryFilterContext();
    const gf = windowObj.TPT.glossaryFilter;

    expect(gf.parseTrackParam('logic')).toBe('logic');
    expect(gf.parseTrackParam(' HTML_CSS ')).toBe('html_css');
    expect(gf.parseTrackParam('<script>alert(1)</script>')).toBe('all');
    expect(gf.parseTrackParam('javascript:alert(1)')).toBe('all');
    expect(gf.extractTrackFromLocation('#glossario?track=python', '')).toBe('python');
    expect(gf.extractTrackFromLocation('#glossario?track=invalid', '')).toBe('all');
    expect(gf.extractTrackFromLocation('#glossario', '?track=html_css')).toBe('html_css');
    expect(gf.parseHashTab('#glossario?track=logic')).toBe('glossario');
  });

  it('calcula contadores dinâmicos e retorna crossTrackCount quando busca só casa em outra matéria', () => {
    const { windowObj } = loadGlossaryFilterContext();
    const gf = windowObj.TPT.glossaryFilter;

    const sample = [
      { term: 'variável', tracks: ['logic', 'python'], category: 'Variáveis', simple: 'caixa' },
      { term: 'Tag HTML', tracks: ['html_css'], category: 'HTML & CSS', simple: 'etiqueta' },
      { term: 'termo antigo', category: 'Geral', simple: 'compatibilidade' },
    ];

    expect(gf.countTermsByTrack(sample)).toEqual({
      all: 3,
      logic: 1,
      python: 1,
      html_css: 1,
      general: 1,
    });

    // Busca sem acentos dentro de logic
    const accentMatch = gf.filterGlossary(sample, { track: 'logic', query: 'variavel' });
    expect(accentMatch.items).toHaveLength(1);
    expect(accentMatch.crossTrackCount).toBe(0);

    // Busca em html_css por "variavel" não acha local, mas encontra 1 resultado cruzado em Todos
    const cross = gf.filterGlossary(sample, { track: 'html_css', query: 'variavel' });
    expect(cross.items).toHaveLength(0);
    expect(cross.crossTrackCount).toBe(1);
  });
});
