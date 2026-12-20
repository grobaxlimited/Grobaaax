import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { useApp, checkIsUserSubscribed } from '../../context/AppContext';
import {
  SchoolDomeMessage,
  SchoolDomeSeason,
  SchoolDomeQuestion,
  PRIMARY_SUPER_ADMIN_UID,
} from '../../types';
import { SchoolDomeMessageItem } from './SchoolDomeMessageItem';
import { SchoolDomeRulesModal } from './SchoolDomeRulesModal';
import { SchoolDomeContendersModal } from './SchoolDomeContendersModal';
import { SchoolDomeComposer } from './SchoolDomeComposer';
import { SchoolDomeRegistrationModal } from './SchoolDomeRegistrationModal';
import { SchoolDomeQuestionCard } from './SchoolDomeQuestionCard';
import { CreateSchoolDomeQuestionModal } from './CreateSchoolDomeQuestionModal';
import { SchoolDomeResultsTab } from './SchoolDomeResultsTab';
import { SchoolDomeEliminationSpinModal } from './SchoolDomeEliminationSpinModal';
import { useDevicePlatform } from '../../hooks/useDevicePlatform';
import {
  subscribeSchoolDomeActiveSeason,
  subscribeSchoolDomeActiveQuestion,
  subscribeSchoolDomeQuestions,
  subscribeSchoolDomeMessages,
  sendSchoolDomeMessage,
  reactSchoolDomeMessage,
  deleteSchoolDomeMessage,
  registerUserForSchoolDome,
  checkScholarSchoolDomePlanEligibility,
  closeSchoolDomeQuestion,
  extendSchoolDomeQuestionTime,
  pauseSchoolDomeSeason,
  resumeSchoolDomeSeason,
  isAnswerCorrect,
  getCanonicalQuestionId,
  ANSWER_DEADLINE_GRACE_MS,
  QUESTION_CLOSE_GRACE_MS,
  DEFAULT_INITIAL_SEASON,
  DEFAULT_INITIAL_QUESTION,
  DEFAULT_INITIAL_MESSAGES,
} from '../../lib/schoolDomeService';
import {
  getTodayLocalDateString,
  getSynchronousDailyChatUsage,
  getUserDailyChatUsage,
  recordUserDailyChatResponse,
  isSubscriptionExpired,
  auth,
  db,
  doc,
  onSnapshot,
} from '../../lib/firebase';
import {
  MessageSquare,
  Search,
  Volume2,
  VolumeX,
  ArrowDown,
  ChevronUp,
  ChevronDown,
  Radio,
  Sparkles,
  Shield,
  ArrowUpRight,
  Crown,
  Trophy,
  Swords,
  CheckCircle2,
  Eye,
  AlertCircle,
  UserCheck,
  ScrollText,
  Users,
  UserX,
  Pause,
  Play,
  X,
} from 'lucide-react';

// Web Audio API synthesizer for message chimes
function playAudioTone() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(659.25, ctx.currentTime);
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  } catch {
    // Suppressed audio error
  }
}

interface SchoolDomeViewProps {
  initialTab?: 'arena' | 'results';
}

export const SchoolDomeView: React.FC<SchoolDomeViewProps> = ({ initialTab = 'arena' }) => {
  const {
    currentUser,
    firebaseUser,
    role,
    isUserSubscribed,
    setWalletModalTab,
    setIsWalletModalOpen,
    openWalletModal,
  } = useApp();
  const { isIOS } = useDevicePlatform();

  const [currentSeason, setCurrentSeason] = useState<SchoolDomeSeason | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('grobax_school_dome_active_season');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed) return parsed;
        }
      }
    } catch {}
    return DEFAULT_INITIAL_SEASON;
  });
  const [activeQuestion, setActiveQuestion] = useState<SchoolDomeQuestion | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('grobax_school_dome_active_question');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.status === 'active') return parsed;
        }
      }
    } catch {}
    return DEFAULT_INITIAL_QUESTION?.status === 'active' ? DEFAULT_INITIAL_QUESTION : null;
  });
  const [messages, setMessages] = useState<SchoolDomeMessage[]>(() => {
    try {
      const cached = localStorage.getItem('grobax_school_dome_cached_messages');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((m: SchoolDomeMessage) => {
            if (m.id === 'dome_msg_q_13' && m.competitionRef && m.competitionRef.status === 'closed' && DEFAULT_INITIAL_QUESTION?.status === 'active') {
              return {
                ...m,
                competitionRef: {
                  ...m.competitionRef,
                  status: 'active',
                  endAt: DEFAULT_INITIAL_QUESTION.endAt,
                },
              };
            }
            return m;
          });
        }
      }
    } catch {}
    return DEFAULT_INITIAL_MESSAGES;
  });
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [isRegistrationModalOpen, setIsRegistrationModalOpen] = useState(false);
  const [isEliminationSpinModalOpen, setIsEliminationSpinModalOpen] = useState(false);
  const [pendingDomeSpins, setPendingDomeSpins] = useState<number>(0);
  const hasAutoPromptedEliminationSpinRef = useRef<Record<string, boolean>>({});
  const inFlightAnswerRef = useRef<Set<string>>(new Set());
  const submittedAnswersRef = useRef<
    Map<string, { submittedAt: number; status: 'pending' | 'correct' | 'wrong' | 'failed'; text: string; messageId: string }>
  >(new Map());
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [activeTab, setActiveTab] = useState<'arena' | 'results'>(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Subscriptions to Season, Active Question, and Messages
  useEffect(() => {
    const unsubSeason = subscribeSchoolDomeActiveSeason((season) => {
      setCurrentSeason(season);
    });

    const handleSeasonUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        setCurrentSeason((prev) => {
          if (!prev) return detail;
          const merged = { ...prev, ...detail };
          if (detail.id && detail.id !== prev.id) {
            setIsEliminationSpinModalOpen(false);
            setPendingDomeSpins(0);
            hasAutoPromptedEliminationSpinRef.current = {};
            inFlightAnswerRef.current.clear();
            submittedAnswersRef.current.clear();
            closingQuestionRef.current = null;
          }
          return merged;
        });
        if (detail.seasonNumber === 1 && !detail.firstQuestionLaunched && (detail.totalQuestionsLaunched || 0) === 0) {
          setActiveQuestion(null);
          setSeasonQuestions([]);
        }
      }
    };
    window.addEventListener('school_dome_season_updated', handleSeasonUpdated);

    const handleSeasonReset = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        setCurrentSeason(detail);
        setActiveQuestion(null);
        setSeasonQuestions([]);
        setReplyTarget(null);
        setIsEliminationSpinModalOpen(false);
        setPendingDomeSpins(0);
        hasAutoPromptedEliminationSpinRef.current = {};
        inFlightAnswerRef.current.clear();
        submittedAnswersRef.current.clear();
        closingQuestionRef.current = null;
      }
    };
    window.addEventListener('school_dome_season_reset', handleSeasonReset);

    const handleMessagesReset = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (Array.isArray(detail)) {
        setMessages(detail);
      }
    };
    window.addEventListener('school_dome_messages_reset', handleMessagesReset);

    const handleActiveQuestionUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setActiveQuestion(detail || null);
    };
    window.addEventListener('school_dome_active_question_updated', handleActiveQuestionUpdated);

    const handleMessageReacted = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && detail.messageId && detail.emoji) {
        setMessages(prev =>
          prev.map(m => {
            if (m.id !== detail.messageId) return m;
            const reactions = { ...(m.reactions || {}) };
            reactions[detail.emoji] = (Number(reactions[detail.emoji]) || 0) + 1;
            return { ...m, reactions };
          })
        );
      }
    };
    window.addEventListener('school_dome_message_reacted', handleMessageReacted);

    const handleMessagePosted = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && detail.id) {
        setMessages(prev => {
          const exists = prev.some(m => m.id === detail.id);
          return exists ? prev : [...prev, detail];
        });
      }
    };
    window.addEventListener('school_dome_message_posted', handleMessagePosted);

    const handleQuestionLaunched = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && detail.question) {
        setActiveQuestion(detail.question);
        setSeasonQuestions(prev => {
          const filtered = prev.filter(q => q.id !== detail.question.id);
          return [...filtered, detail.question].sort((a, b) => a.questionNumber - b.questionNumber);
        });
        if (detail.message) {
          setMessages(prev => {
            const exists = prev.some(m => m.id === detail.message.id);
            return exists ? prev : [...prev, detail.message];
          });
        }
      }
    };
    window.addEventListener('school_dome_question_launched', handleQuestionLaunched);

    return () => {
      unsubSeason();
      window.removeEventListener('school_dome_season_updated', handleSeasonUpdated);
      window.removeEventListener('school_dome_season_reset', handleSeasonReset);
      window.removeEventListener('school_dome_messages_reset', handleMessagesReset);
      window.removeEventListener('school_dome_active_question_updated', handleActiveQuestionUpdated);
      window.removeEventListener('school_dome_message_reacted', handleMessageReacted);
      window.removeEventListener('school_dome_message_posted', handleMessagePosted);
      window.removeEventListener('school_dome_question_launched', handleQuestionLaunched);
    };
  }, []);

  // Subscribe to live messages immediately so chats are visible right away
  useEffect(() => {
    const seasonId = currentSeason?.id || 'season_dome_1';
    const unsubMsg = subscribeSchoolDomeMessages(seasonId, (msgs) => {
      setMessages(prev => {
        // Merge with optimistic reaction state to prevent jitter during multi-clicks
        const map = new Map<string, SchoolDomeMessage>();
        msgs.forEach(m => map.set(m.id, m));
        prev.forEach(p => {
          if (!map.has(p.id)) {
            // CRITICAL: Preserve recent optimistic in-flight messages so they never disappear when Firestore snapshot arrives!
            if ((Date.now() - (p.timestamp || 0)) < 45000 && !p.isDeleted) {
              map.set(p.id, p);
            }
          } else {
            const existing = map.get(p.id)!;
            const mergedReactions = { ...(existing.reactions || {}) };
            if (p.reactions) {
              for (const [em, cnt] of Object.entries(p.reactions)) {
                mergedReactions[em] = Math.max(Number(mergedReactions[em]) || 0, Number(cnt) || 0);
              }
            }
            map.set(p.id, { ...existing, reactions: mergedReactions });
          }
        });
        const combined = Array.from(map.values()).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
        try {
          localStorage.setItem('grobax_school_dome_cached_messages', JSON.stringify(combined));
        } catch {}
        return combined;
      });
    });
    return () => unsubMsg();
  }, [currentSeason?.id]);

  const [seasonQuestions, setSeasonQuestions] = useState<SchoolDomeQuestion[]>(() => {
    return DEFAULT_INITIAL_QUESTION ? [DEFAULT_INITIAL_QUESTION] : [];
  });

  useEffect(() => {
    if (!currentSeason?.id) return;
    const unsubQ = subscribeSchoolDomeActiveQuestion(currentSeason.id, (q) => {
      if (!q) {
        setActiveQuestion(null);
        return;
      }
      const canonicalQId = getCanonicalQuestionId(q.id);
      const localAttempt = canonicalQId ? submittedAnswersRef.current.get(canonicalQId) : undefined;
      const cUid = auth.currentUser?.uid || currentUser?.id || (currentUser as any)?.uid;
      if (localAttempt && cUid && localAttempt.status !== 'failed') {
        const mergedReplied = Array.from(new Set([...(q.repliedUserIds || []), cUid]));
        const mergedSurvivors =
          localAttempt.status === 'correct'
            ? Array.from(new Set([...(q.survivorUserIds || []), cUid]))
            : q.survivorUserIds || [];
        const mergedEliminated =
          localAttempt.status === 'wrong'
            ? Array.from(new Set([...(q.eliminatedUserIds || []), cUid]))
            : q.eliminatedUserIds || [];
        setActiveQuestion({
          ...q,
          repliedUserIds: mergedReplied,
          survivorUserIds: mergedSurvivors,
          eliminatedUserIds: mergedEliminated,
        });
        return;
      }
      setActiveQuestion(q);
    });
    return () => unsubQ();
  }, [currentSeason?.id, currentUser?.id, (currentUser as any)?.uid]);

  useEffect(() => {
    if (!currentSeason?.id) return;
    const unsubAllQ = subscribeSchoolDomeQuestions(currentSeason.id, (list) => {
      setSeasonQuestions(list);
    });
    return () => unsubAllQ();
  }, [currentSeason?.id]);

  // Grobaax central subscription source of truth
  const membership = ((currentUser?.membershipTier || (currentUser as any)?.tierName || '') + '').toLowerCase().trim();
  const subTier = ((currentUser?.subscriptionTier || '') + '').toLowerCase().trim();
  const rawPlanId = ((currentUser?.activePlanId || (currentUser as any)?.planId || '') + '').toLowerCase().trim();
  const subPlanName = ((currentUser?.subscriptionPlan || '') + '').toLowerCase().trim();
  const plan = (rawPlanId || subPlanName || '').toLowerCase().trim();

  const isStaffOrAdmin =
    role === 'admin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'super_admin' ||
    currentUser?.role === 'community_manager' ||
    Boolean((currentUser as any)?.managerRole) ||
    firebaseUser?.uid === PRIMARY_SUPER_ADMIN_UID ||
    firebaseUser?.email === 'grobaxycompany@gmail.com' ||
    currentUser?.email === 'grobaxycompany@gmail.com' ||
    Boolean(currentUser?.name && currentUser.name.toLowerCase().includes('admin')) ||
    Boolean(currentUser?.name && currentUser.name.toLowerCase().includes('staff'));

  const isActivelySubscribed = isUserSubscribed || checkIsUserSubscribed(currentUser);
  const isUserExpired = !isStaffOrAdmin && isSubscriptionExpired(currentUser);

  const isVIP =
    !isUserExpired &&
    Boolean(
      isStaffOrAdmin ||
      currentUser?.isVip ||
      currentUser?.targetTier === 'vip' ||
      currentUser?.tierType === 'vip' ||
      currentUser?.gusTier === 'Titan' ||
      membership.includes('vip') ||
      membership.includes('titan') ||
      subTier.includes('vip') ||
      subTier.includes('titan') ||
      plan.includes('vip') ||
      plan.includes('titan') ||
      plan.includes('annual')
    );

  const hasExplicitPaidPlan = Boolean(
    isActivelySubscribed ||
    rawPlanId === 'plan_basic_naira' ||
    rawPlanId === 'plan_pro_naira' ||
    rawPlanId === 'plan_titan_naira' ||
    rawPlanId.includes('pro') ||
    rawPlanId.includes('basic') ||
    subPlanName.includes('champions pro') ||
    subPlanName.includes('scholar starter plan') ||
    subPlanName.includes('pro') ||
    subPlanName.includes('premium') ||
    membership.includes('premium') ||
    subTier.includes('premium') ||
    currentUser?.targetTier === 'premium' ||
    currentUser?.tierType === 'premium' ||
    currentUser?.isPremium === true ||
    (currentUser?.subscription && currentUser.subscription.status === 'active')
  );

  const isFreeMarker = Boolean(
    membership.includes('free') ||
    subTier.includes('free') ||
    subPlanName.includes('free') ||
    rawPlanId.includes('free') ||
    membership === 'starter scholar' ||
    membership === 'free scholar' ||
    membership === 'scholar' ||
    subTier === 'starter scholar' ||
    subTier === 'free scholar' ||
    subTier === 'scholar' ||
    subPlanName === 'free scholar'
  );

  const isPremium =
    !isUserExpired &&
    !isVIP &&
    (hasExplicitPaidPlan && !isFreeMarker);

  const isFreeScholar = !isStaffOrAdmin && !isVIP && !isPremium;

  const tierName: 'free' | 'premium' | 'vip' | 'admin' = isStaffOrAdmin
    ? 'admin'
    : isVIP
    ? 'vip'
    : isPremium
    ? 'premium'
    : 'free';

  const spinTierType: 'free' | 'premium' | 'vip' = isVIP ? 'vip' : isPremium ? 'premium' : 'free';

  // Keep refs synced so timer callbacks always read latest in-flight/local submission state
  const activeQuestionRef = useRef<SchoolDomeQuestion | null>(activeQuestion);
  const currentSeasonRef = useRef<SchoolDomeSeason | null>(currentSeason);
  useEffect(() => {
    activeQuestionRef.current = activeQuestion;
  }, [activeQuestion]);
  useEffect(() => {
    currentSeasonRef.current = currentSeason;
  }, [currentSeason]);

  // Real-time ticking sensor to display 0:00 immediately and trigger idempotent auto-close after grace window
  const [nowTick, setNowTick] = useState<number>(Date.now());
  const closingQuestionRef = useRef<string | null>(null);

  const finalizeExpiredQuestion = useCallback(
    (q: SchoolDomeQuestion) => {
      const canonicalQId = getCanonicalQuestionId(q.id);
      // Do NOT close locally or eliminate the user while their pre-deadline answer is still in flight
      if (canonicalQId && inFlightAnswerRef.current.has(canonicalQId)) {
        return;
      }
      if (closingQuestionRef.current === q.id) {
        return;
      }
      closingQuestionRef.current = q.id;

      const latestSeason = currentSeasonRef.current;
      const latestQuestion = activeQuestionRef.current;
      const cUid = currentUser?.id || (currentUser as any)?.uid;
      const cAltUid = (currentUser as any)?.uid || currentUser?.id;
      const localAttempt = canonicalQId ? submittedAnswersRef.current.get(canonicalQId) : undefined;

      const isStanding = Boolean(
        (cUid && latestSeason?.activeUserIds?.includes(cUid)) ||
          (cAltUid && latestSeason?.activeUserIds?.includes(cAltUid))
      );
      const hasSurvived = Boolean(
        localAttempt?.status === 'correct' ||
          (cUid && q.survivorUserIds?.includes(cUid)) ||
          (cAltUid && q.survivorUserIds?.includes(cAltUid)) ||
          (cUid && latestQuestion?.survivorUserIds?.includes(cUid)) ||
          (cAltUid && latestQuestion?.survivorUserIds?.includes(cAltUid))
      );
      const hasPendingAnswer = Boolean(localAttempt && localAttempt.status === 'pending');

      if (isStanding && !hasSurvived && !hasPendingAnswer) {
        setCurrentSeason((prev) => {
          if (!prev) return prev;
          const newActive = (prev.activeUserIds || []).filter((id) => id !== cUid && id !== cAltUid);
          const newEliminated = Array.from(new Set([...(prev.eliminatedUserIds || []), cUid]));
          const updated = { ...prev, activeUserIds: newActive, eliminatedUserIds: newEliminated };
          try {
            localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(updated));
          } catch {}
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('school_dome_season_updated', { detail: updated }));
          }
          return updated;
        });

        // Trigger elimination spin popup immediately for eligible Premium and VIP scholars
        if (spinTierType !== 'free') {
          if (latestSeason?.id) {
            hasAutoPromptedEliminationSpinRef.current[`${latestSeason.id}_${cUid}`] = true;
          }
          setTimeout(() => {
            setIsEliminationSpinModalOpen(true);
          }, 800);
        }
      }

      // Mark activeQuestion closed locally
      setActiveQuestion((prev) => (prev && prev.id === q.id ? { ...prev, status: 'closed' } : prev));

      // Close question and reconcile all recorded answers before elimination
      closeSchoolDomeQuestion(latestSeason?.id || 'season_dome_1', q.id).catch(() => {
        if (closingQuestionRef.current === q.id) {
          closingQuestionRef.current = null;
        }
      });
    },
    [currentUser?.id, (currentUser as any)?.uid, spinTierType]
  );

  useEffect(() => {
    if (!activeQuestion || activeQuestion.status !== 'active') return;
    const interval = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      const canonicalQId = getCanonicalQuestionId(activeQuestion.id);
      if (
        activeQuestion.endAt &&
        now >= activeQuestion.endAt + QUESTION_CLOSE_GRACE_MS &&
        !(canonicalQId && inFlightAnswerRef.current.has(canonicalQId))
      ) {
        finalizeExpiredQuestion(activeQuestion);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [activeQuestion?.id, activeQuestion?.status, activeQuestion?.endAt, finalizeExpiredQuestion]);

  // Auto-close active question once timer + brief settlement grace expires (never cancels in-flight submissions)
  useEffect(() => {
    if (!activeQuestion || activeQuestion.status !== 'active') return;
    if (closingQuestionRef.current === activeQuestion.id) return;

    const closeAt = activeQuestion.endAt + QUESTION_CLOSE_GRACE_MS;
    const diff = closeAt - Date.now();

    const timer = setTimeout(() => {
      finalizeExpiredQuestion(activeQuestion);
    }, Math.max(100, diff));

    return () => clearTimeout(timer);
  }, [
    activeQuestion?.id,
    activeQuestion?.status,
    activeQuestion?.endAt,
    finalizeExpiredQuestion,
  ]);

  // Daily Limits: Free (2), Premium (15), VIP (20), Admin/Manager (Unlimited)
  const maxDailyLimit = isStaffOrAdmin ? Infinity : isVIP ? 20 : isPremium ? 15 : 2;

  // Consistent daily date basis (YYYY-MM-DD in local time)
  const todayDate = useMemo(() => getTodayLocalDateString(), []);
  const activeUserId = currentUser?.id || currentUser?.uid || firebaseUser?.uid || 'guest';

  // Daily response count (Only increments on successful submission)
  const [dailyResponseCount, setDailyResponseCount] = useState<number>(() => {
    try {
      const syncVal = getSynchronousDailyChatUsage(activeUserId, todayDate);
      if (currentUser?.dailyQaUsage && currentUser.dailyQaUsage.date === todayDate) {
        return Math.max(syncVal, currentUser.dailyQaUsage.count || 0);
      }
      return syncVal;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (activeUserId && activeUserId !== 'guest') {
      const syncVal = getSynchronousDailyChatUsage(activeUserId, todayDate);
      let latestCount = syncVal;
      if (currentUser?.dailyQaUsage) {
        if (currentUser.dailyQaUsage.date === todayDate) {
          latestCount = Math.max(syncVal, currentUser.dailyQaUsage.count || 0);
        } else {
          latestCount = 0;
        }
      }
      setDailyResponseCount(latestCount);

      let isMounted = true;
      getUserDailyChatUsage(activeUserId, todayDate)
        .then((usage) => {
          if (isMounted) {
            if (usage.date === todayDate) {
              setDailyResponseCount((prev) => Math.max(prev, usage.count));
            } else {
              setDailyResponseCount(0);
            }
          }
        })
        .catch(() => {});

      return () => {
        isMounted = false;
      };
    }
  }, [activeUserId, todayDate, currentUser?.dailyQaUsage?.date, currentUser?.dailyQaUsage?.count]);

  const isLimitReached = !isStaffOrAdmin && dailyResponseCount >= maxDailyLimit;

  const [isRegistering, setIsRegistering] = useState(false);

  // Participation & Spectator Status (Users cannot participate or register any longer after the first question has been launched)
  const isRegistrationOpen = Boolean(
    currentSeason &&
    (currentSeason.status === 'active' || currentSeason.status === 'registration_open') &&
    !currentSeason.isRegistrationLocked &&
    !currentSeason.firstQuestionLaunched &&
    (currentSeason.totalQuestionsLaunched || 0) === 0 &&
    (currentSeason.currentQuestionNumber || 0) === 0 &&
    (!activeQuestion || activeQuestion.status === 'closed' || activeQuestion.seasonId !== currentSeason.id)
  );
  const currentUid = auth.currentUser?.uid || currentUser?.id || (currentUser as any)?.uid || '';
  const currentAltUid = (currentUser as any)?.uid || auth.currentUser?.uid || currentUser?.id || '';

  // Direct snapshot check on user's registration document to ensure instant recognition even if season array is updating
  const [isRegisteredInDb, setIsRegisteredInDb] = useState(false);

  useEffect(() => {
    if (!currentSeason?.id || !currentUid) {
      setIsRegisteredInDb(false);
      return;
    }
    const regDocRef = doc(db, 'school_dome_registrations', `${currentSeason.id}_${currentUid}`);
    const unsub = onSnapshot(
      regDocRef,
      (snap) => {
        setIsRegisteredInDb(snap.exists());
      },
      () => {
        setIsRegisteredInDb(false);
      }
    );
    return () => unsub();
  }, [currentSeason?.id, currentUid]);

  const isUserRegistered = Boolean(
    isRegisteredInDb ||
    (currentUid && currentSeason?.registeredUserIds?.includes(currentUid)) ||
    (currentAltUid && currentSeason?.registeredUserIds?.includes(currentAltUid))
  );
  const isUserEliminated = Boolean(
    (currentUid && currentSeason?.eliminatedUserIds?.includes(currentUid)) ||
    (currentAltUid && currentSeason?.eliminatedUserIds?.includes(currentAltUid))
  );
  // Standing means registered and not eliminated from the season
  // During active battles, ensure the scholar has not been eliminated and is in the active roster
  const isUserStanding = Boolean(
    isUserRegistered &&
    !isUserEliminated &&
    (!currentSeason?.firstQuestionLaunched ||
     !currentSeason?.activeUserIds ||
     currentSeason.activeUserIds.length === 0 ||
     currentSeason.activeUserIds.includes(currentUid) ||
     currentSeason.activeUserIds.includes(currentAltUid))
  );
  const isSpectator = !isStaffOrAdmin && (!isUserRegistered || isUserEliminated);

  // Check pending School Dome elimination spin bonus for eliminated Premium/VIP scholars
  useEffect(() => {
    if (!currentSeason?.id || !currentUid || !isUserEliminated || spinTierType === 'free') {
      setPendingDomeSpins(0);
      return;
    }

    let isMounted = true;
    const seasonKey = `${currentSeason.id}_${currentUid}`;

    const fetchSpinStatus = async () => {
      try {
        const res = await fetch(`/api/spin/school-dome/status/${currentSeason.id}/${currentUid}?tier=${spinTierType}`);
        const data = await res.json();
        if (isMounted && data.success) {
          const remaining = Number(data.spinsRemaining) || 0;
          setPendingDomeSpins(remaining);

          // If user has spins remaining and has not yet been prompted in this session, trigger popup automatically
          if (remaining > 0 && !hasAutoPromptedEliminationSpinRef.current[seasonKey]) {
            hasAutoPromptedEliminationSpinRef.current[seasonKey] = true;
            setIsEliminationSpinModalOpen(true);
          }
        }
      } catch (e) {
        console.warn('[SchoolDome] Spin status check fallback:', e);
      }
    };

    fetchSpinStatus();

    return () => {
      isMounted = false;
    };
  }, [currentSeason?.id, currentUid, isUserEliminated, spinTierType]);

  const handleRegister = async () => {
    if (!currentSeason?.id || isRegistering) return;
    if (!isRegistrationOpen) {
      setArenaNotice({
        message: 'Registration is closed after the first question has been launched.',
      });
      return;
    }
    try {
      setIsRegistering(true);
      const res = await registerUserForSchoolDome(currentSeason.id, currentUser);
      if (res.success) {
        setCurrentSeason((prev) => {
          if (!prev) return prev;
          const reg = Array.from(new Set([...(prev.registeredUserIds || []), currentUid]));
          const act = Array.from(new Set([...(prev.activeUserIds || []), currentUid]));
          const updated = { ...prev, registeredUserIds: reg, activeUserIds: act };
          try {
            localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(updated));
            window.dispatchEvent(new CustomEvent('school_dome_season_updated', { detail: updated }));
          } catch {}
          return updated;
        });
      } else {
        setArenaNotice({ message: res.message || 'Unable to complete registration right now.' });
      }
    } catch (err: any) {
      console.error('Registration failed:', err);
    } finally {
      setIsRegistering(false);
    }
  };

  const handleOpenUpgrade = () => {
    if (openWalletModal) {
      openWalletModal('upgrade');
    } else if (setWalletModalTab && setIsWalletModalOpen) {
      setWalletModalTab('upgrade');
      setIsWalletModalOpen(true);
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [replyTarget, setReplyTarget] = useState<SchoolDomeMessage | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [isCreateQuestionModalOpen, setIsCreateQuestionModalOpen] = useState(false);
  const [isContendersModalOpen, setIsContendersModalOpen] = useState(false);
  const [isTogglingPauseSeason, setIsTogglingPauseSeason] = useState(false);
  const [arenaNotice, setArenaNotice] = useState<{ message: string; showUpgrade?: boolean } | null>(null);

  const handleTogglePauseSeason = async () => {
    if (!currentSeason || !isStaffOrAdmin || isTogglingPauseSeason) return;
    try {
      setIsTogglingPauseSeason(true);
      if (currentSeason.status === 'paused') {
        await resumeSchoolDomeSeason(currentSeason.id, currentUser.id, currentUser.name);
      } else {
        await pauseSchoolDomeSeason(currentSeason.id, currentUser.id, currentUser.name);
      }
    } catch (err: any) {
      setArenaNotice({ message: err.message || 'Failed to update season status.' });
    } finally {
      setIsTogglingPauseSeason(false);
    }
  };

  // Filter messages by search query and completely hide automated Arbiter question conclusion & verification spam
  const filteredMessages = useMemo(() => {
    return messages.filter((m) => {
      if (!m || typeof m !== 'object') return false;
      // Filter out empty/corrupt messages
      if (!m.messageText && !m.competitionRef && m.type !== 'question') return false;

      // 1. Hide automated Arbiter question conclusion, answer verification, and elimination notifications
      const mUserName = String(m.userName || '').toLowerCase();
      const isArbiter =
        m.userId === 'grobax_arbiter' ||
        mUserName.includes('arbiter');

      if (isArbiter) {
        const text = m.messageText || '';
        // Hide round conclusion messages, official answers, correct announcements, knockouts, and ticket spam
        if (
          text.includes('CONCLUDED!') ||
          text.includes('Official Answer') ||
          text.includes('solved Question #') ||
          text.includes('advances to the next battle') ||
          text.includes('KNOCKED OUT:') ||
          text.includes('has been eliminated') ||
          text.includes('has entered the Arena') ||
          text.includes('winner slots for Question #')
        ) {
          return false;
        }
      }

      // 2. Search query filter
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        Boolean(m.messageText && String(m.messageText).toLowerCase().includes(q)) ||
        Boolean(m.userName && String(m.userName).toLowerCase().includes(q)) ||
        Boolean(m.institution && String(m.institution).toLowerCase().includes(q))
      );
    });
  }, [messages, searchQuery]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const hasInitialScrolledRef = useRef(false);

  const scrollToBottom = useCallback((smooth = false) => {
    if (scrollContainerRef.current) {
      if (smooth) {
        scrollContainerRef.current.scrollTo({
          top: scrollContainerRef.current.scrollHeight,
          behavior: 'smooth',
        });
      } else {
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      }
    } else if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    }
    setShowScrollBottom(false);
  }, []);

  // Instant positioning callback ref: directly snaps to the bottom as soon as container mounts
  const setScrollContainerRef = useCallback((node: HTMLDivElement | null) => {
    scrollContainerRef.current = node;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, []);

  // Reset scroll flag when switching between Arena and Champions
  useEffect(() => {
    if (activeTab === 'arena') {
      hasInitialScrolledRef.current = false;
    }
  }, [activeTab]);

  // Direct instant display of last chat on load - no smooth scrolling from top to bottom
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || filteredMessages.length === 0) return;

    if (!hasInitialScrolledRef.current) {
      container.scrollTop = container.scrollHeight;
      hasInitialScrolledRef.current = true;

      const frameId = requestAnimationFrame(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        }
      });
      const timerId = setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        }
      }, 50);

      return () => {
        cancelAnimationFrame(frameId);
        clearTimeout(timerId);
      };
    } else if (!showScrollBottom) {
      // Keep pinned to latest chat without scrolling from the top
      container.scrollTop = container.scrollHeight;
    }
  }, [filteredMessages.length, showScrollBottom, activeTab]);

  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 200;
    setShowScrollBottom(!isNearBottom);
  };

  const hasUserRepliedToQuestionMessage = useCallback((msg: SchoolDomeMessage): boolean => {
    if (!msg || msg.type !== 'question') return false;

    // Resolve current user ID accurately
    const cUid = currentUser?.id || (currentUser as any)?.uid;
    if (!cUid) return false;
    const cAltUid = (currentUser as any)?.uid || currentUser?.id;

    // Resolve question identifiers
    const canonicalQId = getCanonicalQuestionId(msg);
    const qNumber = msg.competitionRef?.questionNumber || msg.questionNumber;

    // 0. Check local pending/recorded submission lock first (prevents rapid duplicate taps)
    if (canonicalQId) {
      const localAttempt = submittedAnswersRef.current.get(canonicalQId);
      if (localAttempt && localAttempt.status !== 'failed') {
        return true;
      }
    }

    // 1. Check if user's UID is in question message's repliedUserIds
    const msgReplied = msg.competitionRef?.repliedUserIds;
    if (Array.isArray(msgReplied) && (msgReplied.includes(cUid) || (cAltUid && msgReplied.includes(cAltUid)))) {
      return true;
    }

    // 2. Check if user's UID is in activeQuestion's repliedUserIds (only for matching question)
    if (activeQuestion && canonicalQId && getCanonicalQuestionId(activeQuestion) === canonicalQId) {
      if (Array.isArray(activeQuestion.repliedUserIds) && (activeQuestion.repliedUserIds.includes(cUid) || (cAltUid && activeQuestion.repliedUserIds.includes(cAltUid)))) {
        return true;
      }
    }

    // 3. Check if user's UID is in seasonQuestions' matching repliedUserIds
    if (seasonQuestions && seasonQuestions.length > 0 && canonicalQId) {
      const matchingQ = seasonQuestions.find((q) => getCanonicalQuestionId(q) === canonicalQId);
      if (matchingQ && Array.isArray(matchingQ.repliedUserIds) && (matchingQ.repliedUserIds.includes(cUid) || (cAltUid && matchingQ.repliedUserIds.includes(cAltUid)))) {
        return true;
      }
    }

    // 4. Check if the user has an actual evaluated answer (isAnswer: true) targeting this specific question in the chat feed
    const hasAnswerInChat = messages.some((m) => {
      const isUser = m.userId === cUid || (cAltUid && m.userId === cAltUid);
      if (!isUser) return false;
      // Must be an actual evaluated answer attempt, not casual chatting
      if (!m.isAnswer) return false;
      const mQId = getCanonicalQuestionId(m.questionId || m);
      if (canonicalQId && mQId && mQId === canonicalQId) {
        return true;
      }
      if (m.replyTo?.id) {
        const replyTargetQId = getCanonicalQuestionId(m.replyTo.id);
        if (canonicalQId && replyTargetQId && replyTargetQId === canonicalQId) {
          return true;
        }
      }
      if ((m.replyTo as any)?.questionId) {
        const targetQId = getCanonicalQuestionId((m.replyTo as any).questionId);
        if (canonicalQId && targetQId && targetQId === canonicalQId) {
          return true;
        }
      }
      return false;
    });

    if (hasAnswerInChat) return true;

    return false;
  }, [currentUser?.id, (currentUser as any)?.uid, activeQuestion, seasonQuestions, messages]);

  const hasRepliedToTarget = useMemo(() => {
    if (!replyTarget || replyTarget.type !== 'question') return false;
    return hasUserRepliedToQuestionMessage(replyTarget);
  }, [replyTarget, hasUserRepliedToQuestionMessage]);

  // Subscription plan eligibility for the active question
  const questionPlanEligibility = useMemo(() => {
    return checkScholarSchoolDomePlanEligibility(currentUser, activeQuestion);
  }, [currentUser, activeQuestion]);

  // Subscription plan eligibility for the current reply target
  const replyTargetPlanEligibility = useMemo(() => {
    if (!replyTarget || replyTarget.type !== 'question') {
      return { isEligible: true, userPlanName: '', requiredPlanText: '' };
    }
    const targetQId =
      replyTarget.competitionRef?.questionId ||
      replyTarget.id.replace(/^dome_msg_q_/, '').replace(/^msg_sdq_/, '');
    const qObj =
      (activeQuestion && (activeQuestion.id === targetQId || getCanonicalQuestionId(activeQuestion) === getCanonicalQuestionId(targetQId)))
        ? activeQuestion
        : (seasonQuestions?.find(q => q.id === targetQId || getCanonicalQuestionId(q) === getCanonicalQuestionId(targetQId)) || {
            id: targetQId,
            targetTier: replyTarget.targetTier || replyTarget.competitionRef?.targetTier,
            targetPlanName: replyTarget.targetPlanName || replyTarget.competitionRef?.targetPlanName,
            allowedPlanIds: replyTarget.allowedPlanIds || replyTarget.competitionRef?.allowedPlanIds,
            allowFreeParticipation: replyTarget.allowFreeParticipation || replyTarget.competitionRef?.allowFreeParticipation,
          } as any);
    return checkScholarSchoolDomePlanEligibility(currentUser, qObj);
  }, [replyTarget, activeQuestion, seasonQuestions, currentUser]);

  const handleSendMessage = async (text: string, replyTo?: SchoolDomeMessage['replyTo']): Promise<boolean> => {
    // Capture submission timestamp immediately when user submits (NOT after network latency)
    const submittedAt = Date.now();

    // Whenever admin clicks End Season, typing is strictly unavailable for regular users; admin remains open
    if (currentSeason?.status === 'ended' && !isStaffOrAdmin) {
      return false;
    }

    // Whenever season is paused, typing and answers are strictly locked for regular users; admin announcements remain open
    if (currentSeason?.status === 'paused' && !isStaffOrAdmin) {
      return false;
    }

    // Non-registered or eliminated users can spectate but cannot type/participate
    if (!isStaffOrAdmin && isSpectator) {
      return false;
    }

    // Check if this message is specifically targeting a question card
    const activeQCanonicalId = activeQuestion ? getCanonicalQuestionId(activeQuestion.id) : '';
    const replyRawQId = (replyTo as any)?.questionId || replyTo?.id || '';
    const targetQCanonicalId = replyRawQId ? getCanonicalQuestionId(replyRawQId) : '';

    let targetQuestionObj: SchoolDomeQuestion | null = null;
    if (
      activeQuestion &&
      ((activeQCanonicalId && targetQCanonicalId && activeQCanonicalId === targetQCanonicalId) ||
        replyTo?.id === activeQuestion.id ||
        replyTo?.id === `msg_${activeQuestion.id}` ||
        (replyTo as any)?.questionId === activeQuestion.id ||
        messages.some((m) => m.id === replyTo?.id && m.type === 'question' && getCanonicalQuestionId(m) === activeQCanonicalId))
    ) {
      targetQuestionObj = activeQuestion;
    } else if (replyTo?.id || (replyTo as any)?.questionId) {
      // First look up the authoritative question object in seasonQuestions by canonical ID
      const matchedFromSeasonQ = targetQCanonicalId
        ? seasonQuestions.find((q) => getCanonicalQuestionId(q) === targetQCanonicalId)
        : undefined;
      if (matchedFromSeasonQ) {
        targetQuestionObj = matchedFromSeasonQ;
      } else {
        const qMsg = messages.find((m) => m.id === replyTo?.id && m.type === 'question');
        if (qMsg?.competitionRef) {
          targetQuestionObj = {
            id: qMsg.competitionRef.questionId,
            seasonId: currentSeason?.id || 'season_dome_1',
            questionNumber: qMsg.competitionRef.questionNumber,
            questionText: qMsg.competitionRef.questionText,
            correctAnswer: qMsg.competitionRef.correctAnswer,
            acceptedAlternativeAnswers: (qMsg.competitionRef as any).acceptedAlternativeAnswers || [],
            timeLimitSeconds: qMsg.competitionRef.timeLimitSeconds || 300,
            startAt: qMsg.competitionRef.startAt || qMsg.timestamp,
            endAt: qMsg.competitionRef.endAt || qMsg.timestamp + 300000,
            status: qMsg.competitionRef.status || 'active',
            survivorUserIds: (qMsg.competitionRef as any).survivorUserIds || [],
            eliminatedUserIds: (qMsg.competitionRef as any).eliminatedUserIds || [],
            repliedUserIds: qMsg.competitionRef.repliedUserIds || [],
            totalSubmissionsCount: 0,
            createdAt: qMsg.timestamp || Date.now(),
            targetTier: qMsg.targetTier || qMsg.competitionRef.targetTier,
            targetPlanName: qMsg.targetPlanName || qMsg.competitionRef.targetPlanName,
            allowedPlanIds: qMsg.allowedPlanIds || qMsg.competitionRef.allowedPlanIds,
            allowFreeParticipation: qMsg.allowFreeParticipation || qMsg.competitionRef.allowFreeParticipation,
          };
        } else if (activeQuestion && (targetQCanonicalId.includes('dome_q_') || targetQCanonicalId.includes('sdq_'))) {
          targetQuestionObj = activeQuestion;
        }
      }
    }

    const isTargetingAnyQuestion = Boolean(targetQuestionObj);
    const canonicalTargetQId = targetQuestionObj ? getCanonicalQuestionId(targetQuestionObj.id) : '';

    // Prevent replying twice or double-submitting while an answer is in flight
    if (isTargetingAnyQuestion && targetQuestionObj) {
      const qPlanEligibility = checkScholarSchoolDomePlanEligibility(currentUser, targetQuestionObj);
      if (!qPlanEligibility.isEligible && !isStaffOrAdmin) {
        setArenaNotice({
          message:
            qPlanEligibility.reason ||
            `Question restricted to ${qPlanEligibility.requiredPlanText}. Upgrade to participate in question challenges.`,
          showUpgrade: true,
        });
        setReplyTarget(null);
        return false;
      }

      if (canonicalTargetQId && inFlightAnswerRef.current.has(canonicalTargetQId)) {
        setArenaNotice({
          message: 'Your answer is being submitted right now. Please wait a moment.',
        });
        return false;
      }

      const existingLocalAttempt = canonicalTargetQId ? submittedAnswersRef.current.get(canonicalTargetQId) : undefined;
      const targetQMsg =
        messages.find(
          (m) =>
            m.id === replyTo?.id ||
            (m.competitionRef?.questionId &&
              (`dome_msg_q_${m.competitionRef.questionId}` === replyTo?.id ||
                `msg_sdq_${m.competitionRef.questionId}` === replyTo?.id))
        ) ||
        ({
          id: `msg_${targetQuestionObj.id}`,
          type: 'question',
          competitionRef: { questionId: targetQuestionObj.id, repliedUserIds: targetQuestionObj.repliedUserIds },
        } as any);

      if (
        (existingLocalAttempt && existingLocalAttempt.status !== 'failed') ||
        (targetQMsg && hasUserRepliedToQuestionMessage(targetQMsg))
      ) {
        setArenaNotice({
          message: `You already submitted your answer for Question #${targetQuestionObj.questionNumber || 1} (1 attempt per card). Normal chat remains open.`,
        });
        setReplyTarget(null);
        return false;
      }

      // Check deadline locally with grace window so genuinely expired questions don't send dead requests
      if (targetQuestionObj.endAt && submittedAt > targetQuestionObj.endAt + ANSWER_DEADLINE_GRACE_MS) {
        setArenaNotice({
          message: `Time expired for Question #${targetQuestionObj.questionNumber || 1} before your answer was submitted.`,
        });
        setReplyTarget(null);
        return false;
      }
    }

    const resolvedUserPlan = checkScholarSchoolDomePlanEligibility(currentUser, null);
    const cUid = currentUser?.id || (currentUser as any)?.uid;
    const cAltUid = (currentUser as any)?.uid || currentUser?.id;

    const newMessage: SchoolDomeMessage = {
      id: 'sdm_' + submittedAt + '_' + Math.random().toString(36).substring(2, 6),
      seasonId: currentSeason?.id || 'season_dome_1',
      userId: currentUser.id,
      userName:
        isStaffOrAdmin && !currentUser.name.includes('Support')
          ? `${currentUser.name} 💎 | Moderator`
          : currentUser.name,
      userAvatar:
        currentUser.avatar ||
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      institution: currentUser.institution || 'Grobaax Scholar',
      department: currentUser.department,
      level: currentUser.level,
      isPremium: isVIP || isPremium || isStaffOrAdmin,
      isVip: isVIP,
      membershipTier: isVIP
        ? 'VIP SCHOLAR'
        : isPremium
        ? 'PREMIUM SCHOLAR'
        : isStaffOrAdmin
        ? 'VIP SCHOLAR'
        : 'FREE SCHOLAR',
      subscriptionTier: isUserExpired ? 'free' : currentUser.subscriptionTier || (isVIP ? 'vip' : isPremium ? 'premium' : 'free'),
      subscriptionPlan: isUserExpired ? 'Free Scholar' : currentUser.subscriptionPlan || resolvedUserPlan.userPlanName,
      planId: isUserExpired ? '' : currentUser.activePlanId || (currentUser as any).planId || resolvedUserPlan.userPlanId,
      equippedBadge: currentUser.equippedBadge,
      messageText: text,
      timestamp: submittedAt,
      type: 'normal',
      replyTo,
      reactions: {},
    };

    const isRegisteredForAnswer = Boolean(
      isUserRegistered ||
        (cUid && currentSeason?.registeredUserIds?.includes(cUid)) ||
        (cAltUid && currentSeason?.registeredUserIds?.includes(cAltUid)) ||
        currentUser?.id === 'user_student'
    );
    const isStandingForAnswer = Boolean(
      isRegisteredForAnswer &&
        !currentSeason?.eliminatedUserIds?.includes(cUid) &&
        !(cAltUid && currentSeason?.eliminatedUserIds?.includes(cAltUid))
    );
    const shouldEvaluateAsAnswer = Boolean(
      isTargetingAnyQuestion &&
        targetQuestionObj &&
        (isStandingForAnswer || isStaffOrAdmin) &&
        (!targetQuestionObj.endAt || submittedAt <= targetQuestionObj.endAt + ANSWER_DEADLINE_GRACE_MS)
    );

    if (shouldEvaluateAsAnswer && targetQuestionObj && canonicalTargetQId) {
      // Lock submission synchronously so neither double-clicks nor timer expiry interfere
      inFlightAnswerRef.current.add(canonicalTargetQId);
      submittedAnswersRef.current.set(canonicalTargetQId, {
        submittedAt,
        status: 'pending',
        text,
        messageId: newMessage.id,
      });
      setIsSubmittingAnswer(true);

      // Attach answer metadata; only optimistically mark evalStatus when official correctAnswer is actually present
      newMessage.isAnswer = true;
      newMessage.questionId = targetQuestionObj.id;
      newMessage.questionNumber = targetQuestionObj.questionNumber;
      if (targetQuestionObj.correctAnswer) {
        const preliminaryCorrect = isAnswerCorrect(
          text,
          targetQuestionObj.correctAnswer,
          targetQuestionObj.acceptedAlternativeAnswers
        );
        newMessage.isCorrect = preliminaryCorrect;
        newMessage.evalStatus = preliminaryCorrect ? 'correct' : 'wrong';
      }

      // Immediately mark as replied in local feed so button switches to Submitted (1/1)
      setReplyTarget(null);
      setActiveQuestion((prev) => {
        if (!prev || getCanonicalQuestionId(prev.id) !== canonicalTargetQId) return prev;
        return {
          ...prev,
          repliedUserIds: Array.from(new Set([...(prev.repliedUserIds || []), cUid])),
        };
      });
      setMessages((prev) => {
        const withReplyFlag = prev.map((m) => {
          if (m.type === 'question' && getCanonicalQuestionId(m) === canonicalTargetQId) {
            const prevReplied = m.competitionRef?.repliedUserIds || [];
            return {
              ...m,
              competitionRef: {
                ...m.competitionRef!,
                repliedUserIds: Array.from(new Set([...prevReplied, cUid])),
              },
            };
          }
          return m;
        });
        const exists = withReplyFlag.some((m) => m.id === newMessage.id);
        const updated = exists ? withReplyFlag : [...withReplyFlag, newMessage];
        try {
          localStorage.setItem('grobax_school_dome_cached_messages', JSON.stringify(updated));
        } catch {}
        return updated;
      });

      if (soundEnabled) {
        playAudioTone();
      }
      requestAnimationFrame(() => {
        scrollToBottom(false);
      });

      try {
        const res = await sendSchoolDomeMessage(newMessage, currentSeason, targetQuestionObj, currentUser, {
          submittedAt,
          altUserId: cAltUid,
          isRegisteredHint: isUserRegistered,
        });

        if (res.outcome === 'survived') {
          submittedAnswersRef.current.set(canonicalTargetQId, {
            submittedAt,
            status: 'correct',
            text,
            messageId: newMessage.id,
          });
          setActiveQuestion((prev) => {
            if (!prev || getCanonicalQuestionId(prev.id) !== canonicalTargetQId) return prev;
            return {
              ...prev,
              survivorUserIds: Array.from(new Set([...(prev.survivorUserIds || []), cUid])),
              repliedUserIds: Array.from(new Set([...(prev.repliedUserIds || []), cUid])),
            };
          });
          setMessages((prev) =>
            prev.map((m) =>
              m.id === newMessage.id ? { ...m, isAnswer: true, isCorrect: true, evalStatus: 'correct' } : m
            )
          );
          setArenaNotice({
            message: `Answer accepted for Question #${targetQuestionObj.questionNumber || 1}! You survived this round.`,
          });
          return true;
        }

        if (res.outcome === 'eliminated') {
          submittedAnswersRef.current.set(canonicalTargetQId, {
            submittedAt,
            status: 'wrong',
            text,
            messageId: newMessage.id,
          });
          setActiveQuestion((prev) => {
            if (!prev || getCanonicalQuestionId(prev.id) !== canonicalTargetQId) return prev;
            return {
              ...prev,
              eliminatedUserIds: Array.from(new Set([...(prev.eliminatedUserIds || []), cUid])),
              repliedUserIds: Array.from(new Set([...(prev.repliedUserIds || []), cUid])),
            };
          });
          setMessages((prev) =>
            prev.map((m) =>
              m.id === newMessage.id ? { ...m, isAnswer: true, isCorrect: false, evalStatus: 'wrong' } : m
            )
          );
          if (!isStaffOrAdmin) {
            setCurrentSeason((prev) => {
              if (!prev) return prev;
              const newActive = (prev.activeUserIds || []).filter((id) => id !== cUid && id !== cAltUid);
              const newEliminated = Array.from(new Set([...(prev.eliminatedUserIds || []), cUid]));
              const updated = { ...prev, activeUserIds: newActive, eliminatedUserIds: newEliminated };
              try {
                localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(updated));
              } catch {}
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('school_dome_season_updated', { detail: updated }));
              }
              return updated;
            });

            if (spinTierType !== 'free') {
              if (currentSeason?.id) {
                hasAutoPromptedEliminationSpinRef.current[`${currentSeason.id}_${cUid}`] = true;
              }
              setTimeout(() => {
                setIsEliminationSpinModalOpen(true);
              }, 800);
            }
          }
          return true;
        }

        if (res.outcome === 'duplicate') {
          submittedAnswersRef.current.set(canonicalTargetQId, {
            submittedAt,
            status: res.isCorrect ? 'correct' : 'wrong',
            text,
            messageId: newMessage.id,
          });
          setMessages((prev) => prev.filter((m) => m.id !== newMessage.id));
          setArenaNotice({
            message: res.reason || 'Your answer for this question was already recorded.',
          });
          return true;
        }

        if (res.outcome === 'expired') {
          submittedAnswersRef.current.delete(canonicalTargetQId);
          setMessages((prev) => prev.filter((m) => m.id !== newMessage.id));
          setArenaNotice({
            message: res.reason || 'Time expired before your answer was submitted.',
          });
          return false;
        }

        if (res.outcome === 'ineligible_plan') {
          submittedAnswersRef.current.delete(canonicalTargetQId);
          setMessages((prev) => prev.filter((m) => m.id !== newMessage.id));
          setArenaNotice({
            message: res.reason || 'Upgrade your plan to answer this question challenge.',
            showUpgrade: true,
          });
          return false;
        }

        return true;
      } catch (err: any) {
        console.warn('School Dome answer submission notice:', err);
        submittedAnswersRef.current.set(canonicalTargetQId, {
          submittedAt,
          status: 'failed',
          text,
          messageId: newMessage.id,
        });
        // Roll back optimistic replied flag so user can retry immediately without false elimination
        setMessages((prev) =>
          prev
            .filter((m) => m.id !== newMessage.id)
            .map((m) => {
              if (m.type === 'question' && getCanonicalQuestionId(m) === canonicalTargetQId) {
                return {
                  ...m,
                  competitionRef: {
                    ...m.competitionRef!,
                    repliedUserIds: (m.competitionRef?.repliedUserIds || []).filter(
                      (id) => id !== cUid && id !== cAltUid
                    ),
                  },
                };
              }
              return m;
            })
        );
        setActiveQuestion((prev) => {
          if (!prev || getCanonicalQuestionId(prev.id) !== canonicalTargetQId) return prev;
          return {
            ...prev,
            repliedUserIds: (prev.repliedUserIds || []).filter((id) => id !== cUid && id !== cAltUid),
          };
        });
        setArenaNotice({
          message: err?.message || 'Network delay prevented recording your answer. Please tap Submit to retry.',
        });
        return false;
      } finally {
        inFlightAnswerRef.current.delete(canonicalTargetQId);
        setIsSubmittingAnswer(inFlightAnswerRef.current.size > 0);
      }
    }

    // Normal chat message (instant 0ms drop path)
    setMessages((prev) => {
      const exists = prev.some((m) => m.id === newMessage.id);
      if (exists) return prev;
      const updated = [...prev, newMessage];
      try {
        localStorage.setItem('grobax_school_dome_cached_messages', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    if (soundEnabled) {
      playAudioTone();
    }

    requestAnimationFrame(() => {
      scrollToBottom(false);
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('school_dome_message_posted', { detail: newMessage }));
    }

    sendSchoolDomeMessage(newMessage, currentSeason, activeQuestion, currentUser, {
      submittedAt,
      altUserId: cAltUid,
      isRegisteredHint: isUserRegistered,
    }).catch((err) => {
      console.warn('School Dome message sync notice:', err);
    });
    return true;
  };

  const handleAnswerSubmit = async (msg: SchoolDomeMessage, answerText: string): Promise<boolean> => {
    const canonicalQId = getCanonicalQuestionId(msg);
    const qObj: SchoolDomeQuestion | null =
      (activeQuestion && getCanonicalQuestionId(activeQuestion) === canonicalQId ? activeQuestion : null) ||
      seasonQuestions?.find((q) => getCanonicalQuestionId(q) === canonicalQId) ||
      ({
        id: msg.competitionRef?.questionId || msg.id,
        targetTier: msg.targetTier || msg.competitionRef?.targetTier,
        targetPlanName: msg.targetPlanName || msg.competitionRef?.targetPlanName,
        allowedPlanIds: msg.allowedPlanIds || msg.competitionRef?.allowedPlanIds,
        allowFreeParticipation: msg.allowFreeParticipation || msg.competitionRef?.allowFreeParticipation,
      } as any);

    const planCheck = checkScholarSchoolDomePlanEligibility(currentUser, qObj);
    if (!planCheck.isEligible && !isStaffOrAdmin) {
      setArenaNotice({
        message:
          planCheck.reason ||
          `Question restricted to ${planCheck.requiredPlanText}. Upgrade your plan to participate.`,
        showUpgrade: true,
      });
      return false;
    }
    return handleSendMessage(answerText, {
      id: msg.id,
      userName: msg.userName,
      messageSnippet: msg.competitionRef?.questionText || msg.messageText,
      institution: msg.institution,
      questionId: msg.competitionRef?.questionId || (msg as any).questionId || msg.id,
    } as any);
  };

  const handleReactMessage = async (msgId: string, emoji: string) => {
    // Instant optimistic update for 0ms latency feedback
    setMessages(prev => {
      const updated = prev.map(m => {
        if (m.id !== msgId) return m;
        const reactions = { ...(m.reactions || {}) };
        reactions[emoji] = (Number(reactions[emoji]) || 0) + 1;
        return { ...m, reactions };
      });
      try {
        localStorage.setItem('grobax_school_dome_cached_messages', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await reactSchoolDomeMessage(msgId, emoji);
    } catch (err) {
      console.warn('React message notice:', err);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    try {
      await deleteSchoolDomeMessage(msgId);
    } catch (err) {
      console.warn('Delete message notice:', err);
    }
  };

  const handleMuteUser = (_userId: string, userName: string) => {
    console.info(`User ${userName} muted locally.`);
  };

  return (
    <div
      className={`flex flex-col ${
        isIOS ? 'h-[calc(100dvh-116px)]' : 'h-[calc(100dvh-48px)] sm:h-[calc(100dvh-74px)]'
      } min-h-[340px] sm:min-h-[500px] bg-white dark:bg-[#0B1324] rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden relative`}
    >
      {/* 1. CHANNEL HEADER */}
      <div className="flex items-center justify-between gap-1.5 px-2.5 sm:px-4 py-2 bg-white dark:bg-[#0B1324] border-b border-slate-200 dark:border-slate-800 shrink-0">
        {/* Left: Channel indicator & Arena/Champions Mode Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <div className="flex items-center gap-1 text-slate-900 dark:text-white font-bold text-xs sm:text-sm min-w-0">
            <span className="text-[#1D4ED8] dark:text-blue-400 font-bold">#</span>
            <span className="truncate tracking-tight">school-dome</span>
          </div>

          {/* Arena vs Results View Mode Toggle */}
          <div className="gbx-tab-rail p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('arena')}
              className={`p-1 sm:px-2 sm:py-1 rounded-md transition cursor-pointer flex items-center gap-1 text-[11px] font-semibold ${
                activeTab === 'arena'
                  ? 'bg-white dark:bg-[#0B1324] text-[#0F2761] dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Arena"
              aria-label="Arena"
            >
              <Radio className={`w-3.5 h-3.5 ${activeTab === 'arena' ? 'text-emerald-500' : ''}`} />
              <span className="hidden md:inline">Arena</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('results')}
              className={`p-1 sm:px-2 sm:py-1 rounded-md transition cursor-pointer flex items-center gap-1 text-[11px] font-semibold ${
                activeTab === 'results'
                  ? 'bg-white dark:bg-[#0B1324] text-amber-600 dark:text-[#F5B71A] shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Champions"
              aria-label="Champions"
            >
              <Trophy className={`w-3.5 h-3.5 ${activeTab === 'results' ? 'text-[#F5B71A]' : ''}`} />
              <span className="hidden md:inline">Champions</span>
            </button>
          </div>

          {/* Live Contenders Count Button */}
          {currentSeason && (
            <button
              type="button"
              id="btn-open-contenders-breakdown"
              onClick={() => setIsContendersModalOpen(true)}
              className="flex items-center gap-1 px-2 py-1 bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-[#0F2761] dark:text-blue-300 border border-slate-200 dark:border-slate-700 rounded-lg transition cursor-pointer shrink-0"
              title={`View Registered (${currentSeason.registeredUserIds?.length || 0}), Standing (${currentSeason.activeUserIds?.length ?? 0}), and Knockout (${currentSeason.eliminatedUserIds?.length || 0}) Members`}
              aria-label="View Contenders Breakdown"
            >
              <Users className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
              <div className="flex items-baseline gap-0.5 font-bold text-[11px] sm:text-xs tabular-nums text-slate-900 dark:text-white">
                <span>
                  {currentSeason.firstQuestionLaunched || (currentSeason.eliminatedUserIds && currentSeason.eliminatedUserIds.length > 0)
                    ? (currentSeason.activeUserIds?.length ?? 0)
                    : (currentSeason.registeredUserIds?.length ?? 0)}
                </span>
                {(currentSeason.firstQuestionLaunched || (currentSeason.eliminatedUserIds && currentSeason.eliminatedUserIds.length > 0)) && (
                  <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                    /{currentSeason.registeredUserIds?.length ?? 0}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {currentSeason.firstQuestionLaunched || (currentSeason.eliminatedUserIds && currentSeason.eliminatedUserIds.length > 0)
                  ? 'Standing'
                  : 'Registered'}
              </span>
              {currentSeason.activeUserIds && currentSeason.activeUserIds.length > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              )}
            </button>
          )}

          {/* Season Statistics Tag (Desktop) */}
          {currentSeason && (
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/40 tabular-nums">
              <span>Season #{currentSeason.seasonNumber || 1}</span>
              <span className="opacity-40">•</span>
              <span>
                {currentSeason.prizePool?.toLocaleString()} {currentSeason.prizeCurrency || 'GP'}
              </span>
            </div>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsRulesModalOpen(true)}
            className="p-1.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 rounded-lg transition flex items-center justify-center cursor-pointer shrink-0"
            title="View School Dome Rules"
            aria-label="Rules"
          >
            <ScrollText className="w-3.5 h-3.5 shrink-0" />
          </button>

          {isStaffOrAdmin && (
            <button
              onClick={() => setIsCreateQuestionModalOpen(true)}
              className="px-2 py-1 bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-[11px] sm:text-xs rounded-lg transition flex items-center gap-1 cursor-pointer shrink-0"
              title="Launch Live Q&A Question Challenge"
            >
              <span className="w-4 h-4 rounded bg-[#0F172A] text-[#F5B71A] flex items-center justify-center font-bold text-[10px]">
                Q
              </span>
              <span className="hidden sm:inline">Ask Question</span>
            </button>
          )}

          {isStaffOrAdmin && currentSeason && (
            <button
              onClick={() => setIsEliminationSpinModalOpen(true)}
              className="px-2 py-1 bg-[#0F2761] hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-bold text-[11px] sm:text-xs rounded-lg transition flex items-center gap-1 cursor-pointer shrink-0"
              title="Test Elimination Spin Bonus"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5B71A]" />
              <span className="hidden sm:inline">Test Spin</span>
              <span className="sm:hidden">Spin</span>
            </button>
          )}

          {isStaffOrAdmin && currentSeason && currentSeason.status !== 'ended' && (
            <button
              type="button"
              disabled={isTogglingPauseSeason}
              onClick={handleTogglePauseSeason}
              className={`px-2 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition flex items-center gap-1 cursor-pointer shrink-0 border ${
                currentSeason.status === 'paused'
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                  : 'bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/50'
              }`}
              title={
                currentSeason.status === 'paused'
                  ? 'Resume live gameplay and contender chat'
                  : 'Pause active season'
              }
            >
              {currentSeason.status === 'paused' ? (
                <>
                  <Play className="w-3 h-3 fill-white" />
                  <span className="hidden sm:inline">{isTogglingPauseSeason ? 'Resuming...' : 'Resume'}</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3 fill-current" />
                  <span className="hidden sm:inline">{isTogglingPauseSeason ? 'Pausing...' : 'Pause'}</span>
                </>
              )}
            </button>
          )}

          {isSearchOpen ? (
            <div className="relative flex items-center">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                autoFocus
                className="w-24 min-[360px]:w-32 sm:w-48 pl-2.5 pr-6 py-1 text-xs rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-hidden focus:border-[#1D4ED8]"
              />
              <button
                onClick={() => {
                  setSearchQuery('');
                  setIsSearchOpen(false);
                }}
                className="absolute right-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Search chat"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title={soundEnabled ? 'Mute Sounds' : 'Unmute Sounds'}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Registration & Survival Status Banner */}
      {currentSeason && (
        <div className="px-2 sm:px-4 py-1.5 shrink-0 bg-slate-50 dark:bg-[#080F1E] border-b border-slate-200/70 dark:border-slate-800/70">
          <div
            onClick={() => setIsContendersModalOpen(true)}
            className="w-full px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/40 flex items-center justify-between gap-2 flex-wrap cursor-pointer transition hover:border-emerald-300 dark:hover:border-emerald-700"
            title="View full Contenders Breakdown"
          >
            <div className="flex items-center gap-2 text-[11px] sm:text-xs min-w-0 leading-snug">
              {currentSeason.status === 'ended' ? (
                <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold">
                  <Trophy className="w-3.5 h-3.5 text-[#F5B71A] shrink-0" />
                  <span>Season #{currentSeason.seasonNumber} concluded. Prizes awarded.</span>
                </div>
              ) : currentSeason.status === 'paused' ? (
                <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold">
                  <Pause className="w-3.5 h-3.5 text-[#F5B71A] shrink-0" />
                  <span>Paused: Season #{currentSeason.seasonNumber} on hold by Arbiter.</span>
                </div>
              ) : isRegistrationOpen ? (
                isUserRegistered ? (
                  <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Registered for Season #{currentSeason.seasonNumber}! Q#1 locks registration.</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold">
                    <Swords className="w-3.5 h-3.5 text-[#F5B71A] shrink-0" />
                    <span>Season #{currentSeason.seasonNumber} registration open! Join before Q#1.</span>
                  </div>
                )
              ) : isUserEliminated ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 w-full text-rose-700 dark:text-rose-400 font-medium">
                  <div className="flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    <span>Eliminated from Season #{currentSeason.seasonNumber}. Spectator mode active.</span>
                  </div>
                  {spinTierType !== 'free' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsEliminationSpinModalOpen(true);
                      }}
                      className="self-start sm:self-auto px-2.5 py-1 bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-[11px] rounded-lg transition flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Spin Bonus {pendingDomeSpins > 0 ? `(${pendingDomeSpins})` : ''}</span>
                    </button>
                  )}
                </div>
              ) : isUserStanding ? (
                <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-semibold">
                  <Shield className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Active Contender • {currentSeason.activeUserIds?.length || 0} standing for {currentSeason.prizePool.toLocaleString()} {currentSeason.prizeCurrency || 'GP'}</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                  <Eye className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Registration locked after Question #1. Spectator mode active.</span>
                </div>
              )}
            </div>

            {isRegistrationOpen && !isUserRegistered && (
              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  disabled={isRegistering}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRegister();
                  }}
                  className="px-3 py-1 bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] text-[11px] sm:text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>{isRegistering ? 'Registering...' : 'Register Free'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inline Arena Notice Banner */}
      {arenaNotice && (
        <div className="px-3 sm:px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/40 flex items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-[#F5B71A] shrink-0" />
            <span className="truncate font-medium">{arenaNotice.message}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {arenaNotice.showUpgrade && (
              <button
                type="button"
                onClick={() => {
                  setArenaNotice(null);
                  handleOpenUpgrade();
                }}
                className="px-2 py-0.5 rounded bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-[10px] cursor-pointer"
              >
                Upgrade
              </button>
            )}
            <button
              type="button"
              onClick={() => setArenaNotice(null)}
              className="p-0.5 text-amber-700 dark:text-amber-300 hover:opacity-75 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Dedicated Season Paused Notice Banner */}
      {currentSeason?.status === 'paused' && (
        <div className="px-3 sm:px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/40 flex items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30">
              <Pause className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-amber-900 dark:text-amber-200 text-[11px] flex items-center gap-1.5">
                <span>Season #{currentSeason.seasonNumber} Paused</span>
              </div>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 truncate">
                Timers and responses frozen. Standing contenders remain safe.
              </p>
            </div>
          </div>
          {isStaffOrAdmin && (
            <button
              type="button"
              disabled={isTogglingPauseSeason}
              onClick={handleTogglePauseSeason}
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 transition cursor-pointer shrink-0"
            >
              <Play className="w-3 h-3 fill-white" />
              <span>{isTogglingPauseSeason ? 'Resuming...' : 'Resume'}</span>
            </button>
          )}
        </div>
      )}

      {/* CONTENT: CHAMPIONS RESULTS BOARD OR LIVE ARENA */}
      {activeTab === 'results' ? (
        <SchoolDomeResultsTab currentSeason={currentSeason} />
      ) : (
        <>
          {/* 1. ACTIVE LIVE ELIMINATION QUESTION PINNED CARD */}
          {activeQuestion &&
            activeQuestion.status === 'active' &&
            (activeQuestion.endAt > nowTick ||
              inFlightAnswerRef.current.has(getCanonicalQuestionId(activeQuestion.id))) && (
            <div className="p-2 sm:p-2.5 bg-[#070E1D] border-b border-amber-500/30 shrink-0">
              <SchoolDomeQuestionCard
                question={activeQuestion}
                season={currentSeason}
                role={currentUser?.role}
                isManagerOrAdmin={isStaffOrAdmin}
                hasRepliedToQuestion={hasUserRepliedToQuestionMessage({
                  id: `msg_${activeQuestion.id}`,
                  type: 'question',
                  competitionRef: {
                    questionId: activeQuestion.id,
                    questionNumber: activeQuestion.questionNumber,
                    questionText: activeQuestion.questionText,
                    status: 'active',
                    repliedUserIds: activeQuestion.repliedUserIds,
                  },
                } as any)}
                isUserRegistered={isUserRegistered}
                isUserStanding={isUserStanding || isStaffOrAdmin}
                isUserPlanEligible={questionPlanEligibility.isEligible}
                userPlanName={questionPlanEligibility.userPlanName}
                requiredPlanText={questionPlanEligibility.requiredPlanText}
                planIneligibleReason={questionPlanEligibility.reason}
                onOpenUpgrade={handleOpenUpgrade}
                onCloseQuestion={isStaffOrAdmin ? (qId) => closeSchoolDomeQuestion(currentSeason?.id || 'season_dome_1', qId, { force: true }) : undefined}
                onExtendTime={isStaffOrAdmin ? (qId, extra) => extendSchoolDomeQuestionTime(qId, extra) : undefined}
                onReplyToAnswer={(q) => {
                  const planCheck = checkScholarSchoolDomePlanEligibility(currentUser, q);
                  if (!planCheck.isEligible && !isStaffOrAdmin) {
                    setArenaNotice({
                      message:
                        planCheck.reason ||
                        `Question restricted to ${planCheck.requiredPlanText}. Upgrade to participate in question challenges.`,
                      showUpgrade: true,
                    });
                    return;
                  }
                  const existingMsg = messages.find(m => m.type === 'question' && getCanonicalQuestionId(m) === getCanonicalQuestionId(q.id));
                  const targetMsg: SchoolDomeMessage = existingMsg ? {
                    ...existingMsg,
                    targetTier: q.targetTier || existingMsg.targetTier,
                    targetPlanName: q.targetPlanName || existingMsg.targetPlanName,
                    allowedPlanIds: q.allowedPlanIds || existingMsg.allowedPlanIds,
                    allowFreeParticipation: q.allowFreeParticipation ?? existingMsg.allowFreeParticipation,
                    competitionRef: existingMsg.competitionRef ? {
                      ...existingMsg.competitionRef,
                      targetTier: q.targetTier || existingMsg.competitionRef.targetTier,
                      targetPlanName: q.targetPlanName || existingMsg.competitionRef.targetPlanName,
                      allowedPlanIds: q.allowedPlanIds || existingMsg.competitionRef.allowedPlanIds,
                      allowFreeParticipation: q.allowFreeParticipation ?? existingMsg.competitionRef.allowFreeParticipation,
                    } : undefined,
                  } : {
                    id: `msg_${q.id}`,
                    type: 'question',
                    userId: PRIMARY_SUPER_ADMIN_UID,
                    userName: 'Grobaxy Limited 🛡️',
                    messageText: q.questionText,
                    timestamp: q.startAt,
                    seasonId: currentSeason?.id || 'season_dome_1',
                    targetTier: q.targetTier,
                    targetPlanName: q.targetPlanName,
                    allowedPlanIds: q.allowedPlanIds,
                    allowFreeParticipation: q.allowFreeParticipation,
                    competitionRef: {
                      questionId: q.id,
                      questionNumber: q.questionNumber,
                      questionText: q.questionText,
                      correctAnswer: q.correctAnswer,
                      timeLimitSeconds: q.timeLimitSeconds,
                      startAt: q.startAt,
                      endAt: q.endAt,
                      status: q.status,
                      targetTier: q.targetTier,
                      targetPlanName: q.targetPlanName,
                      allowedPlanIds: q.allowedPlanIds,
                      allowFreeParticipation: q.allowFreeParticipation,
                    },
                  } as SchoolDomeMessage;
                  setReplyTarget(targetMsg);
                  if (scrollContainerRef.current) {
                    scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
                  }
                }}
                onAnswerSubmit={(q, text) => {
                  handleAnswerSubmit({
                    id: `msg_${q.id}`,
                    type: 'question',
                    userName: 'Grobaxy Limited 🛡️',
                    messageText: q.questionText,
                    timestamp: q.startAt,
                    seasonId: currentSeason?.id || 'season_dome_1',
                    targetTier: q.targetTier,
                    targetPlanName: q.targetPlanName,
                    allowedPlanIds: q.allowedPlanIds,
                    allowFreeParticipation: q.allowFreeParticipation,
                    competitionRef: {
                      questionId: q.id,
                      questionNumber: q.questionNumber,
                      questionText: q.questionText,
                      correctAnswer: q.correctAnswer,
                      timeLimitSeconds: q.timeLimitSeconds,
                      startAt: q.startAt,
                      endAt: q.endAt,
                      status: q.status,
                      targetTier: q.targetTier,
                      targetPlanName: q.targetPlanName,
                      allowedPlanIds: q.allowedPlanIds,
                      allowFreeParticipation: q.allowFreeParticipation,
                    },
                  } as any, text);
                }}
              />
            </div>
          )}

          {/* 2. MAIN MESSAGE STREAM */}
          <div className="flex-1 bg-slate-50 dark:bg-[#080F1E] relative flex flex-col min-h-0">
            <div
              ref={setScrollContainerRef}
              onScroll={handleScroll}
              style={{ scrollBehavior: 'auto' }}
              className="flex-1 h-full overflow-y-auto p-2 sm:p-4 pb-12 sm:pb-14 space-y-2 sm:space-y-3 bg-transparent"
            >
              {filteredMessages.map((msg) => (
                <SchoolDomeMessageItem
                  key={msg.id}
                  message={msg}
                  currentUserId={currentUser.id}
                  isManagerOrAdmin={isStaffOrAdmin}
                  hasRepliedToQuestion={hasUserRepliedToQuestionMessage(msg)}
                  isSpectator={isSpectator}
                  isUserRegistered={isUserRegistered}
                  isUserStanding={isUserStanding || isStaffOrAdmin}
                  activeQuestion={activeQuestion}
                  questions={seasonQuestions}
                  season={currentSeason}
                  onReply={(m) => {
                    const isMForAll = Boolean(
                      (m.targetTier || '').toLowerCase() === 'all' ||
                      (m.targetTier || '').toLowerCase() === 'free' ||
                      m.allowFreeParticipation === true ||
                      (m.competitionRef?.targetTier || '').toLowerCase() === 'all' ||
                      (m.competitionRef?.targetTier || '').toLowerCase() === 'free' ||
                      m.competitionRef?.allowFreeParticipation === true ||
                      (m.targetPlanName || '').toLowerCase().includes('all user') ||
                      (m.targetPlanName || '').toLowerCase().includes('free + premium') ||
                      (m.targetPlanName || '').toLowerCase().includes('free users') ||
                      (m.targetPlanName || '').toLowerCase().includes('open to all') ||
                      (m.competitionRef?.targetPlanName || '').toLowerCase().includes('all user') ||
                      (m.competitionRef?.targetPlanName || '').toLowerCase().includes('free + premium') ||
                      (m.competitionRef?.targetPlanName || '').toLowerCase().includes('free users') ||
                      (m.competitionRef?.targetPlanName || '').toLowerCase().includes('open to all')
                    );
                    if (m.type === 'question' && !isMForAll && (isFreeScholar || (!isStaffOrAdmin && !isVIP && !isPremium))) {
                      setArenaNotice({
                        message: 'Question cards are reserved for Premium & VIP scholars. Upgrade your plan to answer challenges.',
                        showUpgrade: true,
                      });
                      return;
                    }
                    setReplyTarget(m);
                    if (scrollContainerRef.current) {
                      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
                    }
                  }}
                  onAnswerSubmit={handleAnswerSubmit}
                  onOpenRegistration={() => setIsRegistrationModalOpen(true)}
                  onOpenUpgrade={handleOpenUpgrade}
                  onDelete={handleDeleteMessage}
                  onMuteUser={handleMuteUser}
                  onReact={handleReactMessage}
                  onCloseQuestion={isStaffOrAdmin ? (qId) => closeSchoolDomeQuestion(currentSeason?.id || 'season_dome_1', qId, { force: true }) : undefined}
                  onExtendTime={isStaffOrAdmin ? (qId, extra) => extendSchoolDomeQuestionTime(qId, extra) : undefined}
                />
              ))}

              <div ref={messagesEndRef} />
            </div>

            {/* Floating Scroll To Bottom Button inside stream viewport */}
            {showScrollBottom && (
              <button
                onClick={() => scrollToBottom(true)}
                className="absolute bottom-2.5 right-3 px-2.5 py-1 bg-[#0F2761] dark:bg-blue-600 hover:bg-[#1D4ED8] text-white rounded-lg shadow-lg transition-all cursor-pointer z-20 flex items-center gap-1 text-[10.5px] font-bold"
              >
                <ArrowDown className="w-3 h-3" />
                <span>Latest</span>
              </button>
            )}
          </div>

          {/* 3. BOTTOM COMPOSER OR SPECTATOR BAR OR SEASON ENDED */}
          {currentSeason?.status === 'ended' && !isStaffOrAdmin ? (
            <div className="p-2.5 sm:p-4 bg-white dark:bg-[#0B1324] border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-[#F5B71A] flex items-center justify-center shrink-0 border border-amber-200/80 dark:border-amber-800/40">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                      Season #{currentSeason?.seasonNumber || 1} Concluded
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      Chat Closed
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    All prizes have been distributed equally to the surviving champions.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsRulesModalOpen(true)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg transition cursor-pointer"
                >
                  Rules
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('results')}
                  className="px-3 py-1.5 bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1.5"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Champions</span>
                </button>
              </div>
            </div>
          ) : currentSeason?.status === 'paused' && !isStaffOrAdmin ? (
            <div className="p-2.5 sm:p-4 bg-amber-50 dark:bg-amber-950/30 border-t border-amber-200 dark:border-amber-800/40 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30">
                  <Pause className="w-4 h-4 fill-current" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-amber-900 dark:text-amber-200 text-xs sm:text-sm">
                      Season #{currentSeason?.seasonNumber || 1} Paused
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      Frozen
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                    {isUserStanding
                      ? 'You are still standing! Timers and chat are on hold until resumed.'
                      : 'Arena responses and chat are temporarily frozen.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsRulesModalOpen(true)}
                className="px-3 py-1.5 bg-white dark:bg-[#0B1324] text-amber-800 dark:text-amber-200 text-xs font-bold rounded-lg transition cursor-pointer border border-amber-200 dark:border-amber-800/50 shrink-0"
              >
                View Rules
              </button>
            </div>
          ) : isSpectator ? (
            <div className="p-2.5 sm:p-3.5 bg-white dark:bg-[#0B1324] border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2.5 text-xs text-slate-600 dark:text-slate-300 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-[#F5B71A] shrink-0" />
                <span className="truncate">
                  {isUserEliminated
                    ? `Eliminated from Season #${currentSeason?.seasonNumber || 1}. Watching in spectator mode.`
                    : isRegistrationOpen
                    ? `Registration is open for Season #${currentSeason?.seasonNumber || 1}!`
                    : `Registration locked after Question #1 (Spectator mode).`}
                </span>
              </div>
              {isRegistrationOpen && !isUserRegistered ? (
                <button
                  type="button"
                  onClick={() => setIsRegistrationModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-xs transition cursor-pointer shrink-0"
                >
                  Register Free
                </button>
              ) : isUserEliminated && spinTierType !== 'free' ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsEliminationSpinModalOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-xs transition cursor-pointer flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Spin Bonus {pendingDomeSpins > 0 ? `(${pendingDomeSpins})` : ''}</span>
                  </button>
                  <span className="hidden sm:inline-block px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 font-bold text-[11px] border border-amber-200/80 dark:border-amber-800/40 shrink-0">
                    Spectator
                  </span>
                </div>
              ) : (
                <span className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold text-[11px] border border-slate-200 dark:border-slate-700 shrink-0 whitespace-nowrap">
                  Spectator
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-col shrink-0">
              {currentSeason?.status === 'ended' && isStaffOrAdmin && (
                <div className="px-3 py-1.5 bg-amber-50 dark:bg-amber-950/30 border-t border-amber-200 dark:border-amber-800/40 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 min-w-0">
                    <Shield className="w-3.5 h-3.5 text-[#F5B71A] shrink-0" />
                    <span className="font-semibold truncate">
                      Season #{currentSeason.seasonNumber || 1} Concluded • Admin Channel Open
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab('results')}
                      className="text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      Champions
                    </button>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      Admin
                    </span>
                  </div>
                </div>
              )}
              {currentSeason?.status === 'paused' && isStaffOrAdmin && (
                <div className="px-3 py-1.5 bg-amber-50 dark:bg-amber-950/40 border-t border-amber-200 dark:border-amber-800/40 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 min-w-0">
                    <Pause className="w-3.5 h-3.5 text-[#F5B71A] shrink-0 fill-current" />
                    <span className="font-bold truncate">
                      Season #{currentSeason.seasonNumber || 1} Paused • Arbiter Open
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isTogglingPauseSeason}
                      onClick={handleTogglePauseSeason}
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] rounded-lg transition cursor-pointer flex items-center gap-1"
                    >
                      <Play className="w-3 h-3 fill-white" />
                      <span>{isTogglingPauseSeason ? 'Resuming...' : 'Resume'}</span>
                    </button>
                  </div>
                </div>
              )}
              <SchoolDomeComposer
                onSendMessage={handleSendMessage}
                replyToMessage={replyTarget}
                onCancelReply={() => setReplyTarget(null)}
                activeQuestion={activeQuestion}
                isChatMuted={false}
                isPaused={currentSeason?.status === 'paused'}
                channelName="school-dome"
                isManagerOrAdmin={isStaffOrAdmin}
                hasRepliedToTarget={hasRepliedToTarget}
                isUserRegistered={isUserRegistered}
                isUserStanding={isUserStanding}
                isRegistrationLocked={!isRegistrationOpen}
                onOpenUpgrade={handleOpenUpgrade}
                onOpenRegister={() => setIsRegistrationModalOpen(true)}
                onOpenCreateQuestion={() => setIsCreateQuestionModalOpen(true)}
                isSubmittingAnswer={isSubmittingAnswer}
              />
            </div>
          )}
        </>
      )}

      {/* Admin Live Question Launcher Modal */}
      {isCreateQuestionModalOpen && (
        <CreateSchoolDomeQuestionModal
          isOpen={isCreateQuestionModalOpen}
          onClose={() => setIsCreateQuestionModalOpen(false)}
          season={currentSeason}
          adminUid={currentUser.id}
          adminName={currentUser.name}
          defaultWinnerCount={1}
          defaultGpReward={500}
          onQuestionCreated={(createdQ, qMsgOpt) => {
            setIsCreateQuestionModalOpen(false);
            setActiveQuestion(createdQ);
            setSeasonQuestions((prev) => {
              const filtered = prev.filter((q) => q.id !== createdQ.id);
              return [...filtered, createdQ].sort((a, b) => a.questionNumber - b.questionNumber);
            });
            setCurrentSeason((prev) =>
              prev
                ? {
                    ...prev,
                    currentQuestionNumber: createdQ.questionNumber,
                    firstQuestionLaunched: true,
                    isRegistrationLocked: true,
                  }
                : prev
            );

            const qMsg: SchoolDomeMessage = qMsgOpt || {
              id: 'dome_msg_q_' + createdQ.id,
              seasonId: currentSeason?.id || 'season_dome_1',
              userId: currentUser.id || PRIMARY_SUPER_ADMIN_UID,
              userName: `${currentUser.name} 🛡️ (Arbiter)`,
              userAvatar:
                currentUser.avatar ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
              institution: currentUser.institution || 'Grobaax High Arbiter Command',
              isPremium: true,
              isVip: true,
              messageText: `⚡ ELIMINATION QUESTION #${createdQ.questionNumber}: ${createdQ.questionText}\n\n⏱️ Time Limit: ${Math.round(
                createdQ.timeLimitSeconds / 60
              )} min. Answer correctly to survive!`,
              timestamp: Date.now(),
              type: 'question',
              questionId: createdQ.id,
              questionNumber: createdQ.questionNumber,
              competitionRef: {
                competitionId: 'school_dome',
                questionId: createdQ.id,
                questionNumber: createdQ.questionNumber,
                totalQuestions: 100,
                questionText: createdQ.questionText,
                status: 'active',
                gpRewardPerWinner: 0,
                winnerCountLimit: 1,
                allowFreeParticipation: false,
                timeLimitSeconds: createdQ.timeLimitSeconds,
                startAt: createdQ.startAt,
                endAt: createdQ.endAt,
              },
            };

            setMessages((prev) => {
              const exists = prev.some((m) => m.id === qMsg.id);
              return exists ? prev : [...prev, qMsg];
            });

            requestAnimationFrame(() => {
              scrollToBottom(true);
            });
          }}
        />
      )}

      {/* Rules Popup Card */}
      <SchoolDomeRulesModal
        isOpen={isRulesModalOpen}
        onClose={() => setIsRulesModalOpen(false)}
        season={currentSeason}
      />

      {/* Free Registration Modal */}
      {isRegistrationModalOpen && currentSeason && (
        <SchoolDomeRegistrationModal
          isOpen={isRegistrationModalOpen}
          onClose={() => setIsRegistrationModalOpen(false)}
          season={currentSeason}
          currentUser={currentUser}
          onRegistrationSuccess={() => {
            setIsRegistrationModalOpen(false);
          }}
        />
      )}

      {/* Contenders Breakdown Pop-up Modal for all phone screens */}
      <SchoolDomeContendersModal
        isOpen={isContendersModalOpen}
        onClose={() => setIsContendersModalOpen(false)}
        season={currentSeason}
        currentUser={currentUser}
        isUserRegistered={isUserRegistered}
        isUserStanding={isUserStanding}
        isUserEliminated={isUserEliminated}
        isRegistrationOpen={isRegistrationOpen}
        isRegistering={isRegistering}
        onRegister={handleRegister}
      />

      {/* School Dome Elimination Spin Bonus Modal for eligible Premium and VIP scholars */}
      {currentSeason && (
        <SchoolDomeEliminationSpinModal
          isOpen={isEliminationSpinModalOpen}
          onClose={() => setIsEliminationSpinModalOpen(false)}
          seasonId={currentSeason.id}
          seasonNumber={currentSeason.seasonNumber || 1}
          seasonTitle={currentSeason.title || `School Dome Season #${currentSeason.seasonNumber || 1}`}
          isRegistered={isUserRegistered || isStaffOrAdmin}
          isEliminated={isUserEliminated || isStaffOrAdmin}
          tierType={spinTierType === 'free' && isStaffOrAdmin ? 'vip' : spinTierType}
          onSpinCompleted={(_amount, _newBalance) => {
            setPendingDomeSpins((prev) => Math.max(0, prev - 1));
          }}
        />
      )}
    </div>
  );
};
