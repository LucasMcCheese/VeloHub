import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDiagnosticsReport,
  classifyFetchError,
  clearDiagnostics,
  detectCdnLabel,
  filterNetworkEntries,
  formatHttpFailure,
  getDiagnosticsSnapshot,
  ingestIframeDiagMessage,
  parseBrowserLabel,
  recordDiagLog,
  recordNetworkEntry,
  redactText,
  redactUrl,
  updateGameDiagContext,
} from './diagnostics';
import { isValidGameHtml, prepareGameSrcDoc } from './gameHtml';

test('redactUrl and redactText strip credentials, tokens, cookies, sensitive query params, and emails', () => {
  const url =
    'https://alice:hunter2@cdn.example.com/game/index.html?token=secret123&apikey=abc&email=alice@example.com&ok=1#access_token=xyz';
  const safeUrl = redactUrl(url);
  assert.equal(/hunter2|secret123|abc|alice@example\.com|xyz/.test(safeUrl), false, safeUrl);
  assert.ok(safeUrl.includes('ok=1'));
  assert.ok(safeUrl.includes('%5BREDACTED%5D') || safeUrl.includes('[REDACTED]'));

  assert.equal(redactUrl('data:image/png;base64,AAAA123456'), 'data:image/png;[INLINE_OMITTED]');

  const rawText =
    'Authorization: Bearer supersecretjwt Cookie: sid=xyz {"token":"tok999","password":"pw1"} contact bob@school.edu eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signaturepart';
  const safeText = redactText(rawText);
  assert.equal(/supersecretjwt|sid=xyz|tok999|pw1|bob@school\.edu|signaturepart/.test(safeText), false, safeText);
});

test('error classification labels HTTP errors, timeouts, offline, and unknown network/CORS failures accurately', () => {
  assert.equal(formatHttpFailure(403), 'HTTP 403 Forbidden');
  assert.equal(formatHttpFailure(404), 'HTTP 404 Not Found');
  assert.equal(formatHttpFailure(429), 'HTTP 429 Too Many Requests');
  assert.equal(formatHttpFailure(500), 'HTTP 500 Internal Server Error');

  assert.match(classifyFetchError({ name: 'TimeoutError', message: 'timed out' }, true), /timeout/i);
  assert.match(classifyFetchError({ name: 'AbortError', message: 'aborted' }, true), /abort/i);
  assert.match(classifyFetchError(new TypeError('Failed to fetch'), false), /offline/i);
  assert.match(classifyFetchError(new TypeError('Failed to fetch'), true), /unknown/i);
  assert.match(classifyFetchError(new Error('Blocked by CORS policy'), true), /cors/i);

  assert.equal(parseBrowserLabel('Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36'), 'Chrome 131.0.0.0');
  assert.equal(parseBrowserLabel('Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.1.2'), 'Edge 131.0.1.2');
  assert.equal(detectCdnLabel('https://fastly.jsdelivr.net/gh/a/b@main/index.html'), 'Fastly jsDelivr (fastly.jsdelivr.net)');
});

test('diagnostics store filters network events, preserves logs across games, ingests iframe telemetry, and exports redacted report', () => {
  clearDiagnostics();

  updateGameDiagContext({
    gameId: 'g1',
    gameTitle: 'Slope',
    mirrorLabel: '3kh0 (Fastly CDN)',
    mirrorUrl: 'https://fastly.jsdelivr.net/gh/3kh0/3kh0-lite@main/projects/slope/index.html?token=hide-me',
    mirrorMode: 'srcdoc-html',
    loadingStatus: 'loading',
  });

  recordNetworkEntry({
    source: 'host',
    kind: 'fetch',
    method: 'GET',
    url: 'https://cdn.statically.io/gh/test/game/index.html?api_key=leak1',
    status: 403,
    ok: false,
    durationMs: 120,
    failureReason: formatHttpFailure(403),
  });

  recordNetworkEntry({
    source: 'iframe-srcdoc',
    kind: 'img',
    method: 'LOAD',
    url: 'https://cdn.statically.io/gh/test/game/logo.png',
    status: null,
    ok: false,
    durationMs: null,
    failureReason: 'Resource load failed (exact HTTP status/cause hidden by browser)',
  });

  ingestIframeDiagMessage({
    __velohubDiag: true,
    type: 'network',
    kind: 'script',
    method: 'GET',
    url: 'https://cdn.statically.io/gh/test/game/main.js',
    status: 200,
    ok: true,
    durationMs: 55,
  });

  ingestIframeDiagMessage({
    __velohubDiag: true,
    type: 'log',
    level: 'error',
    source: 'iframe-js',
    message: 'ReferenceError: foo is not defined for user@example.com',
  });

  ingestIframeDiagMessage({
    __velohubDiag: true,
    type: 'network',
    kind: 'xhr',
    method: 'GET',
    url: 'media/jump.ogg',
    status: 200,
    ok: true,
    durationMs: 42,
  });

  ingestIframeDiagMessage({
    __velohubDiag: true,
    type: 'log',
    level: 'error',
    source: 'iframe-js',
    message: 'Script error.',
  });

  // Switch to another game without clearing logs
  updateGameDiagContext({
    gameId: 'g2',
    gameTitle: 'OvO',
    loadingStatus: 'ready',
  });
  recordDiagLog('info', 'iframe', 'Loaded OvO');

  const snap = getDiagnosticsSnapshot();
  assert.equal(snap.network.length, 4);
  assert.equal(filterNetworkEntries(snap.network, 'failed').length, 2);
  assert.equal(filterNetworkEntries(snap.network, 'http-errors').length, 1);
  assert.equal(filterNetworkEntries(snap.network, 'assets').length, 2);
  const resolvedJump = snap.network.find((n) => n.url.includes('media/jump.ogg'));
  assert.ok(resolvedJump?.url.startsWith('https://fastly.jsdelivr.net/gh/3kh0/3kh0-lite@main/projects/slope/media/jump.ogg'));
  assert.equal(resolvedJump?.cdn, 'Fastly jsDelivr (fastly.jsdelivr.net)');
  assert.equal(snap.logs.length, 3);
  assert.ok(snap.logs.some((l) => l.message === 'Script error.' && /CORS/i.test(l.detail || '')));
  assert.ok(snap.logs.some((l) => l.gameTitle === 'Slope'));
  assert.ok(snap.logs.some((l) => l.gameTitle === 'OvO'));

  const report = buildDiagnosticsReport(snap);
  assert.equal(/hide-me|leak1|user@example\.com/.test(report), false, 'Report must redact secrets and emails');
  assert.ok(report.includes('"httpErrors": 1'));
  assert.ok(report.includes('Browser security prevents observing cross-origin iframe internals'));

  clearDiagnostics();
  assert.equal(getDiagnosticsSnapshot().network.length, 0);
  assert.equal(getDiagnosticsSnapshot().logs.length, 0);
});

test('prepareGameSrcDoc embeds passive iframe telemetry bridge, ad short-circuits, image fallback, WebGL crossOrigin, and CDN crossorigin', async () => {
  const html = [
    '<html><head><title>Test</title>',
    '<script src="c2runtime.js"></script>',
    '<script src="https://cdn.jsdelivr.net/gh/example/lib@main/a.js"></script>',
    '<script src="https://cdn.statically.io/gh/example/lib@main/b.js"></script>',
    '<script src="https://example.com/c.js"></script>',
    '<script src="https://fastly.jsdelivr.net/gh/example/lib@main/d.js" crossorigin="use-credentials"></script>',
    '</head><body><img src="images/hero.png"><canvas></canvas></body></html>',
  ].join('');
  const prepared = prepareGameSrcDoc(html, 'https://fastly.jsdelivr.net/gh/example/game@main/');
  assert.ok(prepared.includes('__velohubDiag'));
  assert.ok(prepared.includes('resolveDiagUrl'));
  assert.ok(prepared.includes('ensureImgCors'));
  assert.ok(prepared.includes('HTMLImageElement.prototype'));
  assert.ok(prepared.includes('VeloXMLHttpRequest'));
  assert.ok(prepared.includes("window.addEventListener('unhandledrejection'"));
  assert.ok(prepared.includes('console.error = function'));
  assert.ok(prepared.includes('toRawGhFallback'));
  assert.ok(prepared.includes('window.aiptag'));
  assert.ok(prepared.includes('defaultGhBranch()'));
  assert.ok(prepared.includes('Skipped by VeloHub ad shield'));
  assert.ok(prepared.includes('data:text/plain;charset=utf-8,'));
  assert.ok(prepared.includes('vhImgRetried'));
  assert.ok(prepared.includes('<script src="c2runtime.js" crossorigin="anonymous">'));
  assert.ok(prepared.includes('<img src="images/hero.png" crossorigin="anonymous">'));
  assert.ok(prepared.includes('<script src="https://cdn.jsdelivr.net/gh/example/lib@main/a.js" crossorigin="anonymous">'));
  assert.ok(prepared.includes('<script src="https://cdn.statically.io/gh/example/lib@main/b.js" crossorigin="anonymous">'));
  assert.ok(prepared.includes('<script src="https://example.com/c.js">'));
  assert.ok(
    prepared.includes('<script src="https://fastly.jsdelivr.net/gh/example/lib@main/d.js" crossorigin="use-credentials">'),
    'Existing crossorigin attribute must be preserved'
  );

  const safetyMatch = prepared.match(/<script data-velohub-safety[^>]*>([\s\S]*?)<\/script>/);
  assert.ok(safetyMatch, 'Expected injected data-velohub-safety script');
  assert.doesNotThrow(() => new Function(safetyMatch[1]), 'Injected safety script must be valid JavaScript');

  // Verify runtime XHR & fetch fallback when jsDelivr returns 403 (>20MB split Unity chunk)
  await (async () => {
    const diagMessages: Array<Record<string, unknown>> = [];
    const seenXhrUrls: string[] = [];
    class FakeOrigXHR extends EventTarget {
      readyState = 0;
      status = 0;
      statusText = '';
      response: unknown = null;
      responseText = '';
      responseXML = null;
      responseURL = '';
      responseType = '';
      timeout = 0;
      withCredentials = false;
      upload = {};
      #url = '';
      open(_method: string, url: string, _async?: boolean) {
        this.#url = url;
        seenXhrUrls.push(url);
        this.readyState = 1;
      }
      setRequestHeader() {}
      overrideMimeType() {}
      getAllResponseHeaders() { return ''; }
      getResponseHeader() { return null; }
      abort() {}
      send() {
        queueMicrotask(() => {
          this.readyState = 4;
          if (this.#url.startsWith('https://fastly.jsdelivr.net/')) {
            this.status = 403;
            this.statusText = 'Forbidden';
            this.response = new Uint8Array([1, 2]).buffer;
          } else {
            this.status = 200;
            this.statusText = 'OK';
            this.response = new Uint8Array([9, 8, 7, 6]).buffer;
          }
          this.dispatchEvent(new Event('readystatechange'));
          this.dispatchEvent(new Event('load'));
          this.dispatchEvent(new Event('loadend'));
        });
      }
    }

    const fakeDoc = {
      baseURI: 'https://fastly.jsdelivr.net/gh/GalacticNetwork/3kh0-assets@main/drift-hunters/',
      addEventListener() {},
      write() {},
      writeln() {},
    };
    const fakeWindow: Record<string, unknown> = {
      parent: {
        postMessage(msg: Record<string, unknown>) {
          diagMessages.push(msg);
        },
      },
      addEventListener() {},
      fetch: async (input: string | Request) => {
        const u = typeof input === 'string' ? input : input.url;
        if (u.startsWith('https://cdn.statically.io/')) {
          return new Response('Forbidden', { status: 403, statusText: 'Forbidden' });
        }
        return new Response('ok-from-raw', { status: 200, statusText: 'OK' });
      },
      XMLHttpRequest: FakeOrigXHR,
      localStorage: { setItem() {} },
    };

    const runner = new Function(
      'window',
      'document',
      'XMLHttpRequest',
      'HTMLScriptElement',
      'HTMLImageElement',
      'HTMLElement',
      'Element',
      'Node',
      safetyMatch[1]
    );
    runner(
      fakeWindow,
      fakeDoc,
      FakeOrigXHR,
      function () {},
      undefined,
      function () {},
      function () {},
      function () {}
    );

    const WrappedXHR = fakeWindow.XMLHttpRequest as typeof FakeOrigXHR;
    const result = await new Promise<{ status: number; bytes: number }>((resolve) => {
      const xhr = new WrappedXHR();
      xhr.open(
        'GET',
        'https://fastly.jsdelivr.net/gh/GalacticNetwork/3kh0-assets@main/drift-hunters/dh.data.unityweb.000',
        true
      );
      xhr.responseType = 'arraybuffer';
      (xhr as unknown as { onload: () => void }).onload = () => {
        resolve({
          status: xhr.status,
          bytes: (xhr.response as ArrayBuffer).byteLength,
        });
      };
      xhr.send();
    });

    assert.equal(result.status, 200);
    assert.equal(result.bytes, 4);
    assert.deepEqual(seenXhrUrls, [
      'https://fastly.jsdelivr.net/gh/GalacticNetwork/3kh0-assets@main/drift-hunters/dh.data.unityweb.000',
      'https://raw.githubusercontent.com/GalacticNetwork/3kh0-assets/main/drift-hunters/dh.data.unityweb.000',
    ]);

    const wrappedFetch = fakeWindow.fetch as (u: string) => Promise<Response>;
    const fetchRes = await wrappedFetch('https://cdn.statically.io/gh/example/repo@v2/data.bin');
    assert.equal(fetchRes.status, 200);
    assert.equal(await fetchRes.text(), 'ok-from-raw');
    assert.ok(diagMessages.some((m) => m.note === 'Retrying via raw.githubusercontent.com'));
  })();

  const opiumStub =
    '<html><head><link rel="stylesheet" href="/css/footer.css"><title>OvO | Opium</title></head><body><script>new Masonry(".grid");</script></body></html>';
  assert.equal(isValidGameHtml(opiumStub), false, 'Broken Opium Games portal wrapper must be rejected');

  const ccHtml =
    '<html><head><title>Cookie Clicker</title><script src="showads.js"></script><script src="main.js?v=2.031"></script></head><body><div id="javascriptError">DashNet</div></body></html>';
  const ccPrepared = prepareGameSrcDoc(ccHtml, 'https://cdn.jsdelivr.net/gh/3kh0/3kh0-lite@main/projects/cookie-clicker/');
  assert.equal(ccPrepared.includes('showads.js'), false, 'Bait showads.js script should be stripped');
  assert.ok(ccPrepared.includes('data-velohub-compat'), 'Cookie Clicker compat script must be injected');
  assert.ok(
    ccPrepared.indexOf('main.js?v=2.031') < ccPrepared.indexOf('data-velohub-compat'),
    'Compat script must execute after main.js defines Game.ErrorFrame'
  );
  const compatMatch = ccPrepared.match(/<script data-velohub-compat>([\s\S]*?)<\/script>/);
  assert.ok(compatMatch);
  assert.doesNotThrow(() => new Function(compatMatch[1]), 'Cookie Clicker compat script must be valid JavaScript');

  const dodoHtml = [
    '<html><head><base href="https://cdn.jsdelivr.net/gh/bubblfan/ice-dodo/">',
    '<script src="https://cdn.jsdelivr.net/gh/bubblfan/ice-dodo@b950830/js/boot.js"></script>',
    '<script src="https://cdn.jsdelivr.net/gh/genizy/ice-dodo/maps/tut1.js"></script>',
    '</head><body></body></html>',
  ].join('');
  const dodoPrepared = prepareGameSrcDoc(dodoHtml, 'https://cdn.jsdelivr.net/gh/freebuisness/html@main/');
  assert.ok(dodoPrepared.includes('rewriteBlockedCdnUrl'));
  assert.ok(dodoPrepared.includes('<base href="https://cdn.jsdelivr.net/gh/bubblfan/ice-dodo/">'));
  assert.ok(
    dodoPrepared.includes('<script src="https://cdn.jsdelivr.net/gh/bubblfan/ice-dodo@b950830/js/boot.js" crossorigin="anonymous">')
  );
  assert.ok(
    dodoPrepared.includes('<script src="https://cdn.jsdelivr.net/gh/bubblfan/ice-dodo/maps/tut1.js" crossorigin="anonymous">')
  );
});
