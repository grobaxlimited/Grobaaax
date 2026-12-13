import React from 'react';
import {
  X,
  ScrollText,
  Shield,
  Trophy,
  Clock,
  Swords,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Award,
} from 'lucide-react';
import { SchoolDomeSeason } from '../../types';

interface SchoolDomeRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  season?: SchoolDomeSeason | null;
}

const DEFAULT_STANDARD_RULES = [
  'Registration is open to all verified scholars before Question #1 begins.',
  'Users cannot participate or register any longer after the first question has been launched.',
  'Question cards are exclusively reserved for Premium and VIP contenders (Admin set for Premium & VIP; Free users cannot reply to question cards).',
  'Each scholar receives exactly ONE attempt per live elimination question.',
  'Elimination Condition 1: Users are eliminated by not answering a particular question before the time expires.',
  'Elimination Condition 2: Users are eliminated by answering wrong.',
  'Submitting the correct answer within the ticking countdown timer secures survival and advancement to the next question.',
  'When the Admin clicks "End Season", the entire prize pool is distributed EQUALLY to all last scholars standing directly into their wallets.',
];

export const SchoolDomeRulesModal: React.FC<SchoolDomeRulesModalProps> = ({
  isOpen,
  onClose,
  season,
}) => {
  if (!isOpen) return null;

  const adminRules = (season?.rules && season.rules.length > 0)
    ? season.rules
    : DEFAULT_STANDARD_RULES;

  const prizePoolText = season
    ? `${season.prizeCurrency === 'NGN' ? '₦' : ''}${season.prizePool?.toLocaleString() || '50,000'} ${season.prizeCurrency || 'GP'}`
    : '50,000 GP';

  return (
    <div
      id="school-dome-rules-modal-overlay"
      className="gbx-modal-backdrop z-50 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="school-dome-rules-modal-card"
        className="gbx-modal-panel max-w-xl text-slate-900 dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Banner */}
        <div className="p-3.5 sm:p-5 bg-[#0F2761] text-white border-b border-white/10 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F5B71A] text-[#0F172A] flex items-center justify-center shrink-0">
              <ScrollText className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold tracking-tight text-white">
                  School Dome Official Rules
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  Season #{season?.seasonNumber || 1}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-blue-200 truncate mt-0.5">
                Rules &amp; guidelines set by Arena Arbiter
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-blue-100 hover:text-white rounded-lg hover:bg-white/10 transition cursor-pointer shrink-0"
            title="Close Rules"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-3.5 sm:p-5 overflow-y-auto space-y-3.5 flex-1">
          {/* Highlights Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="gbx-card-muted p-2.5 sm:p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                <Trophy className="w-3.5 h-3.5" />
                <span>Equal Prize Pool</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                <strong className="tabular-nums">{prizePoolText}</strong> split equally among last standing scholars.
              </p>
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/40 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-400">
                <Shield className="w-3.5 h-3.5" />
                <span>Elimination</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                Eliminated by <strong>timeout</strong> or <strong>wrong answer</strong>.
              </p>
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/40 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F2761] dark:text-blue-400">
                <Lock className="w-3.5 h-3.5" />
                <span>Registration Lock</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                Entry closes when <strong>Question #1</strong> launches.
              </p>
            </div>
          </div>

          {/* Admin Custom Rules Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5 text-[#F5B71A]" />
                <span>Season Regulations</span>
              </h3>
              <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                {adminRules.length} Rule{adminRules.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="space-y-2">
              {adminRules.map((rule, idx) => (
                <div
                  key={idx}
                  className="gbx-card-muted flex items-start gap-2.5 p-2.5 sm:p-3"
                >
                  <span className="w-5 h-5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-[#0F2761] dark:text-blue-400 font-bold text-[11px] flex items-center justify-center shrink-0 border border-blue-200 dark:border-blue-800/50 tabular-nums">
                    {idx + 1}
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                    {rule}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Security & Fairness Note */}
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 rounded-xl flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-[#F5B71A] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">Season End &amp; Prize Distribution</p>
              <p className="leading-relaxed text-[11px] opacity-90">
                When the Admin ends the season, chat locks for players and the prize pool is credited equally to surviving scholars&apos; wallets.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080F1E] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="truncate">Academic Directorate Verified</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#0F2761] hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition cursor-pointer shrink-0"
          >
            Understood
          </button>
        </div>
      </div>
    </div>
  );
};
