import React, { useState } from 'react';
import { CheckCircle2, Download, ExternalLink, RefreshCw, ShieldCheck, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const FooterInstallOption: React.FC = () => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isInIframe,
    swReady,
    cachedCount,
    isSyncingOffline,
    offlineStatus,
    install,
    prepareFullOffline,
  } = usePWAInstall();

  const [showModal, setShowModal] = useState(false);

  // Suppress install prompt when already running inside the installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowModal(true);
    void prepareFullOffline();
  };

  return (
    <>
      <button
        id="footer-download-app-btn"
        type="button"
        onClick={handleTrigger}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-neutral-700/90 bg-neutral-900/90 hover:bg-neutral-800 hover:border-emerald-500/60 text-[11px] font-mono text-neutral-200 hover:text-emerald-300 transition-colors cursor-pointer shrink-0"
        title="Install Solvexis Smart Station app for full offline use"
      >
        <Download className="w-3 h-3 text-emerald-400" />
        <span>Download App</span>
        <span className="text-neutral-500">·</span>
        <span className="text-[10px] text-emerald-400/90">Offline</span>
      </button>

      {showModal && (
        <div
          id="pwa-install-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-md rounded-xl bg-[#181C23] border border-neutral-700 text-neutral-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h3 id="pwa-install-modal-title" className="font-display font-bold text-sm text-white">
                    Download Solvexis Smart Station
                  </h3>
                  <p className="text-[11px] font-mono text-neutral-400">
                    Full Website · Offline Mode Ready
                  </p>
                </div>
              </div>
              <button
                id="pwa-install-modal-close"
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close download modal"
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Offline readiness summary */}
              <div className="p-3.5 rounded-lg bg-neutral-900/90 border border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-neutral-200">
                    {offlineStatus.stage === 'ready' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    Offline Cache Status
                  </span>
                  <span className="font-mono text-[11px] text-emerald-400">
                    {swReady ? `${Math.max(cachedCount, 1)} files cached` : 'Preparing...'}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  Includes all 9 sections, the 3D Corridor simulation, Interactive Lab physics modules, circuit schematics, and the technical specification PDF for offline use without internet.
                </p>
                <button
                  id="pwa-sync-offline-btn"
                  type="button"
                  onClick={() => void prepareFullOffline()}
                  disabled={isSyncingOffline}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-[11px] font-mono text-neutral-200 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3 h-3 text-emerald-400 ${isSyncingOffline ? 'animate-spin' : ''}`} />
                  <span>{isSyncingOffline ? 'Syncing offline bundle...' : 'Verify & Sync Offline Files'}</span>
                </button>
              </div>

              {/* Platform-specific install steps */}
              {isInstallable ? (
                <button
                  id="pwa-native-install-btn"
                  type="button"
                  onClick={() => void install()}
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-mono font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Offline App Now</span>
                </button>
              ) : isIOS ? (
                <div className="p-3.5 rounded-lg bg-neutral-900/70 border border-neutral-800 space-y-1.5 text-[11px] text-neutral-300">
                  <div className="font-mono font-semibold text-white">Install on iPhone / iPad (Safari):</div>
                  <p>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</p>
                  <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                  <p className="text-neutral-400 pt-1">Once added, open the Solvexis icon anytime—even in Airplane Mode.</p>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-neutral-900/70 border border-neutral-800 space-y-2 text-[11px] text-neutral-300">
                  <div className="font-mono font-semibold text-white">How to Install as an Offline App:</div>
                  <p>
                    1. Click the <strong>Install App</strong> icon in your browser&apos;s address bar (or open Browser Menu → <strong>Install Solvexis Smart Station</strong>).
                  </p>
                  <p className="text-neutral-400">
                    Once installed, opening the app launches the complete Solvexis Smart Station website offline.
                  </p>
                  {isInIframe && typeof window !== 'undefined' && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-mono font-semibold transition-colors"
                    >
                      <span>Open Full Tab to Install</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-1 text-[10px] font-mono text-neutral-500">
                <span className="inline-flex items-center gap-1">
                  <WifiOff className="w-3 h-3" />
                  Works offline after download
                </span>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="text-neutral-300 hover:text-white underline cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
