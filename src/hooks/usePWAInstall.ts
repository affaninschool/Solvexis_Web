import { useCallback, useEffect, useState } from 'react';
import {
  CORE_OFFLINE_ASSETS,
  countCachedEntries,
  summarizeOfflineStatus,
  warmFullWebsiteOfflineCache,
} from '../utils/offlineCache';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export function usePWAInstall() {
  const isOnline = useOnlineStatus();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [swReady, setSwReady] = useState(false);
  const [cachedCount, setCachedCount] = useState(0);
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);

  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;

  const refreshCacheStatus = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const count = await countCachedEntries().catch(() => 0);
    setCachedCount(count);
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      setSwReady(true);
    }
  }, []);

  const prepareFullOffline = useCallback(async () => {
    setIsSyncingOffline(true);
    try {
      const result = await warmFullWebsiteOfflineCache();
      setSwReady(result.swReady);
      setCachedCount(result.cachedCount);
      return result;
    } finally {
      setIsSyncingOffline(false);
    }
  }, []);

  useEffect(() => {
    const standaloneMatch =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standaloneMatch);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const handleOfflineReady = () => {
      setSwReady(true);
      void refreshCacheStatus();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('solvexis:offline-ready', handleOfflineReady);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then(() => {
          setSwReady(true);
          return refreshCacheStatus();
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('solvexis:offline-ready', handleOfflineReady);
    };
  }, [refreshCacheStatus]);

  const install = async (): Promise<boolean> => {
    void prepareFullOffline();
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  const offlineStatus = summarizeOfflineStatus({
    swSupported,
    swReady,
    cachedCount,
    totalCoreCount: CORE_OFFLINE_ASSETS.length,
    isInstalled,
    isOnline,
  });

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    isInIframe,
    isOnline,
    swReady,
    cachedCount,
    isSyncingOffline,
    offlineStatus,
    install,
    prepareFullOffline,
  };
}
