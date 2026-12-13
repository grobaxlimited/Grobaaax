import React from 'react';
import { Sparkles, X, ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';

/**
 * UpgradePromoPopup
 * 
 * Floating modal/pop-up prompt for free/non-subscribed users.
 * Appears dynamically over the active interface in pop-up mode.
 * - Initial appearance: 10 minutes after entering the app for free users.
 * - Re-appearance: 10-minute continuous interval after dismissal.
 * - Disappears immediately when the user subscribes.
 */
export const UpgradePromoPopup: React.FC = () => {
  const {
    isUpgradePromoVisible,
    dismissUpgradePromo,
    isUserSubscribed,
    openWalletModal,
    activeTab,
  } = useApp();

  // ONLY non-subscribed users see the pop-up, controlled by the centralized global active-use timer.
  // Suppressed during live School Dome arena to prevent interrupting or disfiguring competition.
  if (
    isUserSubscribed ||
    !isUpgradePromoVisible ||
    activeTab === 'school_dome' ||
    activeTab === 'school_dome_results'
  ) {
    return null;
  }

  const handleUpgrade = () => {
    dismissUpgradePromo();
    openWalletModal('upgrade');
  };

  return (
    <div
      id="grobax-upgrade-popup-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-popup-title"
      className="gbx-modal-backdrop z-50"
    >
      <div
        id="grobax-upgrade-popup-card"
        className="gbx-modal-panel max-w-sm bg-[#0F2761] dark:bg-slate-900 border border-blue-500/30 text-white p-4 sm:p-6 space-y-3.5"
      >
        {/* Top Header Row with Close Button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              Upgrade
            </span>
            <span className="text-[11px] font-medium text-blue-200/80">
              • Grobaax Scholar
            </span>
          </div>

          <button
            id="btn-close-upgrade-popup"
            onClick={dismissUpgradePromo}
            title="Close"
            aria-label="Close Upgrade Pop-up"
            className="p-1.5 rounded-lg text-blue-200/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pop-up Body Content */}
        <div className="space-y-1.5">
          <h3
            id="upgrade-popup-title"
            className="text-base sm:text-lg font-bold text-white tracking-tight"
          >
            Unlock more with Grobaax.
          </h3>
          <p className="text-xs text-blue-100/85 leading-relaxed">
            Elevate your academic journey with 2x–3x GP multiplier boosts, priority competition arena entry, and full access to Grobaax tools.
          </p>
        </div>

        {/* Action Button Row */}
        <div className="pt-1">
          <button
            id="btn-upgrade-popup-cta"
            onClick={handleUpgrade}
            className="gbx-btn-gold w-full justify-center py-2.5 text-xs sm:text-sm"
          >
            <span>Upgrade Now</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
