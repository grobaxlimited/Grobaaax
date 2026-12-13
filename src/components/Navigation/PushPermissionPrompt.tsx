import React, { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import {
  fetchPublicPushConfig,
  getBrowserPushCapability,
  isPushPromptDismissed,
  markPushPromptDismissed,
  requestPermissionAndRegisterDevice,
} from '../../lib/pushNotifications';

interface PushPermissionPromptProps {
  userId?: string | null;
  enabled: boolean;
}

export const PushPermissionPrompt: React.FC<PushPermissionPromptProps> = ({
  userId,
  enabled,
}) => {
  const [visible, setVisible] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !userId || userId === 'guest') {
      setVisible(false);
      return;
    }
    if (isPushPromptDismissed()) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const cfg = await fetchPublicPushConfig(true);
        if (!cfg || !cfg.vapidPublicKey || !cfg.firebaseConfigReady || cfg.projectMismatch) {
          return;
        }
        const cap = await getBrowserPushCapability(cfg);
        if (cancelled) return;
        if (cap.supported && cap.status === 'ready' && cap.permission === 'default') {
          setVisible(true);
        }
      } catch {}
    }, 2800);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [userId, enabled]);

  if (!visible) return null;

  const handleDismiss = () => {
    markPushPromptDismissed();
    setVisible(false);
  };

  const handleAllow = async () => {
    setIsRequesting(true);
    setErrorMessage(null);
    try {
      const res = await requestPermissionAndRegisterDevice();
      if (res.success) {
        markPushPromptDismissed();
        setVisible(false);
      } else if (res.permission === 'denied') {
        markPushPromptDismissed();
        setVisible(false);
      } else {
        setErrorMessage(res.error || 'Could not enable notifications on this device.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not enable notifications on this device.');
    } finally {
      setIsRequesting(false);
    }
  };

  return (
    <div className="fixed bottom-16 left-2.5 right-2.5 sm:left-auto sm:right-5 sm:bottom-5 z-40 sm:max-w-sm">
      <div className="rounded-xl sm:rounded-2xl bg-slate-900 text-white border border-blue-500/30 shadow-2xl p-2.5 sm:p-4 flex items-start gap-2 sm:gap-3">
        <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center shrink-0 mt-0.5">
          <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-400" />
        </div>
        <div className="flex-1 min-w-0 space-y-1.5 sm:space-y-2">
          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
            <div>
              <h4 className="text-[11px] sm:text-xs font-black tracking-tight text-white">
                Turn on Grobaax Notifications
              </h4>
              <p className="text-[9.5px] sm:text-[11px] text-slate-300 leading-snug sm:leading-relaxed mt-0.5">
                Get alerts for connection requests, messages, School Dome rounds, and competition results even when Grobaax is closed.
              </p>
              {errorMessage && (
                <p className="text-[9.5px] sm:text-[11px] text-amber-300 leading-snug mt-1 font-medium">
                  {errorMessage}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              className="p-1 rounded-lg text-slate-400 hover:text-white transition cursor-pointer shrink-0"
              aria-label="Close notification prompt"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => void handleAllow()}
              disabled={isRequesting}
              className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[10px] sm:text-[11px] font-bold cursor-pointer transition disabled:opacity-50"
            >
              {isRequesting ? 'Enabling...' : 'Allow Notifications'}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              disabled={isRequesting}
              className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] sm:text-[11px] font-bold cursor-pointer transition"
            >
              Not Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
