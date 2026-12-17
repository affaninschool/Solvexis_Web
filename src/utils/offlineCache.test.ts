import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORE_OFFLINE_ASSETS,
  extractFontUrlsFromCss,
  mergeUniqueAssetUrls,
  summarizeOfflineStatus,
} from './offlineCache.ts';

test('mergeUniqueAssetUrls deduplicates relative, same-origin, and Google Fonts URLs', () => {
  const merged = mergeUniqueAssetUrls(
    ['/', '/favicon.png', '/manifest.webmanifest'],
    [
      'https://solvexis.example.com/assets/index-123.js',
      'https://solvexis.example.com/favicon.png',
      'https://fonts.googleapis.com/css2?family=Space+Grotesk',
      'https://thirdparty-analytics.example.com/script.js',
      '',
    ],
    'https://solvexis.example.com'
  );

  assert.deepEqual(merged, [
    '/',
    '/favicon.png',
    '/manifest.webmanifest',
    '/assets/index-123.js',
    'https://fonts.googleapis.com/css2?family=Space+Grotesk',
  ]);
});

test('extractFontUrlsFromCss parses and deduplicates gstatic font URLs', () => {
  const css = `
    @font-face { src: url(https://fonts.gstatic.com/s/spacegrotesk/v1/abc.woff2) format('woff2'); }
    @font-face { src: url('https://fonts.gstatic.com/s/jetbrainsmono/v2/def.woff2') format('woff2'); }
    @font-face { src: url("https://fonts.gstatic.com/s/spacegrotesk/v1/abc.woff2") format('woff2'); }
  `;
  assert.deepEqual(extractFontUrlsFromCss(css), [
    'https://fonts.gstatic.com/s/spacegrotesk/v1/abc.woff2',
    'https://fonts.gstatic.com/s/jetbrainsmono/v2/def.woff2',
  ]);
});

test('summarizeOfflineStatus reports ready when service worker and core assets are cached', () => {
  const readyOnline = summarizeOfflineStatus({
    swSupported: true,
    swReady: true,
    cachedCount: CORE_OFFLINE_ASSETS.length,
    totalCoreCount: CORE_OFFLINE_ASSETS.length,
    isInstalled: false,
    isOnline: true,
  });

  assert.equal(readyOnline.stage, 'ready');
  assert.equal(readyOnline.coveragePercent, 100);
  assert.match(readyOnline.label, /offline/i);

  const readyOffline = summarizeOfflineStatus({
    swSupported: true,
    swReady: true,
    cachedCount: CORE_OFFLINE_ASSETS.length,
    totalCoreCount: CORE_OFFLINE_ASSETS.length,
    isInstalled: true,
    isOnline: false,
  });

  assert.equal(readyOffline.stage, 'ready');
  assert.match(readyOffline.label, /Running offline/i);
});

test('summarizeOfflineStatus handles unsupported browsers gracefully', () => {
  const unsupported = summarizeOfflineStatus({
    swSupported: false,
    swReady: false,
    cachedCount: 0,
    totalCoreCount: CORE_OFFLINE_ASSETS.length,
    isInstalled: false,
    isOnline: true,
  });

  assert.equal(unsupported.stage, 'unsupported');
  assert.equal(unsupported.coveragePercent, 0);
});
