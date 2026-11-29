import { describe, expect, it } from 'vitest';
import { createBrowserContext } from './vm-env.js';

function loadPlaygroundContext() {
  return createBrowserContext([
    'js/highlight.js',
    'data/i18n/ui.js',
    'js/i18n.js',
    'js/playground.js',
  ]);
}

describe('js/playground.js — auto-save e inserção no cursor', () => {
  it('insere símbolos em qualquer posição sem apagar o código existente', () => {
    const { windowObj } = loadPlaygroundContext();
    const { insertAtOffset } = windowObj.TPT.playground;

    const mid = insertAtOffset('if x > 0\n    print("ok")', 8, ':');
    expect(mid.value).toBe('if x > 0:\n    print("ok")');
    expect(mid.cursor).toBe(9);

    const start = insertAtOffset('print(1)', 0, '    ');
    expect(start.value).toBe('    print(1)');
    expect(start.cursor).toBe(4);

    const end = insertAtOffset('itens = ', 8, '[]');
    expect(end.value).toBe('itens = []');
    expect(end.cursor).toBe(10);

    // Offset fora dos limites é ajustado com segurança
    expect(insertAtOffset('abc', -5, '(')).toEqual({ value: '(abc', cursor: 1 });
    expect(insertAtOffset('abc', 99, ')')).toEqual({ value: 'abc)', cursor: 4 });
  });

  it('restaura código salvo de localStorage e respeita código vazio após limpeza', () => {
    const { windowObj, localStorage } = loadPlaygroundContext();
    windowObj.TPT.i18n.init();

    // Sem rascunho prévio: retorna código padrão
    const defaultCode = windowObj.TPT.playground.getCode();
    expect(defaultCode).toContain('input(');

    // Com rascunho salvo em localStorage: restaura rascunho
    localStorage.setItem('tpt.playground.code', 'print("salvo")');
    expect(windowObj.TPT.playground.getCode()).toBe('print("salvo")');

    // Após limpeza intencional (string vazia): permanece vazio ao recarregar
    localStorage.setItem('tpt.playground.code', '');
    expect(windowObj.TPT.playground.getCode()).toBe('');
  });
});
