import React, { useState, useEffect } from 'react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallGuideModal } from './PWAInstallGuideModal';
import { Download, X, Smartphone } from 'lucide-react';

export const PWAInstallBanner: React.FC = () => {
  const {
    isInstallable,
    hasNativePrompt,
    isInstalled,
    isPackagedApp,
    isIOS,
    isAndroid,
    isChrome,
    isDismissed,
    install,
    dismiss,
  } = usePWAInstall();

  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [hasPopped, setHasPopped] = useState(false);

  // Smooth pop-in effect after 1.2s delay
  useEffect(() => {
    const timer = setTimeout(() => {
      setHasPopped(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  // Suppress banner if:
  // - Already running as installed standalone app or packaged APK/iOS app
  // - User clicked "X" (dismissed for current session)
  // - Device is not installable AND has no manual install method worth prompting
  if (isInstalled || isPackagedApp || isDismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    if (hasNativePrompt) {
      const outcome = await install();
      if (!outcome) {
        setIsGuideOpen(true);
      }
    } else {
      setIsGuideOpen(true);
    }
  };

  return (
    <>
      <aside
        id="pwa-install-banner"
        aria-label="Install Grobaax App"
        className={`fixed bottom-3 sm:bottom-5 left-2.5 right-2.5 sm:left-auto sm:right-5 z-40 max-w-sm sm:max-w-md w-auto transition-all duration-500 ease-out ${
          hasPopped ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
        }`}
      >
        <div className="relative overflow-hidden p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 shadow-lg text-slate-900 dark:text-slate-100 flex items-center justify-between gap-2 sm:gap-3">
          {/* Subtle top brand accent line */}
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#0F2761] via-blue-600 to-[#F5B71A]" />

          {/* App Icon + Smartphone Badge & Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="relative shrink-0">
              <img
                src="/pwa-192x192.png"
                alt="Grobaax"
                className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl shadow-xs border border-slate-200/80 dark:border-slate-700/80 object-cover bg-white dark:bg-slate-800"
              />
              <span className="absolute -bottom-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-[#0F2761] dark:bg-blue-600 text-white flex items-center justify-center shadow-xs ring-2 ring-white dark:ring-slate-900">
                <Smartphone className="w-2 h-2 sm:w-2.5 sm:h-2.5" />
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4 className="text-[11px] sm:text-sm font-bold text-slate-900 dark:text-white truncate tracking-tight">
                  Install Grobaax
                </h4>
                <span className="px-1.5 py-0.5 rounded-md text-[8px] sm:text-[9px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/90 dark:text-blue-300 border border-blue-200/90 dark:border-blue-800/80 shrink-0">
                  FREE APP
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight mt-0.5">
                Fast home-screen access &amp; offline arena
              </p>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              onClick={handleInstallClick}
              className="py-1.5 sm:py-2 px-2.5 sm:px-3.5 rounded-xl bg-[#0F2761] hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 active:scale-95 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 shadow-sm transition cursor-pointer select-none"
            >
              <Download className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Install</span>
            </button>

            <button
              onClick={dismiss}
              title="Dismiss"
              aria-label="Dismiss banner"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer select-none"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Manual Instructions Modal for iOS / Safari / unsupported Chromium */}
      <PWAInstallGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        isIOS={isIOS}
        isAndroid={isAndroid}
        isChrome={isChrome}
        onTriggerNativeInstall={hasNativePrompt ? install : undefined}
        hasNativePrompt={hasNativePrompt}
      />
    </>
  );
};
