import React, { useState, useRef, useEffect } from 'react';
import {
  SchoolDomeMessage,
  SchoolDomeQuestion,
} from '../../types';
import { useApp } from '../../context/AppContext';
import { isSubscriptionExpired } from '../../lib/firebase';
import {
  Send,
  X,
  Smile,
  Plus,
  VolumeX,
  AlertCircle,
  Sparkles,
  Swords,
  Lock,
} from 'lucide-react';

interface SchoolDomeComposerProps {
  onSendMessage: (text: string, replyTo?: SchoolDomeMessage['replyTo']) => void;
  replyToMessage?: SchoolDomeMessage | null;
  onCancelReply?: () => void;
  activeQuestion?: SchoolDomeQuestion | null;
  isChatMuted?: boolean;
  isPaused?: boolean;
  channelName?: string;
  isManagerOrAdmin?: boolean;
  hasRepliedToTarget?: boolean;
  isUserRegistered?: boolean;
  isUserStanding?: boolean;
  isRegistrationLocked?: boolean;
  onOpenUpgrade?: () => void;
  onOpenRegister?: () => void;
  onOpenCreateQuestion?: () => void;
  isSubmittingAnswer?: boolean;
}

const QUICK_EMOJIS = ['🔥', '⚡', '❤️', '👏', '🎯', '💯', '👍', '😊', '😂', '🎉'];

export const SchoolDomeComposer: React.FC<SchoolDomeComposerProps> = ({
  onSendMessage,
  replyToMessage,
  onCancelReply,
  activeQuestion,
  isChatMuted,
  isPaused = false,
  channelName = 'school-dome',
  isManagerOrAdmin = false,
  hasRepliedToTarget = false,
  isUserRegistered = false,
  isUserStanding = false,
  isSubmittingAnswer = false,
  isRegistrationLocked = false,
  onOpenUpgrade,
  onOpenRegister,
  onOpenCreateQuestion,
}) => {
  const { currentUser, openWalletModal } = useApp();
  const [inputText, setInputText] = useState('');
  const [showEmojiBar, setShowEmojiBar] = useState(false);
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isUserExpired = !isManagerOrAdmin && isSubscriptionExpired(currentUser);
  const uMem = ((currentUser?.membershipTier || (currentUser as any)?.tierName || '') + '').toLowerCase().trim();
  const uSub = ((currentUser?.subscriptionTier || '') + '').toLowerCase().trim();
  const uPlan = ((currentUser?.subscriptionPlan || '') + '').toLowerCase().trim();
  const rawP = ((currentUser?.activePlanId || currentUser?.planId || '') + '').toLowerCase().trim();

  const isUserVip = !isUserExpired && Boolean(
    isManagerOrAdmin ||
    currentUser?.isVip ||
    currentUser?.targetTier === 'vip' ||
    currentUser?.tierType === 'vip' ||
    currentUser?.gusTier === 'Titan' ||
    uMem.includes('vip') || uMem.includes('titan') ||
    uSub.includes('vip') || uSub.includes('titan') ||
    uPlan.includes('vip') || uPlan.includes('titan') ||
    rawP.includes('titan') || rawP.includes('vip')
  );

  const hasExplicitPaidPlan = Boolean(
    rawP === 'plan_basic_naira' ||
    rawP === 'plan_pro_naira' ||
    rawP === 'plan_titan_naira' ||
    rawP.includes('pro') ||
    rawP.includes('basic') ||
    uPlan.includes('champions pro') ||
    uPlan.includes('scholar starter plan') ||
    uPlan.includes('pro') ||
    uPlan.includes('premium') ||
    uMem.includes('premium') ||
    uSub.includes('premium') ||
    currentUser?.targetTier === 'premium' ||
    currentUser?.tierType === 'premium' ||
    currentUser?.isPremium === true ||
    currentUser?.isSubscribed === true ||
    (currentUser?.subscription && currentUser.subscription.status === 'active')
  );

  const isFreeMarker = Boolean(
    uMem.includes('free') ||
    uSub.includes('free') ||
    uPlan.includes('free') ||
    rawP.includes('free') ||
    uMem === 'starter scholar' ||
    uMem === 'free scholar' ||
    uMem === 'scholar' ||
    uSub === 'starter scholar' ||
    uSub === 'free scholar' ||
    uSub === 'scholar' ||
    uPlan === 'free scholar'
  );

  const isUserPremium = !isUserExpired && Boolean(
    isUserVip ||
    (hasExplicitPaidPlan && !isFreeMarker)
  );

  const isFreeScholar = !isManagerOrAdmin && !isUserVip && !isUserPremium;

  const isQuestionTargetForAll = Boolean(
    replyToMessage?.type === 'question' && (
      (replyToMessage.targetTier || '').toLowerCase() === 'all' ||
      (replyToMessage.targetTier || '').toLowerCase() === 'free' ||
      replyToMessage.allowFreeParticipation === true ||
      (replyToMessage.competitionRef?.targetTier || '').toLowerCase() === 'all' ||
      (replyToMessage.competitionRef?.targetTier || '').toLowerCase() === 'free' ||
      replyToMessage.competitionRef?.allowFreeParticipation === true ||
      (activeQuestion && (
        (activeQuestion.targetTier || '').toLowerCase() === 'all' ||
        (activeQuestion.targetTier || '').toLowerCase() === 'free' ||
        activeQuestion.allowFreeParticipation === true ||
        (activeQuestion.targetPlanName || '').toLowerCase().includes('all user') ||
        (activeQuestion.targetPlanName || '').toLowerCase().includes('free + premium') ||
        (activeQuestion.targetPlanName || '').toLowerCase().includes('free users') ||
        (activeQuestion.targetPlanName || '').toLowerCase().includes('open to all')
      )) ||
      (replyToMessage.targetPlanName || '').toLowerCase().includes('all user') ||
      (replyToMessage.targetPlanName || '').toLowerCase().includes('free + premium') ||
      (replyToMessage.targetPlanName || '').toLowerCase().includes('free users') ||
      (replyToMessage.targetPlanName || '').toLowerCase().includes('open to all') ||
      (replyToMessage.competitionRef?.targetPlanName || '').toLowerCase().includes('all user') ||
      (replyToMessage.competitionRef?.targetPlanName || '').toLowerCase().includes('free + premium') ||
      (replyToMessage.competitionRef?.targetPlanName || '').toLowerCase().includes('free users') ||
      (replyToMessage.competitionRef?.targetPlanName || '').toLowerCase().includes('open to all')
    )
  );

  const isFreeScholarRestrictedOnQuestion = isFreeScholar && !isQuestionTargetForAll;

  const isPausedForUser = Boolean(isPaused && !isManagerOrAdmin);
  const isQuestionReplyBlocked = Boolean(replyToMessage?.type === 'question' && (hasRepliedToTarget || isFreeScholarRestrictedOnQuestion));
  // Input should never be disabled for normal chatting; only disabled if season is paused
  const isInputDisabled = isPausedForUser;

  // If user already replied and used their 1 attempt on this question, cancel reply target so they can continue texting normally in the arena
  useEffect(() => {
    if (replyToMessage?.type === 'question' && hasRepliedToTarget) {
      if (onCancelReply) {
        onCancelReply();
      }
    }
  }, [replyToMessage?.id, hasRepliedToTarget, onCancelReply]);

  useEffect(() => {
    if (replyToMessage && inputRef.current && !isQuestionReplyBlocked) {
      inputRef.current.focus();
    }
  }, [replyToMessage, isQuestionReplyBlocked]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    if (replyToMessage?.type === 'question' && isSubmittingAnswer) return;

    if (replyToMessage?.type === 'question' && isFreeScholarRestrictedOnQuestion) {
      setNoticeText('Question cards are reserved for Premium & VIP scholars. Upgrade your plan to answer challenges.');
      if (onCancelReply) onCancelReply();
      return;
    }

    // If user already answered this question or is free, do not attach replyPayload so it sends as normal arena chat
    const replyPayload = (replyToMessage && !isQuestionReplyBlocked)
      ? {
          id: replyToMessage.id,
          userName: replyToMessage.userName,
          messageSnippet: replyToMessage.messageText.slice(0, 80),
          institution: replyToMessage.institution,
          questionId: (replyToMessage as any).questionId || replyToMessage.competitionRef?.questionId,
        }
      : undefined;

    onSendMessage(trimmed, replyPayload);
    setInputText('');
    setShowEmojiBar(false);
    if (onCancelReply) onCancelReply();
  };

  const handleAddEmoji = (emoji: string) => {
    setInputText(prev => prev + emoji);
    if (inputRef.current) inputRef.current.focus();
  };

  if (isChatMuted) {
    return (
      <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border-t border-amber-200 dark:border-amber-800/40 text-center">
        <div className="flex items-center justify-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>The arena is currently in read-only arbiter mode.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1324] px-2 sm:px-4 py-2 space-y-1.5 shrink-0">
      {noticeText && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 text-[11px] text-amber-900 dark:text-amber-200">
          <span className="min-w-0 flex-1 leading-snug">{noticeText}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setNoticeText(null);
                if (onOpenUpgrade) onOpenUpgrade();
                else if (openWalletModal) openWalletModal('upgrade');
              }}
              className="px-2 py-0.5 rounded bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-[10px] cursor-pointer"
            >
              Upgrade
            </button>
            <button
              type="button"
              onClick={() => setNoticeText(null)}
              className="p-0.5 text-amber-700 dark:text-amber-300 hover:opacity-75 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Quick Emoji Bar */}
      {showEmojiBar && (
        <div className="flex items-center gap-1 overflow-x-auto pb-1 text-sm sm:text-base select-none no-scrollbar">
          {QUICK_EMOJIS.map(emoji => (
            <button
              key={emoji}
              type="button"
              onClick={() => handleAddEmoji(emoji)}
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Reply target preview */}
      {replyToMessage && (
        <div className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs border ${
          replyToMessage.type === 'question'
            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200'
            : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
        }`}>
          <div className="flex items-center gap-1.5 min-w-0">
            {replyToMessage.type === 'question' ? (
              isFreeScholarRestrictedOnQuestion ? (
                <span className="flex items-center gap-1 shrink-0 text-amber-700 dark:text-amber-300 font-bold">
                  <Lock className="w-3 h-3" />
                  <span>Premium & VIP:</span>
                </span>
              ) : isQuestionTargetForAll ? (
                <span className="font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  All Users Answer:
                </span>
              ) : (
                <span className="font-bold text-amber-700 dark:text-amber-300 shrink-0">
                  Official Answer:
                </span>
              )
            ) : (
              <span className="font-bold text-[#1D4ED8] dark:text-blue-400 shrink-0">
                Replying @{replyToMessage.userName}:
              </span>
            )}
            <span className="text-slate-600 dark:text-slate-300 truncate font-medium">
              {replyToMessage.competitionRef?.questionText || replyToMessage.messageText}
            </span>
            {replyToMessage.type === 'question' && isFreeScholarRestrictedOnQuestion ? (
              <button
                type="button"
                onClick={() => {
                  if (onOpenUpgrade) onOpenUpgrade();
                  else if (openWalletModal) openWalletModal('upgrade');
                }}
                className="px-2 py-0.5 rounded-md bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] text-[10px] font-bold shrink-0 cursor-pointer transition"
              >
                Upgrade
              </button>
            ) : replyToMessage.type === 'question' && (
              <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${isQuestionTargetForAll ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'}`}>
                1 Attempt
              </span>
            )}
          </div>
          {onCancelReply && (
            <button
              type="button"
              onClick={onCancelReply}
              className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded cursor-pointer shrink-0"
              title="Cancel reply"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Bottom Input Row */}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5 sm:gap-2">
        {/* Quick Reaction Plus Button */}
        <button
          type="button"
          onClick={() => setShowEmojiBar(!showEmojiBar)}
          className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-lg flex items-center justify-center transition bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#0F2761] dark:text-blue-400 border border-slate-200 dark:border-slate-700 cursor-pointer"
          title="Quick Reaction"
        >
          <Plus className="w-4 h-4 stroke-[2.25]" />
        </button>

        {/* Input Box */}
        <div className={`relative flex-1 min-w-0 flex items-center rounded-xl border px-2.5 sm:px-3.5 py-1.5 transition-all ${
          isInputDisabled
            ? 'bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800'
            : replyToMessage?.type === 'question'
            ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-400/70 focus-within:ring-2 focus-within:ring-amber-500/20'
            : 'bg-slate-50 dark:bg-slate-900/80 border-slate-200 dark:border-slate-700/80 focus-within:border-[#1D4ED8] focus-within:ring-2 focus-within:ring-blue-500/15'
        }`}>
          <input
            ref={inputRef}
            type="text"
            disabled={isInputDisabled}
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder={
              isPausedForUser
                ? 'Arena paused by Arbiter...'
                : replyToMessage?.type === 'question'
                ? isFreeScholarRestrictedOnQuestion
                  ? 'Upgrade to Premium/VIP to answer...'
                  : 'Official answer (1 attempt)...'
                : !isUserRegistered && !isManagerOrAdmin
                ? `Spectator comment #${channelName}...`
                : `Message #${channelName}...`
            }
            className={`w-full min-w-0 bg-transparent text-xs sm:text-sm focus:outline-hidden ${
              isInputDisabled
                ? 'text-slate-400 dark:text-slate-500 cursor-not-allowed placeholder-slate-400/80'
                : 'text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500'
            }`}
          />

          {/* Right Input Icons */}
          <div className="flex items-center gap-1 ml-1.5 shrink-0">
            {isManagerOrAdmin && onOpenCreateQuestion && (
              <button
                type="button"
                onClick={onOpenCreateQuestion}
                id="admin-create-school-dome-question-btn"
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-xs flex items-center justify-center transition cursor-pointer shrink-0 select-none"
                title="Ask live Q&A challenge"
              >
                Q
              </button>
            )}

            <button
              type="button"
              disabled={isInputDisabled}
              onClick={() => setShowEmojiBar(!showEmojiBar)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer disabled:opacity-40"
              title="Emoji"
            >
              <Smile className="w-4 h-4" />
            </button>

            <button
              type="submit"
              disabled={isInputDisabled || !inputText.trim()}
              className={`p-1 rounded-lg transition-all ${
                !isInputDisabled && inputText.trim()
                  ? 'text-[#0F2761] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer'
                  : 'text-slate-400 opacity-40 cursor-not-allowed'
              }`}
              title="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
