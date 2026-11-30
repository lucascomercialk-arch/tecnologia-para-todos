import { describe, expect, it } from 'vitest';
import { createBrowserContext } from './vm-env.js';

function loadInlineGlossary() {
  const { windowObj } = createBrowserContext([
    'data/glossary.js',
    'data/i18n/glossary-i18n.js',
    'js/inline-glossary.js',
  ]);
  return {
    inlineGlossary: windowObj.TPT.inlineGlossary,
    glossary: windowObj.TPT_GLOSSARY,
    glossaryI18n: windowObj.TPT_GLOSSARY_I18N,
  };
}

describe('TPT.inlineGlossary — tokenização, limites de palavra e i18n', () => {
  it('identifica termos em PT, ES e EN e prioriza aliases compostos antes dos simples', () => {
    const { inlineGlossary, glossary } = loadInlineGlossary();

    const ptTokens = inlineGlossary.tokenizeText(
      'Use variáveis para guardar código e random.randint() para sortear.',
      glossary,
      'pt',
      new Set()
    );
    expect(ptTokens.filter((tk) => tk.type === 'term')).toEqual([
      { type: 'term', value: 'variáveis', termKey: 'variável' },
      { type: 'term', value: 'código', termKey: 'código' },
      { type: 'term', value: 'random.randint()', termKey: 'random.randint()' },
    ]);

    const esTokens = inlineGlossary.tokenizeText(
      'Las variables guardan datos y los bucles repiten acciones.',
      glossary,
      'es',
      new Set()
    );
    expect(esTokens.filter((tk) => tk.type === 'term')).toEqual([
      { type: 'term', value: 'variables', termKey: 'variável' },
      { type: 'term', value: 'bucles', termKey: 'loop (repetição)' },
    ]);

    const enTokens = inlineGlossary.tokenizeText(
      'The computer reads code into a variable using True.',
      glossary,
      'en',
      new Set()
    );
    expect(enTokens.filter((tk) => tk.type === 'term')).toEqual([
      { type: 'term', value: 'code', termKey: 'código' },
      { type: 'term', value: 'variable', termKey: 'variável' },
      { type: 'term', value: 'True', termKey: 'True / False' },
    ]);

    const lowerTrue = inlineGlossary.tokenizeText(
      'It stays true forever.',
      glossary,
      'en',
      new Set()
    );
    expect(lowerTrue.filter((tk) => tk.type === 'term')).toEqual([]);
  });

  it('respeita fronteiras de palavra e não casa substrings como str em instruções, int em inteiro ou list em listing', () => {
    const { inlineGlossary, glossary } = loadInlineGlossary();

    const ptFalsePositives = inlineGlossary.tokenizeText(
      'Siga as instruções para um número inteiro e use o print na tela.',
      glossary,
      'pt',
      new Set()
    );
    expect(ptFalsePositives.filter((tk) => tk.type === 'term')).toEqual([
      { type: 'term', value: 'print', termKey: 'print()' },
    ]);

    const enFalsePositives = inlineGlossary.tokenizeText(
      'Read this string and listing carefully, without printing math.pi twice.',
      glossary,
      'en',
      new Set()
    );
    expect(enFalsePositives.filter((tk) => tk.type === 'term')).toEqual([]);
  });

  it('deduplica termos já vistos dentro de um mesmo card via seenTerms', () => {
    const { inlineGlossary, glossary } = loadInlineGlossary();
    const seen = new Set();

    const first = inlineGlossary.tokenizeText(
      'Uma variável guarda texto e outra variável guarda número.',
      glossary,
      'pt',
      seen
    );
    expect(first.filter((tk) => tk.type === 'term')).toEqual([
      { type: 'term', value: 'variável', termKey: 'variável' },
    ]);

    const second = inlineGlossary.tokenizeText(
      'O valor da variável pode mudar depois.',
      glossary,
      'pt',
      seen
    );
    expect(second.filter((tk) => tk.type === 'term')).toEqual([]);
  });

  it('resolve definições localizadas do glossário em pt, es e en', () => {
    const { inlineGlossary, glossary, glossaryI18n } = loadInlineGlossary();

    const ptEntry = inlineGlossary.findGlossaryEntry('variável', glossary, glossaryI18n, 'pt');
    expect(ptEntry).toBeTruthy();
    expect(ptEntry.displayTerm).toBe('variável');
    expect(ptEntry.simple).toContain('caixa');

    const esEntry = inlineGlossary.findGlossaryEntry('variável', glossary, glossaryI18n, 'es');
    expect(esEntry.displayTerm).toBe('variable');
    expect(esEntry.simple).toContain('caja');

    const enEntry = inlineGlossary.findGlossaryEntry('variável', glossary, glossaryI18n, 'en');
    expect(enEntry.displayTerm).toBe('variable');
    expect(enEntry.simple).toContain('labeled box');
  });
});
