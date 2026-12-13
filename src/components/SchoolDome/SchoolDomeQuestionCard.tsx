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
  onAnswerSubmit?: (question: SchoolDomeQuestion, answerText: string) => void;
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

      if (diff <= 0 && question.status === 'active' && onCloseQuestion) {
        onCloseQuestion(question.id);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 500);
    return () => clearInterval(interval);
  }, [question.endAt, question.status, question.id, onCloseQuestion]);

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

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEligibleForThisQuestion && !isManagerOrAdmin) {
      if (onOpenUpgrade) onOpenUpgrade();
      return;
    }
    const trimmed = quickAnswerText.trim();
    if (!trimmed || isSubmitting) return;
    setIsSubmitting(true);
    if (onAnswerSubmit) {
      onAnswerSubmit(question, trimmed);
    } else if (onReplyToAnswer) {
      onReplyToAnswer(question);
    }
    setQuickAnswerText('');
    setIsQuickReplying(false);
    setIsSubmitting(false);
  };

  return (
    <div
      id={`school-dome-question-card-${question.id}`}
      className="bg-slate-900/95 border border-amber-500/40 rounded-xl sm:rounded-2xl p-2 sm:p-3 shadow-lg text-white space-y-1 sm:space-y-2 backdrop-blur-md transition-all"
    >
      {/* Compact Top Header Bar */}
      <div className="flex items-center justify-between gap-1 sm:gap-2 flex-wrap">
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-wrap">
          <span className="flex items-center gap-1 px-1.5 sm:px-2.5 py-[2px] sm:py-0.5 rounded-md sm:rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] sm:text-xs font-black shrink-0 whitespace-nowrap">
            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>Q#{question.questionNumber}</span>
          </span>

          <span
            className={`px-1.5 sm:px-2.5 py-[2px] sm:py-0.5 rounded-md sm:rounded-lg text-[9px] sm:text-xs font-black flex items-center gap-1 shrink-0 border whitespace-nowrap ${
              secondsRemaining <= 15
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
            }`}
          >
            <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
            <span className="tabular-nums">{formatTime(secondsRemaining)}</span>
          </span>

          {isQuestionForAll ? (
            <span className="inline-flex px-1.5 sm:px-2 py-[2px] sm:py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[8px] sm:text-[10px] leading-none font-black items-center gap-1 shrink-0 whitespace-nowrap">
              <span>🌐</span>
              <span>All Users (Free + Premium + VIP)</span>
            </span>
          ) : isVipOnly ? (
            <span className="inline-flex px-1.5 sm:px-2 py-[2px] sm:py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[8px] sm:text-[10px] leading-none font-black items-center gap-1 shrink-0 whitespace-nowrap">
              <span>👑</span>
              <span>{question.targetPlanName || 'VIP Only'}</span>
            </span>
          ) : (
            <span className="inline-flex px-1.5 sm:px-2 py-[2px] sm:py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[8px] sm:text-[10px] leading-none font-black items-center gap-1 shrink-0 whitespace-nowrap">
              <span>⭐</span>
              <span>{question.targetPlanName || 'Premium & VIP'}</span>
            </span>
          )}
        </div>

        {/* Right Action: Answer Submitted / Reply with Answer / Admin Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {hasRepliedToQuestion ? (
            <div className="px-2 sm:px-2.5 py-0.5 sm:py-1 bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-bold flex items-center gap-1 shadow-xs">
              <CheckCircle2 className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-emerald-400 shrink-0" />
              <span>✓ Answer Submitted (1 attempt used)</span>
            </div>
          ) : !isEligibleForThisQuestion && !isManagerOrAdmin ? (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="px-2 sm:px-2.5 py-0.5 sm:py-1 bg-gradient-to-r from-amber-500/20 via-purple-500/20 to-blue-500/20 hover:from-amber-500/30 hover:to-purple-500/30 border border-amber-500/50 text-amber-300 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-bold transition cursor-pointer flex items-center gap-1 shadow-sm"
              title="Question cards are exclusively reserved for Premium and VIP scholars. Click to upgrade your plan."
            >
              <Sparkles className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-amber-400" />
              <span>Upgrade to Answer (Premium / VIP)</span>
            </button>
          ) : canReply ? (
            <button
              type="button"
              onClick={() => {
                setIsQuickReplying((prev) => !prev);
                onReplyToAnswer?.(question);
              }}
              className="px-2 sm:px-3.5 py-0.5 sm:py-1 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-slate-950 font-black text-[9.5px] sm:text-xs rounded-lg sm:rounded-xl shadow-md transition hover:scale-105 active:scale-95 flex items-center gap-1 cursor-pointer"
              title="Reply directly or in arena chat below"
            >
              <Reply className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 -scale-x-100 stroke-[2.5]" />
              <span>{isQuickReplying ? 'Close Reply' : 'Reply with Answer'}</span>
              <span>⚡</span>
            </button>
          ) : !isUserRegistered && !isManagerOrAdmin ? (
            <span className="text-[9px] sm:text-[11px] text-amber-400/90 font-bold">Registration Closed</span>
          ) : (
            <span className="text-[9px] sm:text-[11px] text-slate-400 font-bold">Spectator Mode</span>
          )}

          {/* Compact Arbiter Controls */}
          {isManagerOrAdmin && (
            <div className="flex items-center gap-1 pl-1 border-l border-white/10">
              {onExtendTime && (
                <button
                  type="button"
                  onClick={() => onExtendTime(question.id, 60)}
                  className="px-1.5 sm:px-2 py-0.5 rounded-md sm:rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[8.5px] sm:text-[10px] font-bold border border-white/10 transition cursor-pointer"
                  title="Add +60s"
                >
                  +60s
                </button>
              )}
              {onCloseQuestion && (
                <button
                  type="button"
                  onClick={() => onCloseQuestion(question.id)}
                  className="px-1.5 sm:px-2 py-0.5 rounded-md sm:rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[8.5px] sm:text-[10px] font-bold border border-rose-500/30 transition cursor-pointer"
                  title="End question now"
                >
                  End Time
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Question Text Alone */}
      <div className="text-[11px] sm:text-base font-black text-white leading-snug px-0.5 sm:px-1">
        « {question.questionText} »
      </div>

      {/* Open to All Users Notice */}
      {isQuestionForAll && (
        <div className="flex items-center gap-1.5 sm:gap-2 p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[9px] sm:text-xs leading-tight">
          <Sparkles className="w-3 h-3 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
          <span className="flex-1">
            🌐 <strong>Open to All Users:</strong> Free users + Premium + VIP are all able to reply and answer this question card!
          </span>
        </div>
      )}

      {/* Free User Plan Ineligible Notice */}
      {!isEligibleForThisQuestion && !isManagerOrAdmin && (
        <div className="flex items-center gap-1.5 sm:gap-2 p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[9px] sm:text-xs leading-tight">
          <Sparkles className="w-3 h-3 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
          <span className="flex-1">
            ⭐ <strong>Admin set for Premium & VIP:</strong> Free users cannot reply to this question card. Upgrade to Premium or VIP to submit answers and survive!
          </span>
          {onOpenUpgrade && (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[9px] sm:text-[11px] shrink-0 transition cursor-pointer"
            >
              Upgrade Now
            </button>
          )}
        </div>
      )}

      {/* Inline Quick Answer Box inside this card */}
      {isQuickReplying && canReply && (
        <form onSubmit={handleQuickSubmit} className="flex items-center gap-1.5 sm:gap-2 pt-0.5 sm:pt-1 animate-in fade-in slide-in-from-top-1">
          <input
            type="text"
            autoFocus
            value={quickAnswerText}
            onChange={(e) => setQuickAnswerText(e.target.value)}
            placeholder="Type your official answer here (1 attempt only)..."
            className="flex-1 bg-slate-800/90 border border-amber-500/60 rounded-lg sm:rounded-xl px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
          <button
            type="submit"
            disabled={!quickAnswerText.trim() || isSubmitting}
            className="px-2 sm:px-3.5 py-1 sm:py-1.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 font-black text-[10px] sm:text-xs rounded-lg sm:rounded-xl transition cursor-pointer flex items-center gap-1 shrink-0 disabled:opacity-50"
          >
            <span>Submit</span>
            <Send className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
          </button>
        </form>
      )}
    </div>
  );
};
