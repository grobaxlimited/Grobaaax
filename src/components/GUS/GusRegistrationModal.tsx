import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { GusSeason } from '../../types';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  Trophy,
  Calendar,
  AlertCircle,
  Sparkles,
  FileText,
  UserCheck,
} from 'lucide-react';

interface GusRegistrationModalProps {
  season: GusSeason;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const GusRegistrationModal: React.FC<GusRegistrationModalProps> = ({
  season,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { currentUser, registerForGusSeason, userGusRecord } = useApp();
  const [agreedToRules, setAgreedToRules] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const isAlreadyRegistered =
    season.registeredParticipantIds.includes(currentUser.id) ||
    userGusRecord?.registrationStatus === 'REGISTERED';

  const handleRegister = () => {
    if (isAlreadyRegistered) return;
    setIsSubmitting(true);
    setTimeout(() => {
      registerForGusSeason(season.id);
      setIsSubmitting(false);
      onSuccess();
    }, 600);
  };

  return (
    <div className="gbx-modal-backdrop z-50 animate-fadeIn">
      <div className="gbx-modal-panel max-w-lg w-full bg-[#0B1324] border-slate-700 overflow-hidden text-white">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-[#0F2761] border-b border-blue-800/40 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4 text-[#F5B71A]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge variant="cyan" size="sm">
                  GUS Protocol
                </Badge>
                <span className="text-[10px] text-blue-200 font-bold">LIVE REGISTRATION</span>
              </div>
              <h3 className="text-sm sm:text-base font-bold tracking-tight truncate">{season.title}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close registration modal"
            className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
          {/* User Qualification Preview */}
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                Participant Verification Status
              </span>
              <Badge variant="emerald" size="sm" icon={<ShieldCheck className="w-3 h-3" />}>
                Eligible Scholar
              </Badge>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-10 h-10 rounded-xl object-cover border border-blue-500/30 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-sm text-white truncate">{currentUser.name}</h4>
                <p className="text-xs text-slate-400 truncate">
                  {currentUser.institution} • {currentUser.department} ({currentUser.level})
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] text-slate-400 font-bold block">GUS Tier</span>
                <span className="text-xs font-bold text-[#F5B71A]">{currentUser.gusTier}</span>
              </div>
            </div>
          </div>

          {/* Season Highlights */}
          <div className="grid grid-cols-2 gap-2 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Grand Prize Pool</span>
              <span className="font-bold text-[#F5B71A] text-sm tabular-nums">+{season.prizePoolGP.toLocaleString()} GP</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Rounds Count</span>
              <span className="font-bold text-blue-300 text-sm tabular-nums">{season.rounds.length} Rounds</span>
            </div>
          </div>

          {/* Key Elimination Rule Highlight */}
          <div className="p-3.5 rounded-xl bg-rose-950/30 border border-rose-500/30 text-xs space-y-1.5">
            <div className="flex items-center gap-2 text-rose-400 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Strict Instant Elimination Rule</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Every active user receives questions synchronously. Answering incorrectly or missing the time limit results in <strong className="text-rose-400">immediate permanent elimination</strong> for Season 1.
            </p>
          </div>

          {/* Rules Checklist */}
          {isAlreadyRegistered ? (
            <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/40 text-center space-y-2">
              <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
              <h4 className="font-bold text-sm text-emerald-400">You Are Registered for {season.title}!</h4>
              <p className="text-xs text-slate-300">
                Your place is secured. Make sure to be in the GUS Arena when the server competition clock starts.
              </p>
              <p className="text-[10.5px] text-emerald-300 tabular-nums">
                Registered ID: {currentUser.id} • Status: ACTIVE
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
                <input
                  type="checkbox"
                  checked={agreedToRules}
                  onChange={e => setAgreedToRules(e.target.checked)}
                  className="mt-0.5 rounded text-blue-500 focus:ring-blue-500 bg-slate-900 border-slate-700"
                />
                <span className="text-xs text-slate-300 leading-snug">
                  I understand that GUS requires live attendance and synchronized backend clock speed. Late entries cannot join active questions.
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={e => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 rounded text-blue-500 focus:ring-blue-500 bg-slate-900 border-slate-700"
                />
                <span className="text-xs text-slate-300 leading-snug">
                  I accept the Grobaax Academic Fair Play Policy. Any use of external automation scripts or AI bots will forfeit all GP prize allocations.
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={onClose} className="text-slate-400">
            Cancel
          </Button>

          {isAlreadyRegistered ? (
            <Button variant="emerald" size="sm" onClick={onClose} leftIcon={<CheckCircle2 className="w-4 h-4" />}>
              Registered ✓
            </Button>
          ) : (
            <Button
              variant="cyan"
              size="md"
              disabled={!agreedToRules || !agreedToTerms || isSubmitting}
              onClick={handleRegister}
              leftIcon={<UserCheck className="w-4 h-4" />}
            >
              {isSubmitting ? 'Registering...' : 'Confirm Registration'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
