import { webcrypto } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createBrowserContext } from './vm-env.js';

function loadTelemetryContext({ sendBeacon, fetchImpl, onLine = true } = {}) {
  const ctxEnv = createBrowserContext(['js/progress.js', 'js/telemetry.js'], {
    crypto: webcrypto,
    Blob,
    TextEncoder,
    location: { hostname: 'localhost', protocol: 'http:' },
    fetch: fetchImpl || vi.fn(async () => ({ ok: true })),
  });
  ctxEnv.windowObj.navigator.onLine = onLine;
  if (sendBeacon !== undefined) {
    ctxEnv.windowObj.navigator.sendBeacon = sendBeacon;
  }
  return ctxEnv;
}

describe('js/telemetry.js — envio fire-and-forget e debounce', () => {
  it('envia evento via navigator.sendBeacon com anon_id válido e meta na allowlist', async () => {
    const sent = [];
    const sendBeacon = vi.fn((url, data) => {
      sent.push({ url, data });
      return true;
    });
    const fetchMock = vi.fn(async () => ({ ok: true }));

    const { windowObj } = loadTelemetryContext({ sendBeacon, fetchImpl: fetchMock });
    const telemetry = windowObj.TPT.telemetry;

    const ok = telemetry.trackEvent(
      'tab_view',
      { tab: 'aulas', lang: 'pt', extra_secret: 'ignore-me' },
      { now: 1000 }
    );
    expect(ok).toBe(true);
    expect(sendBeacon).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sent[0].url).toBe('/api/metrics');
    expect(typeof sent[0].data).toBe('string');

    const payload = JSON.parse(sent[0].data);
    expect(payload.event_type).toBe('tab_view');
    expect(payload.anon_id).toMatch(/^usr_[a-f0-9]{8,16}$/);
    expect(payload.meta).toEqual({ tab: 'aulas', lang: 'pt' });
  });

  it('usa fallback fetch com keepalive: true quando sendBeacon não existe ou retorna false', async () => {
    const fetchCalls = [];
    const fetchMock = vi.fn(async (url, opts) => {
      fetchCalls.push({ url, opts });
      return { ok: true };
    });

    const { windowObj } = loadTelemetryContext({
      sendBeacon: () => false,
      fetchImpl: fetchMock,
    });
    const telemetry = windowObj.TPT.telemetry;

    const ok = telemetry.trackEvent(
      'playground_run',
      { success: false, error_type: 'SyntaxError', code: 'print(1', lang: 'es' },
      { now: 2000 }
    );
    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchCalls[0].url).toBe('/api/metrics');
    expect(fetchCalls[0].opts.keepalive).toBe(true);
    expect(fetchCalls[0].opts.credentials).toBe('omit');

    const body = JSON.parse(fetchCalls[0].opts.body);
    expect(body.meta).toEqual({ success: false, error_type: 'SyntaxError', lang: 'es' });
    expect(body.meta.code).toBeUndefined();
  });

  it('aplica debounce por alvo no cliente e libera após a janela expirar', () => {
    const sendBeacon = vi.fn(() => true);
    const { windowObj } = loadTelemetryContext({ sendBeacon });
    const telemetry = windowObj.TPT.telemetry;

    expect(
      telemetry.trackEvent(
        'lesson_completed',
        { track: 'python', lesson_id: 'aula-1', lang: 'pt' },
        { now: 10000 }
      )
    ).toBe(true);

    // Clique repetido na mesma aula dentro de 5000ms é ignorado
    expect(
      telemetry.trackEvent(
        'lesson_completed',
        { track: 'python', lesson_id: 'aula-1', lang: 'pt' },
        { now: 12000 }
      )
    ).toBe(false);

    // Outra aula distinta dispara normalmente
    expect(
      telemetry.trackEvent(
        'lesson_completed',
        { track: 'python', lesson_id: 'aula-2', lang: 'pt' },
        { now: 12500 }
      )
    ).toBe(true);

    // Após 5000ms, aula-1 volta a disparar
    expect(
      telemetry.trackEvent(
        'lesson_completed',
        { track: 'python', lesson_id: 'aula-1', lang: 'pt' },
        { now: 16000 }
      )
    ).toBe(true);

    expect(sendBeacon).toHaveBeenCalledTimes(3);
  });

  it('ignora falhas silenciosamente (offline, throw no sendBeacon, rejeição no fetch) e bloqueia eventos inválidos', async () => {
    const { windowObj: offlineWin } = loadTelemetryContext({
      sendBeacon: vi.fn(() => true),
      onLine: false,
    });
    expect(
      offlineWin.TPT.telemetry.trackEvent('tab_view', { tab: 'inicio' }, { now: 1000 })
    ).toBe(false);

    const { windowObj: errWin } = loadTelemetryContext({
      sendBeacon: () => {
        throw new Error('Beacon blocked');
      },
      fetchImpl: () => Promise.reject(new Error('Network down')),
    });
    expect(() =>
      errWin.TPT.telemetry.trackEvent(
        'certificate_issued',
        { track: 'python', lang: 'en', name: 'Never Send Name' },
        { now: 1000 }
      )
    ).not.toThrow();

    // Evento fora da allowlist e meta inválida retornam false sem erro
    expect(errWin.TPT.telemetry.trackEvent('hacked_event', {}, { now: 2000 })).toBe(false);
    expect(errWin.TPT.telemetry.sanitizeMeta('certificate_issued', { track: 'python' })).toBeNull();
  });

  it('respeita sobrescrita TPT_API_BASE_URL quando configurada', () => {
    const ctxEnv = loadTelemetryContext();
    ctxEnv.windowObj.TPT_API_BASE_URL = 'https://custom-api.example.com/';
    expect(ctxEnv.windowObj.TPT.telemetry.getEndpointUrl()).toBe(
      'https://custom-api.example.com/api/metrics'
    );
  });
});
