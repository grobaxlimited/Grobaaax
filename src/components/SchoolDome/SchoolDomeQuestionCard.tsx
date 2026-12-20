import React, { useState, useEffect } from 'react';
import {
  SchoolDomeQuestion,
  SchoolDomeSeason,
  UserRole,
} from '../../types';
import {
  Clock,
  CheckCircle2,
  Lock,
  Send,
  Reply,
  X,
  Sparkles,
  Zap,
} from 'lucide-react';

interface SchoolDomeQuestionCardProps {
  question: SchoolDomeQuestion;
  season?: SchoolDomeSeason | null;
  role?: UserRole;
  isManagerOrAdmin?: boolean;
  hasRepliedToQuestion?: boolean;
  isUserRegistered?: boolean;
  isUserStanding?: boolean;
  isUserPlanEligible?: boolean;
  userPlanName?: string;
  requiredPlanText?: string;
  planIneligibleReason?: string;
  onOpenUpgrade?: () => void;
  onCloseQuestion?: (questionId: string) => void;
  onExtendTime?: (questionId: string, extraSeconds: number) => void;
  onReplyToAnswer?: (question: SchoolDomeQuestion) => void;
  onAnswerSubmit?: (question: SchoolDomeQuestion, answerText: string) => Promise<boolean | void> | void;
}

export const SchoolDomeQuestionCard: React.FC<SchoolDomeQuestionCardProps> = ({
  question,
  season,
  role,
  isManagerOrAdmin,
  hasRepliedToQuestion,
  isUserRegistered = false,
  isUserStanding = false,
  isUserPlanEligible = true,
  userPlanName,
  requiredPlanText,
  planIneligibleReason,
  onOpenUpgrade,
  onCloseQuestion,
  onExtendTime,
  onReplyToAnswer,
  onAnswerSubmit,
}) => {
  const [secondsRemaining, setSecondsRemaining] = useState<number>(() => {
    const diff = Math.max(0, Math.ceil((question.endAt - Date.now()) / 1000));
    return question.status === 'active' ? diff : 0;
  });
  const [isQuickReplying, setIsQuickReplying] = useState(false);
  const [quickAnswerText, setQuickAnswerText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (question.status !== 'active') {
      setSecondsRemaining(0);
      return;
    }

    const updateTimer = () => {
      const now = Date.now();
      const diff = Math.max(0, Math.ceil((question.endAt - now) / 1000));
      setSecondsRemaining(diff);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 500);
    return () => clearInterval(interval);
  }, [question.endAt, question.status, question.id]);

  const formatTime = (secs: number) => {
    if (secs <= 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const isQuestionForAll = Boolean(
    (question.targetTier || '').toLowerCase() === 'all' ||
    (question.targetTier || '').toLowerCase() === 'free' ||
    question.allowFreeParticipation === true ||
    (question.targetPlanName || '').toLowerCase().includes('all user') ||
    (question.targetPlanName || '').toLowerCase().includes('free + premium') ||
    (question.targetPlanName || '').toLowerCase().includes('free users') ||
    (question.targetPlanName || '').toLowerCase().includes('open to all')
  );

  const isVipOnly = Boolean(
    !isQuestionForAll && (
      (question.targetTier || '').toLowerCase() === 'vip' ||
      (question.targetPlanName || '').toLowerCase().includes('vip') ||
      (question.targetPlanName || '').toLowerCase().includes('titan')
    )
  );

  const isStanding = isUserStanding || isManagerOrAdmin;
  const isEligibleForThisQuestion = isUserPlanEligible || isQuestionForAll || isManagerOrAdmin;
  const canReply = isStanding && isEligibleForThisQuestion && !hasRepliedToQuestion;

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEligibleForThisQuestion && !isManagerOrAdmin) {
      if (onOpenUpgrade) onOpenUpgrade();
      return;
    }
    const trimmed = quickAnswerText.trim();
    if (!trimmed || isSubmitting) return;
    setIsSubmitting(true);
    try {
      let ok = true;
      if (onAnswerSubmit) {
        const result = await onAnswerSubmit(question, trimmed);
        if (result === false) ok = false;
      } else if (onReplyToAnswer) {
        onReplyToAnswer(question);
      }
      if (ok) {
        setQuickAnswerText('');
        setIsQuickReplying(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id={`school-dome-question-card-${question.id}`}
      className="bg-[#0B1324] border border-amber-500/40 rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 shadow-md text-white space-y-2 transition-all"
    >
      {/* Compact Top Header Bar */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5B71A] text-[#0F172A] text-[10px] sm:text-xs font-bold shrink-0 whitespace-nowrap">
            <Zap className="w-3 h-3 shrink-0" />
            <span>Q#{question.questionNumber}</span>
          </span>

          <span
            className={`px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-bold flex items-center gap-1 shrink-0 border whitespace-nowrap ${
              secondsRemaining <= 15
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
            }`}
          >
            <Clock className="w-3 h-3 shrink-0" />
            <span className="tabular-nums">{formatTime(secondsRemaining)}</span>
          </span>

          {isQuestionForAll ? (
            <span className="inline-flex px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-[10px] sm:text-[11px] font-semibold items-center shrink-0 whitespace-nowrap">
              All Users (Free + Paid)
            </span>
          ) : isVipOnly ? (
            <span className="inline-flex px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/35 text-[10px] sm:text-[11px] font-semibold items-center shrink-0 whitespace-nowrap">
              {question.targetPlanName || 'VIP Only'}
            </span>
          ) : (
            <span className="inline-flex px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-200 border border-blue-400/30 text-[10px] sm:text-[11px] font-semibold items-center shrink-0 whitespace-nowrap">
              {question.targetPlanName || 'Premium & VIP'}
            </span>
          )}
        </div>

        {/* Right Action: Answer Submitted / Reply with Answer / Admin Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {hasRepliedToQuestion ? (
            <div className="px-2 py-0.5 bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 rounded-md text-[10px] sm:text-xs font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>Submitted (1/1)</span>
            </div>
          ) : !isEligibleForThisQuestion && !isManagerOrAdmin ? (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 rounded-lg text-[10px] sm:text-xs font-bold transition cursor-pointer flex items-center gap-1"
              title="Upgrade to Premium or VIP to answer"
            >
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>Upgrade to Answer</span>
            </button>
          ) : canReply ? (
            <button
              type="button"
              onClick={() => {
                setIsQuickReplying((prev) => !prev);
                onReplyToAnswer?.(question);
              }}
              className="px-2.5 py-1 bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-[10px] sm:text-xs rounded-lg transition flex items-center gap-1 cursor-pointer"
              title="Reply directly or in arena chat below"
            >
              <Reply className="w-3 h-3 -scale-x-100 stroke-[2.5]" />
              <span>{isQuickReplying ? 'Close' : 'Reply with Answer'}</span>
            </button>
          ) : !isUserRegistered && !isManagerOrAdmin ? (
            <span className="text-[10px] sm:text-[11px] text-amber-400/90 font-semibold">Registration Closed</span>
          ) : (
            <span className="text-[10px] sm:text-[11px] text-slate-400 font-semibold">Spectator Mode</span>
          )}

          {/* Compact Arbiter Controls */}
          {isManagerOrAdmin && (
            <div className="flex items-center gap-1 pl-1.5 border-l border-white/15">
              {onExtendTime && (
                <button
                  type="button"
                  onClick={() => onExtendTime(question.id, 60)}
                  className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-slate-200 text-[10px] font-bold border border-white/15 transition cursor-pointer"
                  title="Add +60s"
                >
                  +60s
                </button>
              )}
              {onCloseQuestion && (
                <button
                  type="button"
                  onClick={() => onCloseQuestion(question.id)}
                  className="px-2 py-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[10px] font-bold border border-rose-500/30 transition cursor-pointer"
                  title="End question now"
                >
                  End Time
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Question Text */}
      <div className="text-xs sm:text-sm md:text-base font-bold text-white leading-snug">
        {question.questionText}
      </div>

      {/* Open to All Users Notice */}
      {isQuestionForAll && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] sm:text-xs leading-snug">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="flex-1">
            <strong>Open to All:</strong> Free, Premium & VIP scholars can submit 1 official answer.
          </span>
        </div>
      )}

      {/* Free User Plan Ineligible Notice */}
      {!isEligibleForThisQuestion && !isManagerOrAdmin && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] sm:text-xs leading-snug">
          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="flex-1">
            <strong>Premium & VIP Round:</strong> Upgrade your plan to answer and survive.
          </span>
          {onOpenUpgrade && (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="px-2.5 py-1 rounded-md bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-[10px] sm:text-xs shrink-0 transition cursor-pointer"
            >
              Upgrade
            </button>
          )}
        </div>
      )}

      {/* Inline Quick Answer Box */}
      {isQuickReplying && canReply && (
        <form onSubmit={handleQuickSubmit} className="flex items-center gap-1.5 pt-1">
          <input
            type="text"
            autoFocus
            value={quickAnswerText}
            onChange={(e) => setQuickAnswerText(e.target.value)}
            placeholder="Official answer (1 attempt only)..."
            className="flex-1 min-w-0 bg-slate-900 border border-amber-500/50 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#F5B71A]"
          />
          <button
            type="submit"
            disabled={!quickAnswerText.trim() || isSubmitting}
            className="px-3 py-1.5 bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-xs rounded-lg transition cursor-pointer flex items-center gap-1 shrink-0 disabled:opacity-50"
          >
            <span>{isSubmitting ? 'Sending...' : 'Submit'}</span>
            <Send className="w-3 h-3" />
          </button>
        </form>
      )}
    </div>
  );
};
