/* =========================================================
   Tecnologia para Todos — Gerador de Certificado (Canvas)
   ---------------------------------------------------------
   • Renderiza 100% no navegador em <canvas> de alta resolução
     (1600×1131, proporção A4 paisagem) sem imagens externas.
   • Suporta PT, ES e EN usando TPT.i18n.tForLang.
   • Sanitiza e valida o nome antes de desenhar no Canvas,
     ajustando fonte/truncamento para nunca quebrar o layout.
   • Zero innerHTML (Anti-XSS).
   ========================================================= */
(function (root) {
  'use strict';

  const TPT = (root.TPT = root.TPT || {});

  const CANVAS_WIDTH = 1600;
  const CANVAS_HEIGHT = 1131;
  const SUPPORTED_CERT_LANGS = ['pt', 'es', 'en'];
  const MIN_NAME_LEN = 3;
  const MAX_NAME_LEN = 80;

  // Apenas letras latinas (ASCII + acentos), espaços, hífen e apóstrofo
  const CONTROL_CHARS_RE = /[\x00-\x1F\x7F]/;
  const VALID_NAME_RE =
    /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u1E00-\u1EFF'’\- ]+$/;
  const LETTER_CHAR_RE = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u1E00-\u1EFF]/g;
  const TRACK_SLUG_RE = /^[a-z][a-z0-9-]{0,31}$/;

  const LOCALE_MAP = {
    pt: 'pt-BR',
    es: 'es-ES',
    en: 'en-US',
  };

  let activeTrack = 'python';
  let lastTriggerEl = null;
  let initialized = false;

  function t(key, vars) {
    return TPT.i18n && typeof TPT.i18n.t === 'function' ? TPT.i18n.t(key, vars) : key;
  }

  function tLang(lang, key, vars) {
    const safeLang = normalizeCertLang(lang);
    if (TPT.i18n && typeof TPT.i18n.tForLang === 'function') {
      return TPT.i18n.tForLang(safeLang, key, vars);
    }
    return t(key, vars);
  }

  function normalizeCertLang(raw) {
    const cleaned = String(raw || '').trim().toLowerCase();
    return SUPPORTED_CERT_LANGS.includes(cleaned) ? cleaned : 'pt';
  }

  function normalizeTrack(raw) {
    const cleaned = String(raw || 'python').trim().toLowerCase();
    return TRACK_SLUG_RE.test(cleaned) ? cleaned : 'python';
  }

  function notify(msg) {
    if (typeof TPT.showToast === 'function') TPT.showToast(msg);
  }

  function getTrackLessons() {
    return Array.isArray(root.TPT_LESSONS) ? root.TPT_LESSONS : [];
  }

  function isTrackComplete(track) {
    const lessons = getTrackLessons();
    if (!lessons.length || !TPT.progress || typeof TPT.progress.getTrackStats !== 'function') {
      return false;
    }
    const stats = TPT.progress.getTrackStats(
      lessons.map((l) => l.id),
      normalizeTrack(track)
    );
    return Boolean(stats.isComplete);
  }

  function validateAndSanitizeName(rawName) {
    if (typeof rawName !== 'string') {
      return { ok: false, errorKey: 'certificate.errors.length' };
    }
    if (CONTROL_CHARS_RE.test(rawName)) {
      return { ok: false, errorKey: 'certificate.errors.invalidChars' };
    }

    const cleaned = rawName.replace(/ {2,}/g, ' ').trim();
    if (cleaned.length < MIN_NAME_LEN || cleaned.length > MAX_NAME_LEN) {
      return { ok: false, errorKey: 'certificate.errors.length' };
    }
    if (!VALID_NAME_RE.test(cleaned)) {
      return { ok: false, errorKey: 'certificate.errors.invalidChars' };
    }
    const letters = cleaned.match(LETTER_CHAR_RE);
    if (!letters || letters.length < 2) {
      return { ok: false, errorKey: 'certificate.errors.invalidChars' };
    }

    return { ok: true, value: cleaned };
  }

  function fitTextToWidth(ctx, text, maxWidth, maxFontPx, minFontPx, fontWeight, fontFamily) {
    const weight = fontWeight || '800';
    const family = fontFamily || '"Poppins", "Plus Jakarta Sans", sans-serif';
    let fontSize = maxFontPx;

    while (fontSize > minFontPx) {
      ctx.font = `${weight} ${fontSize}px ${family}`;
      if (ctx.measureText(text).width <= maxWidth) {
        return { text, fontSize };
      }
      fontSize -= 2;
    }

    ctx.font = `${weight} ${minFontPx}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return { text, fontSize: minFontPx };
    }

    let trimmed = text;
    while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1).trimEnd();
    }
    return { text: `${trimmed}…`, fontSize: minFontPx };
  }

  function drawRoundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function formatCompletionDate(dateValue, lang) {
    const dateObj = dateValue instanceof Date && !Number.isNaN(dateValue.getTime())
      ? dateValue
      : new Date();
    const locale = LOCALE_MAP[normalizeCertLang(lang)] || 'pt-BR';
    try {
      return dateObj.toLocaleDateString(locale, {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
    } catch (_) {
      return dateObj.toISOString().slice(0, 10);
    }
  }

  function renderCertificateToCanvas(canvas, options) {
    const opts = options || {};
    const nameCheck = validateAndSanitizeName(opts.studentName);
    if (!nameCheck.ok) {
      throw new Error(nameCheck.errorKey);
    }

    if (!canvas || typeof canvas.getContext !== 'function') {
      throw new Error('certificate.errors.renderFailed');
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('certificate.errors.renderFailed');
    }

    const certLang = normalizeCertLang(opts.lang);
    const track = normalizeTrack(opts.track);
    const lessonsCount = Number(opts.lessonsCount) > 0 ? Number(opts.lessonsCount) : 3;
    const estimatedHours =
      Number(opts.estimatedHours) > 0 ? Number(opts.estimatedHours) : lessonsCount * 2;
    const formattedDate = formatCompletionDate(opts.completionDate, certLang);

    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    const W = CANVAS_WIDTH;
    const H = CANVAS_HEIGHT;

    // 1. Fundo creme institucional
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, W, H);

    // Detalhes geométricos sutis nos cantos
    ctx.fillStyle = '#FFF4CC';
    ctx.beginPath();
    ctx.arc(140, 120, 220, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#DDFBF4';
    ctx.beginPath();
    ctx.arc(W - 140, H - 120, 250, 0, Math.PI * 2);
    ctx.fill();

    // Cartão principal branco com borda dupla Navy + Sol
    drawRoundedRect(ctx, 56, 56, W - 112, H - 112, 34);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#131B3A';
    ctx.stroke();

    drawRoundedRect(ctx, 78, 78, W - 156, H - 156, 24);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFC633';
    ctx.stroke();

    // 2. Cabeçalho: logo vetorial (>_ ) + nome do projeto + selo de conclusão
    drawRoundedRect(ctx, 128, 122, 86, 86, 22);
    ctx.fillStyle = '#131B3A';
    ctx.fill();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(152, 148);
    ctx.lineTo(170, 166);
    ctx.lineTo(152, 184);
    ctx.stroke();

    ctx.strokeStyle = '#5EEAD4';
    ctx.beginPath();
    ctx.moveTo(174, 186);
    ctx.lineTo(194, 186);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#131B3A';
    ctx.font = '800 26px "Poppins", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.brand'), 234, 160);

    ctx.fillStyle = '#475569';
    ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.brandSub'), 234, 190);

    // Selo no canto superior direito
    const badgeText = tLang(certLang, 'certificate.canvas.badge');
    ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
    const badgeW = Math.max(280, Math.min(440, ctx.measureText(badgeText).width + 64));
    const badgeX = W - 128 - badgeW;
    drawRoundedRect(ctx, badgeX, 134, badgeW, 56, 28);
    ctx.fillStyle = '#DDFBF4';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#5EEAD4';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#131B3A';
    ctx.fillText(badgeText, badgeX + badgeW / 2, 169);

    // 3. Título principal do certificado
    ctx.textAlign = 'center';
    ctx.fillStyle = '#131B3A';
    const headingFit = fitTextToWidth(
      ctx,
      tLang(certLang, 'certificate.canvas.heading'),
      1180,
      54,
      36,
      '800',
      '"Poppins", "Plus Jakarta Sans", sans-serif'
    );
    ctx.font = `800 ${headingFit.fontSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(headingFit.text, W / 2, 315);

    // Barra decorativa dupla
    drawRoundedRect(ctx, W / 2 - 110, 342, 140, 8, 4);
    ctx.fillStyle = '#FFC633';
    ctx.fill();
    drawRoundedRect(ctx, W / 2 + 40, 342, 70, 8, 4);
    ctx.fillStyle = '#5EEAD4';
    ctx.fill();

    // 4. Corpo com nome ajustado automaticamente
    ctx.fillStyle = '#475569';
    ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.certifiesThat'), W / 2, 428);

    const nameFit = fitTextToWidth(
      ctx,
      nameCheck.value,
      1180,
      68,
      28,
      '800',
      '"Poppins", "Plus Jakarta Sans", sans-serif'
    );
    ctx.fillStyle = '#131B3A';
    ctx.font = `800 ${nameFit.fontSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(nameFit.text, W / 2, 522);

    // Linha dourada sob o nome
    const measuredNameW = Math.min(1140, Math.max(460, ctx.measureText(nameFit.text).width + 80));
    ctx.strokeStyle = '#FFC633';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W / 2 - measuredNameW / 2, 550);
    ctx.lineTo(W / 2 + measuredNameW / 2, 550);
    ctx.stroke();

    // Texto de conclusão + trilha
    ctx.fillStyle = '#334155';
    ctx.font = '500 27px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.completedIntro'), W / 2, 618);

    const trackTitle = tLang(certLang, 'certificate.canvas.trackPython');
    ctx.font = '800 32px "Poppins", "Plus Jakarta Sans", sans-serif';
    const trackPillW = Math.min(920, Math.max(420, ctx.measureText(trackTitle).width + 96));
    drawRoundedRect(ctx, W / 2 - trackPillW / 2, 648, trackPillW, 68, 20);
    ctx.fillStyle = '#131B3A';
    ctx.fill();

    ctx.fillStyle = '#FFC633';
    ctx.fillText(trackTitle, W / 2, 693);

    ctx.fillStyle = '#334155';
    ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.completedOutro'), W / 2, 764);

    // 5. Rodapé com 3 colunas (Data, Carga horária, Coordenação/Assinatura)
    ctx.strokeStyle = 'rgba(19, 27, 58, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(140, 825);
    ctx.lineTo(W - 140, 825);
    ctx.stroke();

    const colCenters = [340, W / 2, W - 340];

    // Coluna 1: Data
    ctx.fillStyle = '#64748B';
    ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.dateLabel'), colCenters[0], 875);
    ctx.fillStyle = '#131B3A';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(formattedDate, colCenters[0], 915);

    // Coluna 2: Carga horária
    const workloadText = tLang(certLang, 'certificate.canvas.workloadValue', {
      hours: estimatedHours,
      lessons: lessonsCount,
    });
    ctx.fillStyle = '#64748B';
    ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.workloadLabel'), colCenters[1], 875);
    ctx.fillStyle = '#131B3A';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(workloadText, colCenters[1], 915);

    // Coluna 3: Assinatura / Crédito do Projeto
    ctx.fillStyle = '#64748B';
    ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.signatureLabel'), colCenters[2], 875);

    ctx.strokeStyle = '#131B3A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(colCenters[2] - 150, 922);
    ctx.lineTo(colCenters[2] + 150, 922);
    ctx.stroke();

    ctx.fillStyle = '#131B3A';
    ctx.font = '800 22px "Poppins", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.signatureName'), colCenters[2], 956);

    ctx.fillStyle = '#475569';
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.signatureRole'), colCenters[2], 982);

    // Nota inferior
    ctx.fillStyle = '#64748B';
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tLang(certLang, 'certificate.canvas.footerNote'), W / 2, H - 102);

    return {
      ok: true,
      studentName: nameCheck.value,
      lang: certLang,
      track,
    };
  }

  function triggerPngDownload(dataUrl, filename) {
    if (typeof document === 'undefined' || !document.body) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function generateAndDownload(options) {
    const opts = options || {};
    const track = normalizeTrack(opts.track || activeTrack);
    const certLang = normalizeCertLang(opts.lang);

    if (!opts.skipCompletionCheck && !isTrackComplete(track)) {
      notify(t('certificate.lockedToast'));
      return { ok: false, reason: 'locked' };
    }

    const nameCheck = validateAndSanitizeName(opts.studentName);
    if (!nameCheck.ok) {
      return { ok: false, reason: 'validation', errorKey: nameCheck.errorKey };
    }

    const canvas =
      opts.canvas ||
      (typeof document !== 'undefined' ? document.getElementById('cert-canvas') : null) ||
      (typeof document !== 'undefined' && typeof document.createElement === 'function'
        ? document.createElement('canvas')
        : null);

    const lessons = getTrackLessons();
    const lessonsCount = lessons.length || 3;

    try {
      renderCertificateToCanvas(canvas, {
        studentName: nameCheck.value,
        track,
        lang: certLang,
        lessonsCount,
        estimatedHours: lessonsCount * 2,
        completionDate: opts.completionDate || new Date(),
      });
      const dataUrl = canvas.toDataURL('image/png');
      const filename = `certificado-${track}-tecnologia-para-todos.png`;
      triggerPngDownload(dataUrl, filename);

      if (TPT.telemetry && typeof TPT.telemetry.trackEvent === 'function') {
        TPT.telemetry.trackEvent('certificate_issued', {
          track,
          lang: certLang,
        });
      }

      return {
        ok: true,
        dataUrl,
        filename,
        studentName: nameCheck.value,
        lang: certLang,
        track,
      };
    } catch (_) {
      return {
        ok: false,
        reason: 'render',
        errorKey: 'certificate.errors.renderFailed',
      };
    }
  }

  function showFormError(msg) {
    const box = typeof document !== 'undefined' ? document.getElementById('cert-form-error') : null;
    if (!box) return;
    if (!msg) {
      box.textContent = '';
      box.classList.add('hidden');
      return;
    }
    box.textContent = msg;
    box.classList.remove('hidden');
  }

  function updateNameCounter(value) {
    const counter =
      typeof document !== 'undefined' ? document.getElementById('cert-name-count') : null;
    if (!counter) return;
    const len = String(value || '').replace(/ {2,}/g, ' ').trim().length;
    counter.textContent = `${len}/${MAX_NAME_LEN}`;
  }

  function openModal(track) {
    const targetTrack = normalizeTrack(track);
    if (!isTrackComplete(targetTrack)) {
      notify(t('certificate.lockedToast'));
      return false;
    }

    const modal = document.getElementById('certificate-modal');
    if (!modal) return false;

    activeTrack = targetTrack;
    lastTriggerEl = document.activeElement;
    showFormError('');

    const currentUiLang =
      TPT.i18n && typeof TPT.i18n.getLang === 'function' ? TPT.i18n.getLang() : 'pt';
    const langRadio = modal.querySelector(
      `input[name="cert-lang"][value="${normalizeCertLang(currentUiLang)}"]`
    );
    if (langRadio) langRadio.checked = true;

    const nameInput = document.getElementById('cert-student-name');
    if (nameInput) updateNameCounter(nameInput.value);

    modal.hidden = false;
    if (nameInput) {
      setTimeout(() => nameInput.focus(), 10);
    }
    return true;
  }

  function closeModal() {
    const modal = typeof document !== 'undefined' ? document.getElementById('certificate-modal') : null;
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    showFormError('');
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
    lastTriggerEl = null;
  }

  function init() {
    if (initialized || typeof document === 'undefined') return;
    initialized = true;

    const modal = document.getElementById('certificate-modal');
    const form = document.getElementById('cert-form');
    const nameInput = document.getElementById('cert-student-name');

    if (nameInput) {
      nameInput.addEventListener('input', () => {
        updateNameCounter(nameInput.value);
        showFormError('');
      });
    }

    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target && e.target.closest('[data-close-cert-modal]')) {
          closeModal();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal && !modal.hidden) {
        closeModal();
      }
    });

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        showFormError('');

        const rawName = nameInput ? nameInput.value : '';
        const selectedLangEl = form.querySelector('input[name="cert-lang"]:checked');
        const certLang = selectedLangEl ? selectedLangEl.value : 'pt';

        const result = generateAndDownload({
          studentName: rawName,
          track: activeTrack,
          lang: certLang,
        });

        if (!result.ok) {
          if (result.errorKey) {
            showFormError(t(result.errorKey));
          }
          if (nameInput) nameInput.focus();
          return;
        }

        closeModal();
        notify(t('certificate.downloadedToast'));
      });
    }
  }

  TPT.certificate = {
    CANVAS_WIDTH,
    CANVAS_HEIGHT,
    SUPPORTED_CERT_LANGS,
    MIN_NAME_LEN,
    MAX_NAME_LEN,
    validateAndSanitizeName,
    fitTextToWidth,
    renderCertificateToCanvas,
    generateAndDownload,
    openModal,
    closeModal,
    init,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TPT.certificate;
  }
})(typeof window !== 'undefined' ? window : globalThis);
