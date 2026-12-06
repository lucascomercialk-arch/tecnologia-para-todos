import { webcrypto } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createBrowserContext } from './vm-env.js';

describe('Modo Web Sandbox & Progresso Multi-trilhas', () => {
  it('buildWebDocument gera HTML completo e remove scripts/handlers perigosos', () => {
    const { windowObj } = createBrowserContext([
      'js/highlight.js',
      'data/i18n/ui.js',
      'js/i18n.js',
      'js/playground-errors.js',
      'js/playground-web.js',
      'js/playground-editor.js',
      'js/playground-runtime.js',
      'js/playground.js',
    ]);
    windowObj.TPT.i18n.init();

    const doc = windowObj.TPT.playground.buildWebDocument(
      '<h1>Olá</h1><script>alert(1)</script><a href="javascript:alert(2)" onclick="steal()">Link</a>',
      'h1 { color: #131B3A; }</style><script>bad()</script>'
    );

    expect(doc).toContain('<!DOCTYPE html>');
    expect(doc).toContain('<h1>Olá</h1>');
    expect(doc).toContain('h1 { color: #131B3A; }');
    expect(doc.toLowerCase()).not.toContain('<script>');
    expect(doc.toLowerCase()).not.toContain('onclick=');
    expect(doc.toLowerCase()).not.toContain('javascript:');
  });

  it('buildWebDocument neutraliza scripts com espaços, tags aninhadas, handlers sem aspas e preserva HTML seguro', () => {
    const { windowObj } = createBrowserContext([
      'js/highlight.js',
      'data/i18n/ui.js',
      'js/i18n.js',
      'js/playground-errors.js',
      'js/playground-web.js',
      'js/playground-editor.js',
      'js/playground-runtime.js',
      'js/playground.js',
    ]);
    windowObj.TPT.i18n.init();

    const doc = windowObj.TPT.playground.buildWebDocument(
      '<p>Inicio</p><script>alert(1)</script ><scr<script>ipt>alert(2)</script><img src=x onerror=alert(3)><img src="data:image/svg+xml,%3Csvg/%3E" alt="ok"><div onclick=\'x()\' onload="y()">Oi</div><a href="  JaVaScRiPt:alert(4)" class="btn">Unsafe</a><a href="vbscript:msgbox(1)">VB</a><a href="data:text/html,<h1>x</h1>">Data</a><a href="https://example.com" class="btn">Ok</a>',
      'body { color: red; }</style><script>alert(5)</script>'
    );

    const lower = doc.toLowerCase();
    expect(lower).not.toContain('<script');
    expect(lower).not.toContain('</script');
    expect(lower).not.toContain('onerror');
    expect(lower).not.toContain('onclick');
    expect(lower).not.toContain('onload');
    expect(lower).not.toContain('javascript:');
    expect(lower).not.toContain('vbscript:');
    expect(lower).not.toContain('data:text/html');
    expect(doc).toContain('<p>Inicio</p>');
    expect(doc).toContain('<img src="data:image/svg+xml,%3Csvg/%3E" alt="ok">');
    expect(doc).toContain('<a href="#" class="btn">Unsafe</a>');
    expect(doc).toContain('<a href="#">VB</a>');
    expect(doc).toContain('<a href="#">Data</a>');
    expect(doc).toContain('<a href="https://example.com" class="btn">Ok</a>');
    expect(doc).toContain('body { color: red; }');
  });

  it('persiste progresso independente para logic, python e html_css sem perder histórico anterior', () => {
    const { windowObj, localStorage } = createBrowserContext(['js/progress.js'], {
      crypto: webcrypto,
    });
    const progress = windowObj.TPT.progress;

    // Simula progresso legado já salvo apenas para Python
    localStorage.setItem(
      'tpt_progress',
      JSON.stringify({
        anon_id: 'usr_aabbccdd',
        completed: { python: ['aula-1', 'aula-2'] },
      })
    );

    progress.setLessonCompleted('logic-1', true, 'logic');
    progress.setLessonCompleted('web-1', true, 'html_css');
    progress.setLessonCompleted('web-2', true, 'html_css');

    expect(progress.getCompletedLessons('python')).toEqual(['aula-1', 'aula-2']);
    expect(progress.getCompletedLessons('logic')).toEqual(['logic-1']);
    expect(progress.getCompletedLessons('html_css')).toEqual(['web-1', 'web-2']);

    const logicStats = progress.getTrackStats(['logic-1', 'logic-2', 'logic-3', 'logic-4', 'logic-5'], 'logic');
    expect(logicStats).toMatchObject({ completedCount: 1, total: 5, percent: 20, isComplete: false });
  });
});
