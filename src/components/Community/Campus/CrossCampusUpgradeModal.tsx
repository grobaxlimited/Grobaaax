import React from 'react';
import { Sparkles, X, Globe, Crown, CheckCircle2, Building2 } from 'lucide-react';
import { useApp } from '../../../context/AppContext';

interface CrossCampusUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  homeInstitution: string;
}

export const CrossCampusUpgradeModal: React.FC<CrossCampusUpgradeModalProps> = ({
  isOpen,
  onClose,
  homeInstitution,
}) => {
  const { openWalletModal } = useApp();

  if (!isOpen) return null;

  const handleUpgrade = () => {
    onClose();
    openWalletModal('upgrade');
  };

  return (
    <div
      id="cross-campus-upgrade-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cross-campus-modal-title"
      className="gbx-modal-backdrop animate-in fade-in duration-200 overflow-y-auto"
    >
      <div
        id="cross-campus-upgrade-modal-card"
        className="relative w-full max-w-md overflow-hidden rounded-2xl bg-[#0F2761] border border-blue-800/70 text-white shadow-2xl p-4 sm:p-6 space-y-4 animate-in zoom-in-95 duration-200 my-auto"
      >
        {/* Top Header Row with Close Button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#F5B71A]">
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span>Premium &amp; VIP Exclusive</span>
          </div>

          <button
            id="cross-campus-modal-close-btn"
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Hero Visual Icon */}
        <div className="flex items-center justify-center pt-1">
          <div className="relative w-14 h-14 rounded-2xl bg-white/10 border border-[#F5B71A]/35 flex items-center justify-center">
            <Globe className="w-7 h-7 text-[#F5B71A]" />
          </div>
        </div>

        {/* Title & Description */}
        <div className="text-center space-y-1.5">
          <h3 id="cross-campus-modal-title" className="text-base sm:text-lg font-bold text-white tracking-tight">
            Connect Across Other Campuses
          </h3>
          <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed max-w-sm mx-auto">
            Free scholar accounts browse peers in their home school (
            <span className="text-[#F5B71A] font-semibold">{homeInstitution || 'your registered institution'}</span>
            ). Upgrade to connect with scholars nationwide.
          </p>
        </div>

        {/* Benefits Checklist */}
        <div className="space-y-2 p-3.5 rounded-xl bg-white/5 border border-white/15">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#F5B71A]">
            Included with Premium &amp; VIP:
          </div>

          <div className="flex items-start gap-2.5 text-xs text-slate-100">
            <CheckCircle2 className="w-4 h-4 text-[#F5B71A] shrink-0 mt-0.5" />
            <span>
              Browse <strong>250+ Nigerian universities, polytechnics, and colleges</strong>.
            </span>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-slate-100">
            <CheckCircle2 className="w-4 h-4 text-[#F5B71A] shrink-0 mt-0.5" />
            <span>
              Explore faculties and academic departments across selected institutions.
            </span>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-slate-100">
            <CheckCircle2 className="w-4 h-4 text-[#F5B71A] shrink-0 mt-0.5" />
            <span>
              Send direct <strong>WhatsApp connection requests</strong> to cross-campus scholars.
            </span>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-slate-100">
            <CheckCircle2 className="w-4 h-4 text-[#F5B71A] shrink-0 mt-0.5" />
            <span>
              Unlock the <strong>Verified Scholar Blue Badge</strong> on your profile.
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-1">
          <button
            id="cross-campus-upgrade-btn"
            type="button"
            onClick={handleUpgrade}
            className="gbx-btn-gold w-full py-2.5 px-4 text-xs sm:text-sm cursor-pointer"
          >
            <Crown className="w-4 h-4 text-slate-950" />
            <span>Upgrade to Premium / VIP</span>
          </button>

          <button
            id="cross-campus-cancel-btn"
            type="button"
            onClick={onClose}
            className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-blue-200 hover:text-white transition-colors text-center cursor-pointer"
          >
            Stay on My Campus ({homeInstitution})
          </button>
        </div>
      </div>
    </div>
  );
};
