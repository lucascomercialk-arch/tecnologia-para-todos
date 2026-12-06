import { describe, expect, it } from 'vitest';
import { createBrowserContext } from './vm-env.js';

function createMockCanvasContext() {
  const drawnTexts = [];
  const fakeGradient = { addColorStop() {} };
  const ctx = {
    font: '16px sans-serif',
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: 'transparent',
    shadowBlur: 0,
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    createRadialGradient() {
      return fakeGradient;
    },
    createLinearGradient() {
      return fakeGradient;
    },
    measureText(str) {
      const m = String(this.font).match(/(\d+(?:\.\d+)?)px/);
      const px = m ? parseFloat(m[1]) : 16;
      return { width: String(str || '').length * px * 0.56 };
    },
    fillText(text, x, y) {
      drawnTexts.push({ text: String(text), x, y, font: this.font });
    },
  };
  return { ctx, drawnTexts };
}

function loadCertContext() {
  const { ctx, drawnTexts } = createMockCanvasContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(kind) {
      return kind === '2d' ? ctx : null;
    },
    toDataURL(mime) {
      return `data:${mime || 'image/png'};base64,MOCKPNGDATA`;
    },
  };
  const { windowObj, localStorage } = createBrowserContext(
    ['data/i18n/ui.js', 'data/lessons.js', 'js/i18n.js', 'js/progress.js', 'js/certificate.js'],
    {}
  );
  windowObj.TPT.i18n.init();
  return { windowObj, localStorage, mockCanvas, ctx, drawnTexts };
}

describe('js/certificate.js — validação de nome e renderização Canvas', () => {
  it('aceita nomes válidos com acentos, hífen e apóstrofo e normaliza espaços', () => {
    const { windowObj } = loadCertContext();
    const cert = windowObj.TPT.certificate;

    expect(cert.validateAndSanitizeName('  Ana   Clara  ')).toEqual({
      ok: true,
      value: 'Ana Clara',
    });
    expect(cert.validateAndSanitizeName("Jean-Luc D'Ávila")).toEqual({
      ok: true,
      value: "Jean-Luc D'Ávila",
    });
    expect(cert.validateAndSanitizeName('María José Peña')).toEqual({
      ok: true,
      value: 'María José Peña',
    });
  });

  it('rejeita nomes curtos, longos, emojis, quebras de linha, scripts e pontuação vazia', () => {
    const { windowObj } = loadCertContext();
    const cert = windowObj.TPT.certificate;

    expect(cert.validateAndSanitizeName('Al')).toEqual({
      ok: false,
      errorKey: 'certificate.errors.length',
    });
    expect(cert.validateAndSanitizeName('A'.repeat(81))).toEqual({
      ok: false,
      errorKey: 'certificate.errors.length',
    });
    expect(cert.validateAndSanitizeName('Ana 🚀 Silva')).toEqual({
      ok: false,
      errorKey: 'certificate.errors.invalidChars',
    });
    expect(cert.validateAndSanitizeName('Ana\nSilva')).toEqual({
      ok: false,
      errorKey: 'certificate.errors.invalidChars',
    });
    expect(cert.validateAndSanitizeName('Ana\x00Silva')).toEqual({
      ok: false,
      errorKey: 'certificate.errors.invalidChars',
    });
    expect(cert.validateAndSanitizeName('<script>alert(1)</script>')).toEqual({
      ok: false,
      errorKey: 'certificate.errors.invalidChars',
    });
    expect(cert.validateAndSanitizeName("--- ''")).toEqual({
      ok: false,
      errorKey: 'certificate.errors.invalidChars',
    });
  });

  it('ajusta tamanho da fonte e trunca textos extensos em fitTextToWidth', () => {
    const { windowObj, ctx } = loadCertContext();
    const cert = windowObj.TPT.certificate;

    const shortFit = cert.fitTextToWidth(ctx, 'Ana Lima', 1180, 68, 28);
    expect(shortFit.fontSize).toBe(68);
    expect(shortFit.text).toBe('Ana Lima');

    const mediumName = 'Maria Fernanda Albuquerque de Vasconcelos Santos';
    const mediumFit = cert.fitTextToWidth(ctx, mediumName, 1180, 68, 28);
    expect(mediumFit.fontSize).toBeLessThan(68);
    expect(mediumFit.fontSize).toBeGreaterThanOrEqual(28);
    expect(mediumFit.text).toBe(mediumName);

    const hugeName = 'A'.repeat(80);
    const hugeFit = cert.fitTextToWidth(ctx, hugeName, 400, 68, 28);
    expect(hugeFit.fontSize).toBe(28);
    expect(hugeFit.text.endsWith('…')).toBe(true);
    ctx.font = `800 28px "Poppins", sans-serif`;
    expect(ctx.measureText(hugeFit.text).width).toBeLessThanOrEqual(400);
  });

  it('renderiza certificado em PT, ES e EN em 1600x1131 e bloqueia nome inválido antes do Canvas', () => {
    const { windowObj, mockCanvas, drawnTexts } = loadCertContext();
    const cert = windowObj.TPT.certificate;

    expect(() =>
      cert.renderCertificateToCanvas(mockCanvas, {
        studentName: 'Ana 🚀',
        lang: 'pt',
      })
    ).toThrow('certificate.errors.invalidChars');
    expect(drawnTexts).toHaveLength(0);

    const expectations = [
      {
        lang: 'pt',
        heading: 'CERTIFICADO DE CONCLUSÃO',
        track: 'python',
        trackTitle: 'Fundamentos de Python',
        hoursText: 'Carga horária estimada: 6 horas',
        role: 'Idealizador · Tecnologia para Todos',
      },
      {
        lang: 'es',
        heading: 'CERTIFICADO DE FINALIZACIÓN',
        track: 'logic',
        trackTitle: 'Lógica Antes del Código',
        hoursText: 'Carga horaria estimada: 4 horas',
        role: 'Creador · Tecnologia para Todos',
      },
      {
        lang: 'en',
        heading: 'CERTIFICATE OF COMPLETION',
        track: 'html_css',
        trackTitle: 'HTML & CSS: Your First Web Page',
        hoursText: 'Estimated workload: 8 hours',
        role: 'Creator · Tecnologia para Todos',
      },
    ];

    for (const item of expectations) {
      drawnTexts.length = 0;
      const res = cert.renderCertificateToCanvas(mockCanvas, {
        studentName: 'José Carlos Pereira',
        track: item.track,
        lang: item.lang,
        completionDate: new Date('2026-11-28T12:00:00Z'),
      });
      expect(res).toEqual({
        ok: true,
        studentName: 'José Carlos Pereira',
        lang: item.lang,
        track: item.track,
      });
      expect(mockCanvas.width).toBe(1600);
      expect(mockCanvas.height).toBe(1131);

      const rendered = drawnTexts.map((d) => d.text);
      expect(rendered).toContain('Tecnologia para Todos');
      expect(rendered).toContain(item.heading);
      expect(rendered).toContain('José Carlos Pereira');
      expect(rendered).toContain(item.trackTitle);
      expect(rendered).toContain(item.hoursText);
      expect(rendered).toContain('tecnologia-para-todos.lucascomercialk.workers.dev');
      expect(rendered).toContain('Lucas Rafael Kammer');
      expect(rendered).toContain(item.role);
    }
  });

  it('bloqueia geração quando trilha não está 100% concluída e gera PNG quando completa', () => {
    const { windowObj, mockCanvas } = loadCertContext();
    const progress = windowObj.TPT.progress;
    const cert = windowObj.TPT.certificate;

    const lockedRes = cert.generateAndDownload({
      studentName: 'Maria Silva',
      track: 'python',
      lang: 'pt',
      canvas: mockCanvas,
    });
    expect(lockedRes).toEqual({ ok: false, reason: 'locked' });

    for (const lesson of windowObj.TPT_LESSONS) {
      progress.setLessonCompleted(lesson.id, true, 'python');
    }

    const missingTermsRes = cert.generateAndDownload({
      studentName: 'Maria Silva',
      track: 'python',
      lang: 'en',
      canvas: mockCanvas,
    });
    expect(missingTermsRes).toEqual({
      ok: false,
      reason: 'terms',
      errorKey: 'certificate.errors.termsRequired',
    });
    expect(cert.getTermsAcceptances()).toEqual([]);

    const falseTermsRes = cert.generateAndDownload({
      studentName: 'Maria Silva',
      track: 'python',
      lang: 'en',
      termsAccepted: false,
      canvas: mockCanvas,
    });
    expect(falseTermsRes).toEqual({
      ok: false,
      reason: 'terms',
      errorKey: 'certificate.errors.termsRequired',
    });
    expect(cert.getTermsAcceptances()).toEqual([]);

    const okRes = cert.generateAndDownload({
      studentName: 'Maria Silva',
      track: 'python',
      lang: 'en',
      termsAccepted: true,
      canvas: mockCanvas,
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.filename).toBe('certificado-python-tecnologia-para-todos.png');
    expect(okRes.dataUrl).toMatch(/^data:image\/png;base64,/);
    expect(okRes.termsAcceptance).toMatchObject({
      studentName: 'Maria Silva',
      track: 'python',
      lang: 'en',
      filename: 'certificado-python-tecnologia-para-todos.png',
      termsVersion: cert.TERMS_VERSION,
      accepted: true,
    });
    expect(okRes.termsAcceptance.issuanceId).toMatch(/^cert_/);
    expect(okRes.termsAcceptance.anonId).toMatch(/^usr_[a-f0-9]{8,16}$/);
    expect(Number.isNaN(Date.parse(okRes.termsAcceptance.acceptedAt))).toBe(false);

    const storedAll = cert.getTermsAcceptances();
    expect(storedAll).toHaveLength(1);
    expect(cert.getTermsAcceptances('python')).toHaveLength(1);
    expect(cert.getTermsAcceptances('logic')).toHaveLength(0);
  });

  it('pré-preenche o nome da conta logada ao abrir o modal sem sobrescrever texto digitado', () => {
    const { windowObj, mockCanvas } = loadCertContext();
    const progress = windowObj.TPT.progress;
    const cert = windowObj.TPT.certificate;

    for (const lesson of windowObj.TPT_LESSONS) {
      progress.setLessonCompleted(lesson.id, true, 'python');
    }

    const nameInput = { value: '', focus() {} };
    const counterEl = { textContent: '' };
    const modalEl = {
      hidden: true,
      querySelector() {
        return null;
      },
    };
    const formEl = {
      querySelector() {
        return null;
      },
    };

    windowObj.document.getElementById = (id) => {
      if (id === 'certificate-modal') return modalEl;
      if (id === 'cert-student-name') return nameInput;
      if (id === 'cert-name-count') return counterEl;
      if (id === 'cert-canvas') return mockCanvas;
      if (id === 'cert-form') return formEl;
      return null;
    };

    let displayName = 'Maria Fernanda';
    windowObj.TPT.auth = {
      getDisplayName: () => displayName,
    };

    expect(cert.openModal('python')).toBe(true);
    expect(nameInput.value).toBe('Maria Fernanda');
    expect(counterEl.textContent).toBe('14/80');

    // Não sobrescreve quando o aluno já digitou outro nome
    nameInput.value = 'Carlos Alberto';
    displayName = 'Outro Nome';
    cert.openModal('python');
    expect(nameInput.value).toBe('Carlos Alberto');

    // Nome inválido na conta (ex.: caracteres não permitidos) não é pré-preenchido
    nameInput.value = '';
    displayName = 'User123!@#';
    cert.openModal('python');
    expect(nameInput.value).toBe('');
  });
});
