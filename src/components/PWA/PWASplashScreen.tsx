import React, { useEffect, useState } from 'react';

interface PWASplashScreenProps {
  onFinish?: () => void;
  minDurationMs?: number;
}

export const PWASplashScreen: React.FC<PWASplashScreenProps> = ({
  onFinish,
  minDurationMs = 0,
}) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    // Only show splash if running as standalone PWA
    const isStandaloneMedia =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches;
    const isNavigatorStandalone =
      (window.navigator as unknown as { standalone?: boolean })?.standalone === true;

    if (!isStandaloneMedia && !isNavigatorStandalone) {
      setIsVisible(false);
      if (onFinish) onFinish();
      return;
    }

    const timer = setTimeout(() => {
      setIsVisible(false);
      if (onFinish) onFinish();
    }, minDurationMs || 800);

    return () => clearTimeout(timer);
  }, [minDurationMs, onFinish]);

  if (!isVisible) return null;

  return (
    <div
      id="pwa-splash-screen"
      className="fixed inset-0 z-[99999] bg-[#050B18] flex flex-col items-center justify-center p-6 text-white transition-opacity duration-300"
    >
      <div className="flex flex-col items-center gap-3.5">
        <img
          src="/pwa-192x192.png"
          alt="Grobaax"
          className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl shadow-2xl border-2 border-[#0F2761] object-cover"
        />
        <div className="text-center">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">Grobaax</h1>
          <p className="text-xs text-blue-400 font-semibold mt-0.5">
            Scholar Arena &amp; Academic Network
          </p>
        </div>
      </div>
    </div>
  );
};
