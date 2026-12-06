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
  const STORAGE_TERMS_KEY = 'tpt_terms_acceptance_log';
  const TERMS_VERSION = '1.0';
  const MAX_TERMS_RECORDS = 50;

  // Apenas letras latinas (ASCII + acentos), espaços, hífen e apóstrofo
  const CONTROL_CHARS_RE = /[\x00-\x1F\x7F]/;
  const VALID_NAME_RE =
    /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u1E00-\u1EFF'’\- ]+$/;
  const LETTER_CHAR_RE = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u1E00-\u1EFF]/g;
  const TRACK_SLUG_RE = /^[a-z][a-z0-9_-]{0,31}$/;

  const LOCALE_MAP = {
    pt: 'pt-BR',
    es: 'es-ES',
    en: 'en-US',
  };

  let activeTrack = 'python';
  let lastTriggerEl = null;
  let initialized = false;
  let issuanceCounter = 0;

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

  function normalizeLocaleCode(raw) {
    const cleaned = String(raw || '').trim().toLowerCase();
    return SUPPORTED_CERT_LANGS.includes(cleaned) ? cleaned : 'pt';
  }

  function normalizeCertLang(raw) {
    return normalizeLocaleCode(raw);
  }

  function normalizeTrack(raw) {
    const cleaned = String(raw || 'python').trim().toLowerCase();
    return TRACK_SLUG_RE.test(cleaned) ? cleaned : 'python';
  }

  function notify(msg) {
    if (typeof TPT.showToast === 'function') TPT.showToast(msg);
  }

  function getTrackLessons(track) {
    const t = normalizeTrack(track);
    if (t === 'python') {
      return Array.isArray(root.TPT_LESSONS) ? root.TPT_LESSONS : [];
    }
    const extra = root.TPT_EXTRA_LESSONS && root.TPT_EXTRA_LESSONS[t];
    return Array.isArray(extra) ? extra : [];
  }

  function isTrackComplete(track) {
    const t = normalizeTrack(track);
    const lessons = getTrackLessons(t);
    if (!lessons.length || !TPT.progress || typeof TPT.progress.getTrackStats !== 'function') {
      return false;
    }
    const stats = TPT.progress.getTrackStats(
      lessons.map((l) => l.id),
      t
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

  const TRACK_META = {
    python: { key: 'certificate.canvas.trackPython', defaultHours: 6 },
    logic: { key: 'certificate.canvas.trackLogic', defaultHours: 4 },
    html_css: { key: 'certificate.canvas.trackHtmlCss', defaultHours: 8 },
  };

  function drawPlatformLogo(ctx, x, y, size) {
    ctx.save();

    const radius = size * 0.3;
    ctx.fillStyle = '#15203B';
    drawRoundedRect(ctx, x, y, size, size, radius);
    ctx.fill();

    ctx.strokeStyle = '#2A3B63';
    ctx.lineWidth = Math.max(2, size * 0.035);
    ctx.stroke();

    // ">" em amarelo ouro com pontas arredondadas
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = size * 0.11;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + size * 0.28, y + size * 0.32);
    ctx.lineTo(x + size * 0.48, y + size * 0.49);
    ctx.lineTo(x + size * 0.28, y + size * 0.66);
    ctx.stroke();

    // "_" em turquesa/menta com brilho leve
    ctx.shadowColor = 'rgba(94, 234, 212, 0.55)';
    ctx.shadowBlur = size * 0.14;
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = size * 0.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + size * 0.53, y + size * 0.67);
    ctx.lineTo(x + size * 0.74, y + size * 0.67);
    ctx.stroke();

    ctx.restore();
  }

  function drawBackgroundDecor(ctx, W, H) {
    // Base off-white suave
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, W, H);

    // Brilho radial sutil no canto superior esquerdo (azul/menta)
    const glowTL = ctx.createRadialGradient(140, 120, 20, 140, 120, 520);
    glowTL.addColorStop(0, 'rgba(94, 234, 212, 0.12)');
    glowTL.addColorStop(0.5, 'rgba(25, 61, 208, 0.05)');
    glowTL.addColorStop(1, 'rgba(248, 250, 252, 0)');
    ctx.fillStyle = glowTL;
    ctx.fillRect(0, 0, W, H);

    // Brilho radial sutil no canto inferior direito (amarelo ouro + azul)
    const glowBR = ctx.createRadialGradient(W - 140, H - 120, 20, W - 140, H - 120, 560);
    glowBR.addColorStop(0, 'rgba(250, 204, 21, 0.11)');
    glowBR.addColorStop(0.55, 'rgba(21, 32, 59, 0.04)');
    glowBR.addColorStop(1, 'rgba(248, 250, 252, 0)');
    ctx.fillStyle = glowBR;
    ctx.fillRect(0, 0, W, H);

    // Grid pontilhado bem leve (estilo blueprint/tech)
    ctx.fillStyle = 'rgba(100, 116, 139, 0.14)';
    const step = 36;
    for (let gx = 72; gx < W - 72; gx += step) {
      for (let gy = 72; gy < H - 72; gy += step) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Marca d'água bem discreta do símbolo ">_" no fundo
    ctx.save();
    ctx.globalAlpha = 0.04;
    ctx.strokeStyle = '#15203B';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(W - 430, H / 2 - 140);
    ctx.lineTo(W - 290, H / 2 - 20);
    ctx.lineTo(W - 430, H / 2 + 100);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W - 260, H / 2 + 105);
    ctx.lineTo(W - 120, H / 2 + 105);
    ctx.stroke();
    ctx.restore();

    // Faixas superior e inferior com paleta do projeto
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, '#15203B');
    grad.addColorStop(0.55, '#193DD0');
    grad.addColorStop(1, '#0EA5E9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 18);
    ctx.fillRect(0, H - 18, W, 18);

    // Moldura interna limpa
    ctx.strokeStyle = 'rgba(21, 32, 59, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 52, W - 104, H - 104);

    // Cantoneiras geométricas nos 4 cantos (toque de acabamento)
    const c = 28;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#15203B';
    ctx.beginPath();
    ctx.moveTo(52, 52 + c);
    ctx.lineTo(52, 52);
    ctx.lineTo(52 + c, 52);
    ctx.moveTo(W - 52 - c, 52);
    ctx.lineTo(W - 52, 52);
    ctx.lineTo(W - 52, 52 + c);
    ctx.moveTo(52, H - 52 - c);
    ctx.lineTo(52, H - 52);
    ctx.lineTo(52 + c, H - 52);
    ctx.moveTo(W - 52 - c, H - 52);
    ctx.lineTo(W - 52, H - 52);
    ctx.lineTo(W - 52, H - 52 - c);
    ctx.stroke();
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
    const trackMeta = TRACK_META[track] || TRACK_META.python;
    const estimatedHours =
      Number(opts.estimatedHours) > 0 ? Number(opts.estimatedHours) : trackMeta.defaultHours;
    const formattedDate = formatCompletionDate(opts.completionDate, certLang);
    const uiFont = 'system-ui, -apple-system, sans-serif';

    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    const W = CANVAS_WIDTH;
    const H = CANVAS_HEIGHT;

    // 1. Fundo + elementos de design sutis
    drawBackgroundDecor(ctx, W, H);

    // 2. Logo oficial + Nome da plataforma centralizados
    const logoSize = 62;
    ctx.font = `700 32px ${uiFont}`;
    const brandText = tLang(certLang, 'certificate.canvas.brand');
    const brandWidth = ctx.measureText(brandText).width;
    const totalHeaderWidth = logoSize + 18 + brandWidth;
    const startX = (W - totalHeaderWidth) / 2;

    drawPlatformLogo(ctx, startX, 102, logoSize);

    ctx.fillStyle = '#15203B';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(brandText, startX + logoSize + 18, 102 + logoSize / 2 + 1);

    // 3. Badge superior
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = `600 17px ${uiFont}`;
    ctx.fillText(tLang(certLang, 'certificate.canvas.badge'), W / 2, 198);

    // 4. Título principal
    const headingFit = fitTextToWidth(
      ctx,
      tLang(certLang, 'certificate.canvas.heading'),
      W - 160,
      46,
      30,
      '800',
      uiFont
    );
    ctx.fillStyle = '#193DD0';
    ctx.font = `800 ${headingFit.fontSize}px ${uiFont}`;
    ctx.fillText(headingFit.text, W / 2, 286);

    // 5. Texto introdutório
    ctx.fillStyle = '#475569';
    ctx.font = `400 28px ${uiFont}`;
    ctx.fillText(tLang(certLang, 'certificate.canvas.certifiesThat'), W / 2, 372);

    // 6. Nome do aluno (ajusta fonte e trunca automaticamente)
    const nameFit = fitTextToWidth(
      ctx,
      nameCheck.value,
      W - 260,
      72,
      36,
      '800',
      uiFont
    );
    ctx.fillStyle = '#0F172A';
    ctx.font = `800 ${nameFit.fontSize}px ${uiFont}`;
    ctx.fillText(nameFit.text, W / 2, 466);

    // Linha decorativa sob o nome (usando amarelo ouro + menta do logo)
    const lineGrad = ctx.createLinearGradient(W / 2 - 280, 0, W / 2 + 280, 0);
    lineGrad.addColorStop(0, 'transparent');
    lineGrad.addColorStop(0.35, '#FACC15');
    lineGrad.addColorStop(0.65, '#5EEAD4');
    lineGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = lineGrad;
    ctx.fillRect(W / 2 - 280, 518, 560, 4);

    // 7. Descrição + Pill da Trilha
    ctx.fillStyle = '#475569';
    ctx.font = `400 28px ${uiFont}`;
    ctx.fillText(tLang(certLang, 'certificate.canvas.completedIntro'), W / 2, 592);

    const trackTitle = tLang(certLang, trackMeta.key);
    const trackFit = fitTextToWidth(ctx, trackTitle, W - 260, 34, 22, '700', uiFont);
    ctx.font = `700 ${trackFit.fontSize}px ${uiFont}`;
    const trackWidth = ctx.measureText(trackFit.text).width + 88;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, W / 2 - trackWidth / 2, 636, trackWidth, 74, 16);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#15203B';
    ctx.fillText(trackFit.text, W / 2, 674);

    // Carga horária
    const hoursLabel = tLang(certLang, 'certificate.canvas.hoursLabel');
    const hoursValue = tLang(certLang, 'certificate.canvas.hoursValue', {
      hours: estimatedHours,
    });
    ctx.fillStyle = '#64748B';
    ctx.font = `500 22px ${uiFont}`;
    ctx.fillText(`${hoursLabel} ${hoursValue}`, W / 2, 756);

    // 8. Rodapé: Data à esquerda, Assinatura à direita
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 22px ${uiFont}`;
    ctx.fillText(
      `${tLang(certLang, 'certificate.canvas.dateLabel')} ${formattedDate}`,
      130,
      932
    );

    ctx.fillStyle = '#64748B';
    ctx.font = '400 18px monospace';
    ctx.fillText('tecnologia-para-todos.lucascomercialk.workers.dev', 130, 970);

    ctx.textAlign = 'center';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W - 470, 912);
    ctx.lineTo(W - 130, 912);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 24px ${uiFont}`;
    ctx.fillText(tLang(certLang, 'certificate.canvas.signatureName'), W - 300, 947);

    ctx.fillStyle = '#64748B';
    ctx.font = `400 18px ${uiFont}`;
    ctx.fillText(tLang(certLang, 'certificate.canvas.signatureRole'), W - 300, 978);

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

  function buildIssuanceId() {
    issuanceCounter += 1;
    let randHex = '';
    try {
      const cryptoApi = root && root.crypto;
      if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
        const bytes = new Uint8Array(4);
        cryptoApi.getRandomValues(bytes);
        randHex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) {}
    if (!randHex) {
      randHex = issuanceCounter.toString(36).padStart(4, '0');
    }
    return `iss_${Date.now().toString(36)}_${randHex}`;
  }

  function sanitizeAcceptanceRecord(item) {
    if (!item || typeof item !== 'object') return null;
    return {
      issuanceId: String(item.issuanceId || ''),
      anonId: item.anonId ? String(item.anonId) : null,
      track: normalizeTrack(item.track),
      lang: normalizeLocaleCode(item.lang),
      termsVersion: String(item.termsVersion || TERMS_VERSION),
      accepted: Boolean(item.accepted),
      acceptedAt: String(item.acceptedAt || ''),
    };
  }

  function getTermsAcceptances(trackFilter) {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(STORAGE_TERMS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const records = parsed.map(sanitizeAcceptanceRecord).filter(Boolean);
      if (!trackFilter) return records;
      const target = normalizeTrack(trackFilter);
      return records.filter((item) => item.track === target);
    } catch (_) {
      return [];
    }
  }

  function recordTermsAcceptance(details) {
    const info = details || {};
    const anonId =
      TPT.progress && typeof TPT.progress.getAnonId === 'function'
        ? TPT.progress.getAnonId()
        : null;
    const record = {
      issuanceId: buildIssuanceId(),
      anonId: anonId || null,
      track: normalizeTrack(info.track),
      lang: normalizeLocaleCode(info.lang),
      termsVersion: TERMS_VERSION,
      accepted: true,
      acceptedAt: info.acceptedAt || new Date().toISOString(),
    };
    try {
      if (typeof localStorage !== 'undefined') {
        const list = getTermsAcceptances();
        list.push(record);
        const trimmed =
          list.length > MAX_TERMS_RECORDS ? list.slice(list.length - MAX_TERMS_RECORDS) : list;
        localStorage.setItem(STORAGE_TERMS_KEY, JSON.stringify(trimmed));
      }
    } catch (_) {}
    return record;
  }

  function generateAndDownload(options) {
    const opts = options || {};
    const track = normalizeTrack(opts.track || activeTrack);
    const langCode = normalizeLocaleCode(opts.lang);

    if (!opts.skipCompletionCheck && !isTrackComplete(track)) {
      notify(t('certificate.lockedToast'));
      return { ok: false, reason: 'locked' };
    }

    const nameCheck = validateAndSanitizeName(opts.studentName);
    if (!nameCheck.ok) {
      return { ok: false, reason: 'validation', errorKey: nameCheck.errorKey };
    }

    if (opts.termsAccepted !== true) {
      return { ok: false, reason: 'terms', errorKey: 'certificate.errors.termsRequired' };
    }

    const canvas =
      opts.canvas ||
      (typeof document !== 'undefined' ? document.getElementById('cert-canvas') : null) ||
      (typeof document !== 'undefined' && typeof document.createElement === 'function'
        ? document.createElement('canvas')
        : null);

    const lessons = getTrackLessons(track);
    const lessonsCount = lessons.length || 3;
    const defaultTrackHours =
      track === 'python'
        ? lessonsCount * 2
        : (TRACK_META[track] && TRACK_META[track].defaultHours) || 6;
    const estimatedHours =
      Number(opts.estimatedHours) > 0 ? Number(opts.estimatedHours) : defaultTrackHours;

    try {
      renderCertificateToCanvas(canvas, {
        studentName: nameCheck.value,
        track,
        lang: langCode,
        estimatedHours,
        completionDate: opts.completionDate || new Date(),
      });
      const dataUrl = canvas.toDataURL('image/png');
      const filename = `certificado-${track}-tecnologia-para-todos.png`;
      triggerPngDownload(dataUrl, filename);

      const termsAcceptance = recordTermsAcceptance({
        track,
        lang: langCode,
      });

      if (TPT.telemetry && typeof TPT.telemetry.trackEvent === 'function') {
        TPT.telemetry.trackEvent('certificate_issued', {
          track,
          lang: langCode,
        });
      }

      return {
        ok: true,
        dataUrl,
        filename,
        studentName: nameCheck.value,
        lang: langCode,
        track,
        termsAcceptance,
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

  function updatePreview() {
    if (typeof document === 'undefined') return;
    const canvas = document.getElementById('cert-canvas');
    const form = document.getElementById('cert-form');
    const nameInput = document.getElementById('cert-student-name');
    if (!canvas || !form) return;

    const selectedLangEl = form.querySelector('input[name="cert-lang"]:checked');
    const certLang = normalizeCertLang(selectedLangEl ? selectedLangEl.value : 'pt');
    const rawName = nameInput ? nameInput.value : '';
    const check = validateAndSanitizeName(rawName);
    const previewName = check.ok
      ? check.value
      : tLang(certLang, 'certificate.canvas.previewFallbackName');
    const lessons = getTrackLessons(activeTrack);
    const defaultTrackHours =
      activeTrack === 'python'
        ? (lessons.length || 3) * 2
        : (TRACK_META[activeTrack] && TRACK_META[activeTrack].defaultHours) || 6;

    try {
      renderCertificateToCanvas(canvas, {
        studentName: previewName,
        track: activeTrack,
        lang: certLang,
        estimatedHours: defaultTrackHours,
        completionDate: new Date(),
      });
    } catch (_) {}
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
    if (nameInput) {
      if (!nameInput.value.trim() && TPT.auth && typeof TPT.auth.getDisplayName === 'function') {
        const accountName = TPT.auth.getDisplayName();
        const check = accountName ? validateAndSanitizeName(accountName) : { ok: false };
        if (check.ok) {
          nameInput.value = check.value;
        }
      }
      updateNameCounter(nameInput.value);
    }

    const termsCheckbox = document.getElementById('cert-accept-terms');
    if (termsCheckbox) termsCheckbox.checked = false;

    modal.hidden = false;
    updatePreview();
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
    const termsCheckbox = document.getElementById('cert-accept-terms');

    if (nameInput) {
      nameInput.addEventListener('input', () => {
        updateNameCounter(nameInput.value);
        showFormError('');
        updatePreview();
      });
    }

    if (termsCheckbox) {
      termsCheckbox.addEventListener('change', () => {
        showFormError('');
      });
    }

    if (form) {
      form.querySelectorAll('input[name="cert-lang"]').forEach((radio) => {
        radio.addEventListener('change', () => updatePreview());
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
        const termsAccepted = Boolean(termsCheckbox && termsCheckbox.checked);

        const result = generateAndDownload({
          studentName: rawName,
          track: activeTrack,
          lang: certLang,
          termsAccepted,
        });

        if (!result.ok) {
          if (result.errorKey) {
            showFormError(t(result.errorKey));
          }
          if (result.reason === 'terms' && termsCheckbox) {
            termsCheckbox.focus();
          } else if (nameInput) {
            nameInput.focus();
          }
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
    STORAGE_TERMS_KEY,
    TERMS_VERSION,
    validateAndSanitizeName,
    fitTextToWidth,
    renderCertificateToCanvas,
    getTermsAcceptances,
    generateAndDownload,
    openModal,
    closeModal,
    init,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TPT.certificate;
  }
})(typeof window !== 'undefined' ? window : globalThis);
