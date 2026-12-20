import React, { useState } from 'react';
import {
  SchoolDomeMessage,
  SchoolDomeQuestion,
  SchoolDomeSeason,
} from '../../types';
import {
  Reply,
  Trash2,
  VolumeX,
  Building2,
  Trophy,
  Sparkles,
  Clock,
  CheckCircle2,
  Eye,
  ShieldAlert,
  Check,
  X,
  Zap,
  Send,
  UserCheck,
  Megaphone,
} from 'lucide-react';
import { UserBadgeItem } from '../ui/UserBadgeItem';
import { useApp } from '../../context/AppContext';
import { getUserProfileDoc, isSubscriptionExpired } from '../../lib/firebase';
import {
  isAnswerCorrect,
  getCanonicalQuestionId,
  syncAnnouncementTextWithSeason,
} from '../../lib/schoolDomeService';

interface SchoolDomeMessageItemProps {
  message: SchoolDomeMessage;
  currentUserId?: string;
  isManagerOrAdmin?: boolean;
  hasRepliedToQuestion?: boolean;
  isSpectator?: boolean;
  isUserRegistered?: boolean;
  isUserStanding?: boolean;
  activeQuestion?: SchoolDomeQuestion | null;
  questions?: SchoolDomeQuestion[];
  season?: SchoolDomeSeason | null;
  onReply?: (message: SchoolDomeMessage) => void;
  onAnswerSubmit?: (message: SchoolDomeMessage, answerText: string) => Promise<boolean | void> | void;
  onOpenRegistration?: () => void;
  onOpenUpgrade?: () => void;
  onDelete?: (messageId: string) => void;
  onMuteUser?: (userId: string, userName: string) => void;
  onReact?: (messageId: string, emoji: string) => void;
  onCloseQuestion?: (questionId: string) => void;
  onExtendTime?: (questionId: string, extraSeconds: number) => void;
}

const COMMON_EMOJIS = ['🔥', '❤️', '👏', '👍', '⚡', '💯'];
const userEquippedBadgeCache = new Map<string, any>();

const QuestionCardCountdown: React.FC<{
  competitionRef?: SchoolDomeMessage['competitionRef'];
  timestamp: number;
}> = ({ competitionRef, timestamp }) => {
  const timeLimit = competitionRef?.timeLimitSeconds || 300;
  const endAt = competitionRef?.endAt || (timestamp + timeLimit * 1000);
  const isExplicitClosed = competitionRef?.status === 'closed';

  const [remaining, setRemaining] = React.useState<number>(() => {
    if (isExplicitClosed) return 0;
    return Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
  });

  React.useEffect(() => {
    if (isExplicitClosed) {
      setRemaining(0);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setRemaining(diff);
    };
    update();
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [endAt, isExplicitClosed]);

  const isExpired = isExplicitClosed || remaining <= 0;
  const progressPercent = Math.max(0, Math.min(100, (remaining / timeLimit) * 100));

  const formatRemaining = (s: number) => {
    if (s <= 0) return 'Time Expired';
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    if (mins > 0) {
      return `${mins}:${secs < 10 ? '0' : ''}${secs} remaining`;
    }
    return `${secs}s remaining`;
  };

  const limitText = timeLimit >= 60 ? `${Math.round(timeLimit / 60)} min` : `${timeLimit}s`;

  return (
    <div className="pt-1 space-y-1.5 w-full">
      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] sm:text-xs">
        <div className="flex items-center gap-1.5 text-slate-300 font-medium">
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>Limit: <strong className="text-white font-bold tabular-nums">{limitText}</strong></span>
        </div>

        <div
          className={`px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-bold tabular-nums flex items-center gap-1 border whitespace-nowrap ${
            isExpired
              ? 'bg-slate-800 text-slate-400 border-slate-700'
              : remaining <= 15
              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
              : remaining <= 30
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
          }`}
        >
          <Clock className="w-3 h-3 shrink-0" />
          <span>{isExpired ? 'Time Expired' : formatRemaining(remaining)}</span>
        </div>
      </div>

      {!isExpired && (
        <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              remaining <= 15
                ? 'bg-rose-500'
                : 'bg-[#F5B71A]'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      )}
    </div>
  );
};

export const SchoolDomeMessageItem: React.FC<SchoolDomeMessageItemProps> = ({
  message,
  currentUserId,
  isManagerOrAdmin,
  hasRepliedToQuestion,
  isSpectator = false,
  isUserRegistered = false,
  isUserStanding = false,
  activeQuestion,
  questions,
  season,
  onReply,
  onAnswerSubmit,
  onOpenRegistration,
  onOpenUpgrade,
  onDelete,
  onMuteUser,
  onReact,
  onCloseQuestion,
  onExtendTime,
}) => {
  const { currentUser, openWalletModal } = useApp();
  const [isInlineReplying, setIsInlineReplying] = useState(false);
  const [inlineAnswerText, setInlineAnswerText] = useState('');
  const [isInlineSubmitting, setIsInlineSubmitting] = useState(false);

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

  if (message.isDeleted) {
    return (
      <div className="py-1 px-4 text-xs italic text-slate-400 dark:text-slate-500 bg-slate-100/40 dark:bg-slate-900/30 rounded-lg">
        [Message deleted]
      </div>
    );
  }

  const isSelf = (currentUserId && currentUserId === message.userId) || currentUser?.id === message.userId;

  // Resolve equipped badge for other users if not stamped on the message
  const [resolvedBadge, setResolvedBadge] = React.useState<any>(() => {
    if ((message as any).equippedBadge) return (message as any).equippedBadge;
    if (isSelf) return currentUser?.equippedBadge || null;
    if (message.userId && userEquippedBadgeCache.has(message.userId)) {
      return userEquippedBadgeCache.get(message.userId);
    }
    return null;
  });

  React.useEffect(() => {
    if ((message as any).equippedBadge) {
      setResolvedBadge((message as any).equippedBadge);
      return;
    }
    if (isSelf) {
      setResolvedBadge(currentUser?.equippedBadge || null);
      return;
    }
    if (!message.userId) return;

    if (userEquippedBadgeCache.has(message.userId)) {
      setResolvedBadge(userEquippedBadgeCache.get(message.userId));
      return;
    }

    let isMounted = true;
    getUserProfileDoc(message.userId)
      .then((prof) => {
        if (!isMounted) return;
        if (prof?.equippedBadge) {
          userEquippedBadgeCache.set(message.userId, prof.equippedBadge);
          setResolvedBadge(prof.equippedBadge);
        } else {
          userEquippedBadgeCache.set(message.userId, null);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [message.userId, (message as any).equippedBadge, isSelf, currentUser?.equippedBadge]);

  const effectiveEquippedBadge =
    (message as any)?.equippedBadge ||
    (isSelf ? currentUser?.equippedBadge : resolvedBadge);

  const uName = String(message?.userName || '').toLowerCase();
  const uId = String(message?.userId || '');
  const uInst = String(message?.institution || '').toLowerCase();

  const isArbiter =
    uId === 'grobax_arbiter' ||
    uName.includes('arbiter');

  const isCommunityManager =
    uName.includes('manager') ||
    uInst.includes('management') ||
    uName.includes('community manager');

  const isStaffOrAdmin =
    isArbiter ||
    isCommunityManager ||
    uName.includes('support') ||
    uName.includes('staff') ||
    uName.includes('admin') ||
    uId.includes('admin') ||
    uId.includes('barns');

  const tierString = String(
    (message as any)?.membershipTier ||
    (message as any)?.tierName ||
    (message as any)?.subscriptionTier ||
    (message as any)?.subscriptionPlan ||
    ''
  ).toLowerCase();

  const isMessageUserExpired = !isStaffOrAdmin && (
    Boolean((message as any)?.isExpired) ||
    Boolean((message as any)?.subscriptionExpiry && new Date((message as any).subscriptionExpiry).getTime() <= Date.now())
  );

  const isVip =
    !isMessageUserExpired &&
    !tierString.includes('free') &&
    (Boolean((message as any)?.isVip) ||
      tierString.includes('vip') ||
      tierString.includes('titan') ||
      tierString.includes('annual'));

  const hasPremium =
    !isMessageUserExpired &&
    !tierString.includes('free') &&
    (isVip ||
      Boolean(message?.isPremium) ||
      Boolean(
        (message as any)?.membershipTier &&
          !String((message as any).membershipTier).toLowerCase().includes('free')
      ) ||
      (tierString.length > 0 && !tierString.includes('free')));

  const formattedTime = (() => {
    try {
      if (typeof message.timestamp === 'number') {
        return new Date(message.timestamp).toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        });
      }
      return 'Just now';
    } catch {
      return 'Just now';
    }
  })();

  const reactions = message.reactions || {};

  // Automated Marking Sign: Green check (✓) = Correct (Qualified/Survived), Red cross (✕) = Wrong (Eliminated)
  const answerStatus = React.useMemo<'correct' | 'wrong' | null>(() => {
    // 1. Direct evaluated status saved on message
    if (message.evalStatus === 'correct' || message.isCorrect === true) {
      return 'correct';
    }
    if (message.evalStatus === 'wrong' || message.isCorrect === false) {
      return 'wrong';
    }

    // 2. Identify target question if message references or replies to a question
    const replyMsgId = (message.replyTo as any)?.messageId || message.replyTo?.id || '';
    const qId =
      message.questionId ||
      (replyMsgId &&
        (replyMsgId.startsWith('msg_sdq_')
          ? replyMsgId.replace('msg_sdq_', '')
          : replyMsgId.startsWith('dome_msg_q_')
          ? replyMsgId.replace('dome_msg_q_', '')
          : null));

    const replyUserName = String(message.replyTo?.userName || '').toLowerCase();
    const replySnippet = String(message.replyTo?.messageSnippet || '').toLowerCase();
    const isReplyToQuestion = Boolean(
      message.replyTo &&
        (replySnippet.includes('?') ||
          replyUserName.includes('arbiter') ||
          replyUserName.includes('moderator') ||
          replyUserName.includes('grobax') ||
          replySnippet.includes('challenge') ||
          qId)
    );

    // If message is not an answer and not explicitly replying to a question, it is normal chat
    if (!message.isAnswer && !isReplyToQuestion && !message.questionId) {
      return null;
    }

    let targetQuestion: SchoolDomeQuestion | null | undefined = null;
    if (qId) {
      targetQuestion = questions?.find((q) => q.id === qId) || (activeQuestion?.id === qId ? activeQuestion : null);
    }
    if (!targetQuestion && isReplyToQuestion) {
      targetQuestion =
        questions?.find(
          (q) =>
            message.replyTo?.messageSnippet &&
            q.questionText &&
            (message.replyTo.messageSnippet.includes(q.questionText.slice(0, 15)) ||
              q.questionText.includes(message.replyTo.messageSnippet.slice(0, 15)))
        ) || activeQuestion;
    }

    if (targetQuestion) {
      // Check if user is recorded as survivor or eliminated
      if (targetQuestion.survivorUserIds?.includes(message.userId)) {
        return 'correct';
      }
      if (targetQuestion.eliminatedUserIds?.includes(message.userId)) {
        return 'wrong';
      }
      // Or evaluate content against correct answer
      if (targetQuestion.correctAnswer && message.messageText) {
        const isCorr = isAnswerCorrect(
          message.messageText,
          targetQuestion.correctAnswer,
          targetQuestion.acceptedAlternativeAnswers
        );
        return isCorr ? 'correct' : 'wrong';
      }
    }

    return null;
  }, [message, questions, activeQuestion]);

  // 1. DEDICATED ANNOUNCEMENT CARD (Matching Screenshot Card 1)
  if (message.type === 'announcement' || message.type === 'system' || (message as any).isAnnouncement) {
    const announcementDisplayText =
      season && (!message.seasonId || message.seasonId === season.id)
        ? syncAnnouncementTextWithSeason(message.messageText, season)
        : message.messageText;

    return (
      <div
        id={`dome-msg-${message.id}`}
        className="p-2.5 sm:p-3.5 rounded-xl bg-white dark:bg-[#0B1324] border border-blue-200/80 dark:border-blue-800/50 shadow-2xs transition-all"
      >
        <div className="flex items-start gap-2.5">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0F2761] dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
            <Megaphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">
              {announcementDisplayText}
            </p>

            {/* Reactions & Reply Row */}
            <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
              {Object.entries(reactions).map(([emoji, count]) => {
                const numericCount = typeof count === 'number'
                  ? count
                  : (count && typeof count === 'object' && (count as any).value !== undefined
                    ? Number((count as any).value)
                    : Number(count));
                if (isNaN(numericCount) || numericCount <= 0) return null;
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReact && onReact(message.id, emoji);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold border border-slate-200 dark:border-slate-700 cursor-pointer transition select-none tabular-nums"
                  >
                    <span>{emoji}</span>
                    <span className="text-[11px] font-bold text-[#0F2761] dark:text-blue-300">{numericCount}</span>
                  </button>
                );
              })}

              {['🔥', '❤️', '👏'].map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReact && onReact(message.id, emoji);
                  }}
                  title={`React ${emoji}`}
                  className="text-xs p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition cursor-pointer select-none"
                >
                  {emoji}
                </button>
              ))}

              <span className="text-slate-300 dark:text-slate-700 font-light select-none">|</span>

              {onReply && (
                <button
                  type="button"
                  onClick={() => onReply(message)}
                  className="inline-flex items-center gap-1 text-[11px] sm:text-xs text-slate-500 hover:text-[#1D4ED8] dark:hover:text-blue-400 font-semibold cursor-pointer"
                >
                  <Reply className="w-3 h-3 -scale-x-100" />
                  <span>Reply</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      id={`dome-msg-${message.id}`}
      className={`group relative flex flex-col transition-all ${
        message.type === 'question'
          ? 'px-0 py-0.5'
          : 'p-2.5 sm:p-3.5 rounded-xl bg-white dark:bg-[#0B1324] border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      {/* Quoted Reply Header */}
      {message.replyTo && (
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1.5 pb-1.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-bold text-[#1D4ED8] dark:text-blue-400 shrink-0">
              @{message.replyTo.userName}
            </span>
            <span className="truncate text-slate-600 dark:text-slate-300 font-medium">
              {message.replyTo.messageSnippet}
            </span>
          </div>
          <span className="text-[10px] text-slate-400 shrink-0 font-medium tabular-nums">
            {formattedTime}
          </span>
        </div>
      )}

      {/* Main Message Row */}
      <div className="flex gap-2 sm:gap-2.5 items-start">
        {/* User Avatar */}
        <div className="relative shrink-0 pt-0.5">
          <img
            src={
              message.userAvatar ||
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=96&auto=format&fit=crop&q=75'
            }
            alt={message.userName}
            loading="lazy"
            decoding="async"
            className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full object-cover ring-1 ${
              isStaffOrAdmin
                ? 'ring-[#F5B71A]'
                : 'ring-slate-200 dark:ring-slate-700'
            }`}
          />
        </div>

        {/* Message Content Body */}
        <div className="flex-1 min-w-0">
          {/* Top Line: Name/Badges left, Timestamp pinned top-right */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <UserBadgeItem
                name={message.userName}
                verified={hasPremium || isStaffOrAdmin || (message as any).verified}
                isPremium={hasPremium}
                isVip={isVip}
                isExpired={isMessageUserExpired}
                membershipTier={
                  isArbiter
                    ? 'OFFICIAL ARBITER'
                    : (message as any).membershipTier ||
                      (isVip ? 'VIP SCHOLAR' : isStaffOrAdmin ? 'VIP SCHOLAR' : hasPremium ? 'PREMIUM SCHOLAR' : 'FREE SCHOLAR')
                }
                subscriptionExpiry={(message as any).subscriptionExpiry}
                equippedBadge={effectiveEquippedBadge}
                role={(message as any).role}
                isStaffOrAdmin={isStaffOrAdmin}
                isCommunityManager={isCommunityManager}
                size="sm"
              />
            </div>

            <span className="shrink-0 pt-0.5 text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 font-medium tabular-nums whitespace-nowrap">
              {formattedTime}
            </span>
          </div>

          {/* Subline: School / University & Department */}
          {message.institution && (
            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">
                {message.institution}
                {message.department ? ` • ${message.department}` : ''}
              </span>
            </div>
          )}

          {/* Message Content: Question Challenge Card vs Announcement vs Normal */}
          {message.type === 'question' ? (
            <div className="mt-1.5 p-2.5 sm:p-3.5 bg-[#0B1324] border border-amber-500/40 rounded-xl text-white shadow-md space-y-2">
              <div className="flex items-center justify-between gap-1.5 flex-wrap pb-1.5 border-b border-white/10">
                <div className="flex items-center gap-1.5 font-bold text-[11px] sm:text-xs text-amber-300">
                  <Sparkles className="w-3.5 h-3.5 text-[#F5B71A] shrink-0" />
                  <span>Elimination Challenge #{message.competitionRef?.questionNumber || 1}</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-[#F5B71A] text-[#0F172A] font-bold text-[10px] whitespace-nowrap">
                    Survival Round
                  </span>
                  {(() => {
                    const canonicalQId = getCanonicalQuestionId(message);
                    const foundQuestion = questions?.find((q) => getCanonicalQuestionId(q) === canonicalQId) ||
                      (activeQuestion && getCanonicalQuestionId(activeQuestion) === canonicalQId ? activeQuestion : null);

                    const rawTargetTier =
                      (message as any).targetTier ||
                      message.competitionRef?.targetTier ||
                      foundQuestion?.targetTier ||
                      '';
                    const rawPlanName =
                      (message as any).targetPlanName ||
                      message.competitionRef?.targetPlanName ||
                      foundQuestion?.targetPlanName ||
                      '';
                    const rawSubPlan = (message as any).subscriptionPlan || '';
                    const allowFreePart =
                      (message as any).allowFreeParticipation === true ||
                      message.competitionRef?.allowFreeParticipation === true ||
                      foundQuestion?.allowFreeParticipation === true;

                    const effectivePlan = (rawPlanName || rawSubPlan || '').trim();
                    const planLower = effectivePlan.toLowerCase();
                    const tierLower = String(rawTargetTier).toLowerCase();

                    const isAllUsers = Boolean(
                      allowFreePart ||
                      tierLower === 'all' ||
                      tierLower === 'free' ||
                      planLower.includes('all user') ||
                      planLower.includes('open to all') ||
                      planLower.includes('all contender') ||
                      planLower.includes('free + premium') ||
                      planLower.includes('free users') ||
                      message.competitionRef?.allowFreeParticipation === true
                    );

                    if (isAllUsers) {
                      return (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 font-semibold text-[10px] sm:text-[11px] border border-emerald-500/35 whitespace-nowrap">
                          All Users (Free + Paid)
                        </span>
                      );
                    }

                    const isStrictVip = Boolean(
                      tierLower === 'vip' ||
                      planLower === 'vip only' ||
                      planLower === 'vip / titan only' ||
                      planLower.includes('titan vip') ||
                      planLower.includes('vip / titan') ||
                      (planLower.includes('titan') && !planLower.includes('all') && !planLower.includes('free'))
                    );

                    if (isStrictVip) {
                      return (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-semibold text-[10px] sm:text-[11px] border border-amber-500/35 whitespace-nowrap">
                          VIP Only
                        </span>
                      );
                    }

                    const displayPaidLabel =
                      effectivePlan &&
                      !effectivePlan.toLowerCase().includes('all') &&
                      !effectivePlan.toLowerCase().includes('free') &&
                      effectivePlan !== 'Open to All' &&
                      effectivePlan !== 'All Contenders'
                        ? effectivePlan
                        : 'Premium & VIP';

                    return (
                      <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-200 font-semibold text-[10px] sm:text-[11px] border border-blue-400/30 whitespace-nowrap">
                        {displayPaidLabel}
                      </span>
                    );
                  })()}
                  {(isStaffOrAdmin || isManagerOrAdmin) && (
                    <div className="flex items-center gap-1">
                      {onExtendTime && (
                        <button
                          type="button"
                          onClick={() => {
                            const qId = message.competitionRef?.questionId || message.id.replace(/^msg_sdq_/, '').replace(/^dome_msg_q_/, '');
                            onExtendTime(qId, 60);
                          }}
                          className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold border border-white/15 transition cursor-pointer"
                        >
                          +60s
                        </button>
                      )}
                      {onCloseQuestion && (
                        <button
                          type="button"
                          onClick={() => {
                            const qId = message.competitionRef?.questionId || message.id.replace(/^msg_sdq_/, '').replace(/^dome_msg_q_/, '');
                            onCloseQuestion(qId);
                          }}
                          className="px-2 py-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[10px] font-bold border border-rose-500/30 transition cursor-pointer"
                        >
                          End Time
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-xs sm:text-sm md:text-base font-bold text-white leading-snug">
                {message.competitionRef?.questionText || message.messageText}
              </div>

              <QuestionCardCountdown
                competitionRef={message.competitionRef}
                timestamp={message.timestamp}
              />

              {(() => {
                const canonicalQId = getCanonicalQuestionId(message);
                const foundQuestion = questions?.find((q) => getCanonicalQuestionId(q) === canonicalQId) ||
                  (activeQuestion && getCanonicalQuestionId(activeQuestion) === canonicalQId ? activeQuestion : null);
                const isExplicitClosed = message.competitionRef?.status === 'closed' || foundQuestion?.status === 'closed';
                const officialAnswer = foundQuestion?.correctAnswer || (message.competitionRef as any)?.correctAnswer;

                const isQuestionOpenToAll = Boolean(
                  (message.targetTier || '').toLowerCase() === 'all' ||
                  (message.targetTier || '').toLowerCase() === 'free' ||
                  message.allowFreeParticipation === true ||
                  (message.competitionRef?.targetTier || '').toLowerCase() === 'all' ||
                  (message.competitionRef?.targetTier || '').toLowerCase() === 'free' ||
                  message.competitionRef?.allowFreeParticipation === true ||
                  (foundQuestion?.targetTier || '').toLowerCase() === 'all' ||
                  (foundQuestion?.targetTier || '').toLowerCase() === 'free' ||
                  foundQuestion?.allowFreeParticipation === true ||
                  (message.targetPlanName || '').toLowerCase().includes('all user') ||
                  (message.targetPlanName || '').toLowerCase().includes('free + premium') ||
                  (message.targetPlanName || '').toLowerCase().includes('free users') ||
                  (message.targetPlanName || '').toLowerCase().includes('open to all') ||
                  (message.competitionRef?.targetPlanName || '').toLowerCase().includes('all user') ||
                  (message.competitionRef?.targetPlanName || '').toLowerCase().includes('free + premium') ||
                  (message.competitionRef?.targetPlanName || '').toLowerCase().includes('free users') ||
                  (message.competitionRef?.targetPlanName || '').toLowerCase().includes('open to all') ||
                  (foundQuestion?.targetPlanName || '').toLowerCase().includes('all user') ||
                  (foundQuestion?.targetPlanName || '').toLowerCase().includes('free + premium') ||
                  (foundQuestion?.targetPlanName || '').toLowerCase().includes('free users') ||
                  (foundQuestion?.targetPlanName || '').toLowerCase().includes('open to all')
                );

                const isFreeBlockedOnThisQuestion = isFreeScholar && !isManagerOrAdmin && !isQuestionOpenToAll;

                return (
                  <div className="space-y-2 pt-1">
                    {isExplicitClosed && officialAnswer && (
                      <div className="px-2.5 py-1.5 bg-emerald-500/10 rounded-lg border border-emerald-500/30 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                        <span className="text-slate-300 font-medium">Official Answer:</span>
                        <span className="font-bold text-emerald-300">{officialAnswer}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] text-slate-300 leading-snug">
                        {hasRepliedToQuestion
                          ? '1 attempt used. Normal chat below remains open.'
                          : isExplicitClosed
                          ? 'This challenge has concluded.'
                          : isFreeBlockedOnThisQuestion
                          ? 'Premium & VIP required to answer question cards.'
                          : isQuestionOpenToAll
                          ? 'Open to all tiers (1 attempt limit).'
                          : !isUserRegistered && !isManagerOrAdmin
                          ? 'Registration closed (Spectator mode).'
                          : !isUserStanding && !isManagerOrAdmin
                          ? 'Spectator mode (eliminated from season).'
                          : 'Reply to this card to submit your official answer (1 attempt).'}
                      </span>

                      {hasRepliedToQuestion ? (
                        <div className="px-2.5 py-1 bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-semibold rounded-lg flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Submitted (1/1)</span>
                        </div>
                      ) : isExplicitClosed ? (
                        <div className="px-2.5 py-1 bg-slate-800 border border-slate-700 text-slate-400 text-[11px] font-semibold rounded-lg">
                          Concluded
                        </div>
                      ) : isFreeBlockedOnThisQuestion ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (openWalletModal) openWalletModal('upgrade');
                          }}
                          className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-bold rounded-lg transition cursor-pointer flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3 text-amber-400" />
                          <span>Upgrade to Answer</span>
                        </button>
                      ) : !isUserRegistered && !isManagerOrAdmin && onOpenRegistration ? (
                        <button
                          type="button"
                          onClick={onOpenRegistration}
                          className="px-2.5 py-1 bg-[#1D4ED8] hover:bg-blue-500 text-white text-[11px] font-bold rounded-lg transition cursor-pointer flex items-center gap-1"
                        >
                          <UserCheck className="w-3 h-3" />
                          <span>Register</span>
                        </button>
                      ) : !isUserStanding && !isManagerOrAdmin ? (
                        <div className="px-2.5 py-1 bg-slate-800 border border-slate-700 text-slate-400 text-[11px] font-semibold rounded-lg flex items-center gap-1">
                          <Eye className="w-3 h-3" />
                          <span>Spectator</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setIsInlineReplying((prev) => !prev);
                            if (onReply) onReply(message);
                          }}
                          className="px-2.5 py-1 bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] text-[11px] sm:text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1"
                        >
                          <Reply className="w-3 h-3 -scale-x-100 stroke-[2.5]" />
                          <span>{isInlineReplying ? 'Close' : 'Reply with Answer'}</span>
                        </button>
                      )}
                    </div>

                    {isInlineReplying && !hasRepliedToQuestion && !isExplicitClosed && !isFreeBlockedOnThisQuestion && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const trimmed = inlineAnswerText.trim();
                          if (!trimmed || isInlineSubmitting) return;
                          setIsInlineSubmitting(true);
                          try {
                            let ok = true;
                            if (onAnswerSubmit) {
                              const result = await onAnswerSubmit(message, trimmed);
                              if (result === false) ok = false;
                            } else if (onReply) {
                              onReply(message);
                            }
                            if (ok) {
                              setInlineAnswerText('');
                              setIsInlineReplying(false);
                            }
                          } finally {
                            setIsInlineSubmitting(false);
                          }
                        }}
                        className="mt-1.5 p-2.5 bg-[#070E1D] rounded-xl border border-amber-500/40 space-y-2 text-left"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-[#F5B71A] flex items-center gap-1">
                            <Zap className="w-3.5 h-3.5" />
                            <span>Official Answer (1 Attempt)</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsInlineReplying(false)}
                            className="text-slate-400 hover:text-white text-[11px] px-1.5 py-0.5 rounded hover:bg-white/10 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={inlineAnswerText}
                            onChange={(e) => setInlineAnswerText(e.target.value)}
                            placeholder="Type exact answer..."
                            autoFocus
                            className="flex-1 min-w-0 bg-slate-900 border border-slate-700 focus:border-[#F5B71A] text-white rounded-lg px-2.5 py-1.5 text-xs sm:text-sm outline-hidden placeholder-slate-400"
                          />
                          <button
                            type="submit"
                            disabled={!inlineAnswerText.trim() || isInlineSubmitting}
                            className="px-3 py-1.5 bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-xs rounded-lg cursor-pointer disabled:opacity-40 transition shrink-0 flex items-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            <span>{isInlineSubmitting ? 'Sending...' : 'Submit'}</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="text-xs sm:text-sm font-normal text-slate-800 dark:text-slate-100 leading-relaxed break-words whitespace-pre-wrap mt-1">
              <span>{message.messageText}</span>
            </div>
          )}

          {/* Reactions Row */}
          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800">
            {Object.entries(reactions).map(([emoji, count]) => {
              const numericCount = typeof count === 'number'
                ? count
                : (count && typeof count === 'object' && (count as any).value !== undefined
                  ? Number((count as any).value)
                  : Number(count));
              if (isNaN(numericCount) || numericCount <= 0) return null;
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReact && onReact(message.id, emoji);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md text-[11px] font-bold border border-slate-200 dark:border-slate-700 cursor-pointer transition select-none tabular-nums"
                >
                  <span>{emoji}</span>
                  <span className="text-[11px] font-bold text-[#0F2761] dark:text-blue-300">{numericCount}</span>
                </button>
              );
            })}

            {['🔥', '❤️', '👏'].map(emoji => (
              <button
                key={emoji}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onReact && onReact(message.id, emoji);
                }}
                title={`React ${emoji}`}
                className="text-xs p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition cursor-pointer select-none"
              >
                {emoji}
              </button>
            ))}

            <span className="text-slate-300 dark:text-slate-700 font-light select-none">|</span>

            {onReply && (
              <button
                type="button"
                onClick={() => onReply(message)}
                className="inline-flex items-center gap-1 text-[11px] sm:text-xs text-slate-500 hover:text-[#1D4ED8] dark:hover:text-blue-400 font-semibold cursor-pointer"
                title="Reply to message"
              >
                <Reply className="w-3 h-3 -scale-x-100" />
                <span>Reply</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Floating Action Bar on Hover (Discord style) */}
      <div className="absolute right-3 top-1 hidden group-hover:flex items-center gap-0.5 p-1 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-md z-10">
        {/* Quick Emoji Reaction */}
        {COMMON_EMOJIS.slice(0, 3).map(emoji => (
          <button
            key={emoji}
            onClick={(e) => {
              e.stopPropagation();
              onReact && onReact(message.id, emoji);
            }}
            title={`React with ${emoji}`}
            className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-sm cursor-pointer transition active:scale-125 select-none"
          >
            {emoji}
          </button>
        ))}

        {/* Reply */}
        {onReply && (
          <button
            onClick={() => onReply(message)}
            title="Reply"
            className="p-1.5 text-slate-500 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition cursor-pointer"
          >
            <Reply className="w-3.5 h-3.5 -scale-x-100" />
          </button>
        )}

        {/* Mute User */}
        {isManagerOrAdmin && !isSelf && onMuteUser && (
          <button
            onClick={() => onMuteUser(message.userId, message.userName)}
            title="Mute User"
            className="p-1.5 text-slate-500 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition cursor-pointer"
          >
            <VolumeX className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Delete */}
        {(isManagerOrAdmin || isSelf) && onDelete && (
          <button
            onClick={() => onDelete(message.id)}
            title="Delete Message"
            className="p-1.5 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
