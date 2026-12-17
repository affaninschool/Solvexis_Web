export const OFFLINE_CACHE_NAME = 'solvexis-offline-core-v1';

export const CORE_OFFLINE_ASSETS: readonly string[] = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.png',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/assets/aistudio/Solvexis_Smart_Eco_Station_eb894e2f.png',
  '/assets/aistudio/SunStride_Smart_Station_-_Technical_Specification_e4cdbc10.pdf',
];

export interface OfflineStatusInput {
  swSupported: boolean;
  swReady: boolean;
  cachedCount: number;
  totalCoreCount: number;
  isInstalled: boolean;
  isOnline: boolean;
}

export interface OfflineStatusSummary {
  stage: 'ready' | 'syncing' | 'partial' | 'unsupported';
  label: string;
  coveragePercent: number;
}

export function mergeUniqueAssetUrls(
  baseUrls: readonly string[],
  discoveredUrls: readonly string[],
  origin?: string
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const pushIfValid = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    if (trimmed.startsWith('/')) {
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        result.push(trimmed);
      }
      return;
    }

    if (trimmed.startsWith('https://fonts.googleapis.com/')) {
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        result.push(trimmed);
      }
      return;
    }

    if (origin && trimmed.startsWith(origin)) {
      const relative = trimmed.slice(origin.length) || '/';
      if (!seen.has(relative)) {
        seen.add(relative);
        result.push(relative);
      }
    }
  };

  baseUrls.forEach(pushIfValid);
  discoveredUrls.forEach(pushIfValid);
  return result;
}

export function extractFontUrlsFromCss(cssText: string): string[] {
  const seen = new Set<string>();
  const regex = /url\((['"]?)(https:\/\/fonts\.gstatic\.com\/[^'")\s]+)\1\)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(cssText)) !== null) {
    const url = match[2];
    if (url && !seen.has(url)) {
      seen.add(url);
    }
  }
  return Array.from(seen);
}

export function summarizeOfflineStatus(input: OfflineStatusInput): OfflineStatusSummary {
  const total = Math.max(1, input.totalCoreCount);
  const ratio = Math.min(1, Math.max(0, input.cachedCount / total));
  const coveragePercent = Math.round(ratio * 100);

  if (!input.swSupported) {
    return {
      stage: 'unsupported',
      label: 'Browser does not support offline Service Workers',
      coveragePercent: 0,
    };
  }

  if (input.swReady && coveragePercent >= 80) {
    return {
      stage: 'ready',
      label: input.isOnline
        ? 'Full website cached for offline use'
        : 'Running offline from local cache',
      coveragePercent,
    };
  }

  if (input.swReady || input.cachedCount > 0) {
    return {
      stage: 'partial',
      label: 'Syncing station assets for offline use',
      coveragePercent,
    };
  }

  return {
    stage: 'syncing',
    label: 'Initializing offline service worker',
    coveragePercent,
  };
}

export function collectActivePageAssetUrls(): string[] {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return [...CORE_OFFLINE_ASSETS];
  }

  const discovered: string[] = [];
  document.querySelectorAll<HTMLScriptElement>('script[src]').forEach((el) => {
    if (el.src) discovered.push(el.src);
  });
  document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]').forEach((el) => {
    if (el.href) discovered.push(el.href);
  });

  return mergeUniqueAssetUrls(CORE_OFFLINE_ASSETS, discovered, window.location.origin);
}

export async function countCachedEntries(): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  const cacheNames = await caches.keys();
  let total = 0;
  for (const name of cacheNames) {
    const cache = await caches.open(name);
    const keys = await cache.keys();
    total += keys.length;
  }
  return total;
}

export async function warmFullWebsiteOfflineCache(): Promise<{
  swReady: boolean;
  cachedCount: number;
}> {
  if (typeof window === 'undefined') {
    return { swReady: false, cachedCount: 0 };
  }

  let swReady = false;
  if ('serviceWorker' in navigator) {
    try {
      await Promise.race([
        navigator.serviceWorker.ready.then(() => {
          swReady = true;
        }),
        new Promise<void>((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {
      swReady = false;
    }
  }

  if ('caches' in window) {
    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const fontsCssCache = await caches.open('google-fonts-cache');
      const fontsFileCache = await caches.open('gstatic-fonts-cache');
      const urls = collectActivePageAssetUrls();
      const fontFileUrls: string[] = [];

      await Promise.allSettled(
        urls.map(async (url) => {
          if (url.startsWith('https://fonts.googleapis.com/')) {
            try {
              const existingCss = await fontsCssCache.match(url);
              const cssRes = existingCss || (await fetch(url));
              if (cssRes.ok) {
                if (!existingCss) {
                  await fontsCssCache.put(url, cssRes.clone());
                }
                const cssText = await cssRes.text();
                fontFileUrls.push(...extractFontUrlsFromCss(cssText));
              }
            } catch {
              // Ignore CORS/offline font CSS failure cleanly
            }
            return;
          }

          const existing = await cache.match(url);
          if (existing) return;
          const res = await fetch(new Request(url, { cache: 'reload' }));
          if (res.ok) {
            await cache.put(url, res);
          }
        })
      );

      if (fontFileUrls.length > 0) {
        await Promise.allSettled(
          Array.from(new Set(fontFileUrls)).map(async (fontUrl) => {
            const existing = await fontsFileCache.match(fontUrl);
            if (existing) return;
            const res = await fetch(new Request(fontUrl, { mode: 'cors' })).catch(() => null);
            if (res && res.ok) {
              await fontsFileCache.put(fontUrl, res);
            }
          })
        );
      }
    } catch {
      // Ignore partial offline warmup errors cleanly
    }
  }

  const cachedCount = await countCachedEntries().catch(() => 0);
  return { swReady, cachedCount };
}
