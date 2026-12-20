import {
  db,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  increment,
  arrayUnion,
  arrayRemove,
  writeBatch,
  deleteDoc,
  isSubscriptionExpired,
  supabaseAdmin,
} from './firebase';
import {
  SchoolDomeSeason,
  SchoolDomeSeasonStatus,
  SchoolDomeQuestion,
  SchoolDomeMessage,
  SchoolDomeParticipant,
  SchoolDomeWinner,
  UserProfile,
  PRIMARY_SUPER_ADMIN_UID,
} from '../types';
import { grobaxNotificationService } from './notificationService';

export interface ScholarPlanEligibilityResult {
  isEligible: boolean;
  userTierName: 'free' | 'premium' | 'vip' | 'admin';
  userPlanName: string;
  userPlanId: string;
  requiredPlanText: string;
  reason?: string;
}

/**
 * Evaluates whether a user's subscription tier or specific plan allows them to answer a School Dome question.
 * Filters out ineligible users while protecting them from unfair elimination.
 */
export function checkScholarSchoolDomePlanEligibility(
  user: any,
  question: SchoolDomeQuestion | null | undefined
): ScholarPlanEligibilityResult {
  // 1. Resolve Admin & Arbiter Privileges (Moderators and staff can always test/answer questions)
  const role = (user?.role || '').toLowerCase();
  const email = (user?.email || '').toLowerCase();
  const userName = (user?.name || user?.userName || '').toLowerCase();
  const userId = user?.id || user?.userId || '';

  const isStaffOrAdmin =
    role === 'admin' ||
    role === 'super_admin' ||
    role === 'community_manager' ||
    role === 'staff' ||
    Boolean(user?.managerRole) ||
    email === 'grobaxycompany@gmail.com' ||
    userId === 'aGZBTsB4BBNvlY1A69hwfAb5DCJ3' ||
    userId === 'iH02BTcB4B0BV2YLA60WwFAi50CJ3' ||
    userId === 'grobax_arbiter' ||
    userName.includes('admin') ||
    userName.includes('moderator') ||
    userName.includes('staff') ||
    userName.includes('arbiter');

  // 2. Resolve User's Effective Subscription Tier & Plan
  const membership = ((user?.membershipTier || user?.tierName || '') + '').toLowerCase().trim();
  const subTier = ((user?.subscriptionTier || '') + '').toLowerCase().trim();
  const rawPlanId = ((user?.activePlanId || user?.planId || '') + '').toLowerCase().trim();
  const subPlanName = ((user?.subscriptionPlan || '') + '').toLowerCase().trim();

  const isExpired = !isStaffOrAdmin && isSubscriptionExpired(user);

  const isVip = isStaffOrAdmin || (!isExpired && Boolean(
    user?.isVip ||
    user?.targetTier === 'vip' ||
    user?.tierType === 'vip' ||
    user?.gusTier === 'Titan' ||
    rawPlanId.includes('titan') ||
    rawPlanId.includes('vip') ||
    rawPlanId.includes('annual') ||
    membership.includes('vip') ||
    membership.includes('titan') ||
    membership.includes('annual') ||
    subTier.includes('vip') ||
    subTier.includes('titan') ||
    subTier.includes('annual') ||
    subPlanName.includes('vip') ||
    subPlanName.includes('titan') ||
    subPlanName.includes('annual')
  ));

  const hasExplicitPaidPlan = Boolean(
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
    user?.targetTier === 'premium' ||
    user?.tierType === 'premium' ||
    user?.isPremium === true ||
    user?.isSubscribed === true ||
    (user?.subscription && user.subscription.status === 'active')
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

  const isPremium = isStaffOrAdmin || (!isExpired && (isVip || (hasExplicitPaidPlan && !isFreeMarker)));

  const userTierName: 'free' | 'premium' | 'vip' = isVip ? 'vip' : isPremium ? 'premium' : 'free';

  const userPlanName = isExpired
    ? 'Free Scholar'
    : (user?.subscriptionPlan && !String(user.subscriptionPlan).toLowerCase().includes('free') && user.subscriptionPlan) ||
      (user?.subscriptionTier && !String(user.subscriptionTier).toLowerCase().includes('free') && user.subscriptionTier) ||
      (user?.membershipTier && !String(user.membershipTier).toLowerCase().includes('free') && user.membershipTier) ||
      (rawPlanId === 'plan_titan_naira' ? 'Grobaax Titan Annual VIP' :
       rawPlanId === 'plan_pro_naira' ? 'Champions Pro Scholar' :
       rawPlanId === 'plan_basic_naira' ? 'Scholar Starter Plan' :
       isStaffOrAdmin ? 'VIP Scholar' :
       isVip ? 'VIP Scholar' :
       isPremium ? 'Premium Scholar' : 'Free Scholar');

  // If no question is active or provided, return user's accurate resolved plan info
  if (!question) {
    return {
      isEligible: userTierName !== 'free' || isStaffOrAdmin,
      userTierName,
      userPlanName,
      userPlanId: rawPlanId,
      requiredPlanText: 'Premium & VIP Subscribers',
    };
  }

  // Staff and Admins always have access to test or arbitrate questions
  if (isStaffOrAdmin) {
    return {
      isEligible: true,
      userTierName: 'admin',
      userPlanName: 'Staff / Arbiter Pass',
      userPlanId: 'admin_pass',
      requiredPlanText: 'Admin Access',
    };
  }

  // Check if question is set by Admin for all users (Free users + Premium + VIP)
  const questionTargetTier = (question.targetTier || '').toLowerCase();
  const questionPlanName = (question.targetPlanName || '').toLowerCase();
  const allowsAllUsers =
    questionTargetTier === 'all' ||
    questionTargetTier === 'free' ||
    question.allowFreeParticipation === true ||
    (question as any).competitionRef?.allowFreeParticipation === true ||
    questionPlanName.includes('all user') ||
    questionPlanName.includes('free + premium') ||
    questionPlanName.includes('free users') ||
    questionPlanName.includes('open to all');

  if (allowsAllUsers) {
    return {
      isEligible: true,
      userTierName,
      userPlanName,
      userPlanId: rawPlanId,
      requiredPlanText: 'All Users (Free + Premium + VIP)',
    };
  }

  // RULE: If question is NOT set for all users, Free users are restricted from replying!
  if (userTierName === 'free' || (!isPremium && !isVip)) {
    return {
      isEligible: false,
      userTierName: 'free',
      userPlanName: 'Free Scholar',
      userPlanId: rawPlanId,
      requiredPlanText: (question.targetTier || '').toLowerCase() === 'vip' ? 'VIP / Titan Only' : 'Premium & VIP Subscribers',
      reason: 'Question cards are exclusively reserved for Premium and VIP members. Free users cannot submit answers.',
    };
  }

  // 3. Resolve Question Requirements for Paid Contenders (Premium & VIP)
  const targetTier = (question.targetTier || 'premium').toLowerCase();
  const allowedPlanIds = question.allowedPlanIds || [];
  const targetPlanName = question.targetPlanName;

  let requiredPlanText = 'Premium & VIP Subscribers';
  if (targetPlanName) {
    requiredPlanText = targetPlanName;
  } else if (allowedPlanIds.length > 0) {
    requiredPlanText = allowedPlanIds.map(pid => {
      if (pid === 'plan_titan_naira') return 'Titan VIP';
      if (pid === 'plan_pro_naira') return 'Champions Pro';
      if (pid === 'plan_basic_naira') return 'Scholar Starter';
      return pid;
    }).join(' / ');
  } else if (targetTier === 'vip') {
    requiredPlanText = 'VIP / Titan Only';
  } else {
    requiredPlanText = 'Premium & VIP Subscribers';
  }

  // If question requires VIP exclusively
  if (targetTier === 'vip') {
    if (!isVip) {
      return {
        isEligible: false,
        userTierName,
        userPlanName,
        userPlanId: rawPlanId,
        requiredPlanText,
        reason: `Exclusive to VIP & Titan subscribers. Your plan: ${userPlanName}.`,
      };
    }
  }

  // If specific plan IDs are enforced on this question
  if (allowedPlanIds.length > 0) {
    const matchesPlan = allowedPlanIds.some(pid => {
      const p = pid.toLowerCase();
      return (
        rawPlanId === p ||
        rawPlanId.includes(p) ||
        subPlanName.includes(p) ||
        subTier.includes(p) ||
        (p.includes('titan') && isVip) ||
        (p.includes('vip') && isVip) ||
        (p.includes('pro') && (rawPlanId.includes('pro') || isVip)) ||
        (p.includes('basic') && isPremium)
      );
    });

    if (!matchesPlan) {
      return {
        isEligible: false,
        userTierName,
        userPlanName,
        userPlanId: rawPlanId,
        requiredPlanText,
        reason: `Requires ${requiredPlanText}. Your plan: ${userPlanName}.`,
      };
    }
  }

  return {
    isEligible: true,
    userTierName,
    userPlanName,
    userPlanId: rawPlanId,
    requiredPlanText,
  };
}

// Completed Season 1 (Permanent Historical Record)
export const COMPLETED_SEASON_1: SchoolDomeSeason = {
  id: 'season_dome_1',
  seasonNumber: 1,
  title: 'Season 1',
  description: 'Inter-Campus Elimination Arena Season 1',
  prizePool: 30000,
  prizeCurrency: 'GP',
  status: 'ended',
  registeredUserIds: ['user_john_1', 'user_mary_2', 'user_david_3'],
  activeUserIds: ['user_john_1', 'user_mary_2', 'user_david_3'],
  eliminatedUserIds: [],
  isRegistrationLocked: true,
  firstQuestionLaunched: true,
  currentQuestionNumber: 10,
  totalQuestionsLaunched: 10,
  createdAt: Date.now() - 1000 * 60 * 60 * 24 * 7,
  startedAt: Date.now() - 1000 * 60 * 60 * 24 * 6,
  endedAt: Date.now() - 1000 * 60 * 60 * 24 * 5,
  winners: [
    {
      userId: 'user_john_1',
      userName: 'John',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
      institution: 'University of Lagos',
      prizeWon: 10000,
    },
    {
      userId: 'user_mary_2',
      userName: 'Mary',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
      institution: 'Federal polytechnic ilaro',
      prizeWon: 10000,
    },
    {
      userId: 'user_david_3',
      userName: 'David',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      institution: 'Adekunle college of education',
      prizeWon: 10000,
    },
  ],
};

// Default initial live season for School Dome (Season 1)
export const DEFAULT_INITIAL_SEASON: SchoolDomeSeason = {
  id: 'season_dome_1',
  seasonNumber: 1,
  title: 'Season #1 — School Dome',
  description: 'The Ultimate Inter-Campus Elimination Arena. Answer correctly to survive each question. The prize pool is divided equally among the last scholars standing!',
  prizePool: 50000,
  prizeCurrency: 'GP',
  status: 'active',
  registeredUserIds: [],
  activeUserIds: [],
  eliminatedUserIds: [],
  isRegistrationLocked: false,
  firstQuestionLaunched: false,
  currentQuestionNumber: 0,
  totalQuestionsLaunched: 0,
  createdAt: Date.now(),
  startedAt: Date.now(),
  winners: [],
  rules: [
    'Registration is completely free and open to all verified scholars before Question #1 begins.',
    'Users cannot participate or register any longer after the first question has been launched.',
    'Each scholar receives exactly ONE attempt per live question challenge.',
    'Submitting the correct answer within the time limit secures survival and advancement to the next question.',
    'Elimination Criteria: Users are eliminated by: 1) Not answering a particular question before the time expired, 2) Answering wrong.',
    'The entire GP prize pool is divided equally among the Last Scholars Standing when the season concludes.',
  ],
};

export const DEFAULT_INITIAL_QUESTION: SchoolDomeQuestion | null = null;

export const DEFAULT_INITIAL_MESSAGES: SchoolDomeMessage[] = [
  {
    id: 'dome_msg_welcome',
    seasonId: 'season_dome_1',
    userId: 'grobax_arbiter',
    userName: 'School Dome Arbiter 🛡️',
    userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    institution: 'Grobaax Arena HQ',
    department: 'Chief Arbiter',
    level: 'Master',
    isPremium: true,
    isVip: true,
    messageText: 'Welcome to School Dome! Be part of an exciting academic competition for the 50,000 GP prize pool. Register now to claim your battle slot before Question #1 begins!',
    timestamp: Date.now(),
    type: 'announcement',
    reactions: { '🔥': 5, '⚔️': 3 },
  },
];

// Past completed season sample for Results/Winners Tab
export const PAST_COMPLETED_SEASONS_MOCK: SchoolDomeSeason[] = [
  {
    id: 'season_dome_pre_alpha',
    seasonNumber: 0,
    title: 'School Dome — Inaugural Exhibition Season',
    description: 'The inaugural exhibition clash featuring top university scholars nationwide.',
    prizePool: 30000,
    prizeCurrency: 'NGN',
    status: 'ended',
    registeredUserIds: ['user_unilag_1', 'user_ui_2', 'user_unn_3'],
    activeUserIds: ['user_unilag_1', 'user_unn_3'],
    eliminatedUserIds: ['user_ui_2'],
    isRegistrationLocked: true,
    firstQuestionLaunched: true,
    currentQuestionNumber: 5,
    totalQuestionsLaunched: 5,
    createdAt: Date.now() - 1000 * 60 * 60 * 48,
    startedAt: Date.now() - 1000 * 60 * 60 * 46,
    endedAt: Date.now() - 1000 * 60 * 60 * 44,
    winners: [
      {
        userId: 'user_unilag_1',
        userName: 'Amina Bello',
        avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
        institution: 'University of Lagos',
        department: 'Computer Science',
        prizeWon: 15000,
      },
      {
        userId: 'user_unn_3',
        userName: 'David Eze',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
        institution: 'University of Nigeria, Nsukka',
        department: 'Mechanical Engineering',
        prizeWon: 15000,
      },
    ],
  },
];

// Grace windows to prevent clock skew and in-flight network delays from rejecting valid pre-deadline answers
export const ANSWER_DEADLINE_GRACE_MS = 2000;
export const QUESTION_CLOSE_GRACE_MS = 2500;

const delayMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function retryOperation<T>(
  fn: () => Promise<T>,
  maxAttempts: number = 3,
  baseDelayMs: number = 120
): Promise<T> {
  let lastErr: any;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        const jitter = Math.floor(Math.random() * 80);
        await delayMs(baseDelayMs * attempt + jitter);
      }
    }
  }
  throw lastErr;
}

// Helper to normalize and check answers with fast, accurate multi-variant tolerance
export function isAnswerCorrect(
  userAnswer: string,
  officialAnswer: string,
  alternatives?: string[]
): boolean {
  if (!userAnswer || !officialAnswer) return false;

  const normalize = (str: string): string => {
    return str
      .replace(/[\u200B-\u200D\uFEFF]/g, '') // strip zero-width chars
      .replace(/[’‘]/g, "'") // normalize curly apostrophes
      .replace(/[“”]/g, '"') // normalize curly quotes
      .replace(/[–—]/g, '-') // normalize en/em dashes
      .trim()
      .toLowerCase()
      .replace(/^(answer|ans|option|choice)\s*[:.\-)]*\s*/i, '') // strip "Option A", "Ans: B"
      .replace(/^[\s#@!.*'"()[\]{},;:]+|[\s#@!.*'"()[\]{},;:]+$/g, '') // strip surrounding punctuation/quotes
      .replace(/(\d),(?=\d{3}(\D|$))/g, '$1') // strip thousands commas inside numbers (e.g. 1,000 -> 1000)
      .replace(/\s+/g, ' '); // normalize multiple spaces
  };

  const normalizeLooseHyphen = (str: string): string =>
    str.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();

  const matchesNumeric = (a: string, b: string): boolean => {
    if (!/^-?\d+(\.\d+)?$/.test(a) || !/^-?\d+(\.\d+)?$/.test(b)) return false;
    const na = Number(a);
    const nb = Number(b);
    return Number.isFinite(na) && Number.isFinite(nb) && na === nb;
  };

  const matchesCandidate = (cleanUser: string, cleanTarget: string): boolean => {
    if (!cleanTarget) return false;
    if (cleanUser === cleanTarget) return true;
    if (matchesNumeric(cleanUser, cleanTarget)) return true;
    if (normalizeLooseHyphen(cleanUser) === normalizeLooseHyphen(cleanTarget)) return true;

    // Single letter multiple choice check (e.g. target "a", user "a" / "Option A" / "a. lagos")
    if (cleanTarget.length === 1 && /^[a-d]$/i.test(cleanTarget)) {
      if (/^([a-d])([.\s\-)].*)?$/i.test(cleanUser) && cleanUser.charAt(0) === cleanTarget) {
        return true;
      }
    }

    // Option-prefixed target (e.g. target "A. Paris", user "Paris" or "A" or "A. Paris")
    if (/^[a-d]\s*[.):-]\s*/i.test(cleanTarget)) {
      const letter = cleanTarget.charAt(0);
      const textWithoutLetter = cleanTarget.replace(/^[a-d]\s*[.):-]\s*/i, '').trim();
      if (cleanUser === letter) return true;
      if (cleanUser === textWithoutLetter) return true;
      if (matchesNumeric(cleanUser, textWithoutLetter)) return true;
      if (normalizeLooseHyphen(cleanUser) === normalizeLooseHyphen(textWithoutLetter)) return true;
    }

    return false;
  };

  const cleanUser = normalize(userAnswer);
  if (!cleanUser) return false;
  const cleanOfficial = normalize(officialAnswer);

  if (matchesCandidate(cleanUser, cleanOfficial)) return true;

  if (Array.isArray(alternatives) && alternatives.length > 0) {
    for (const alt of alternatives) {
      if (!alt) continue;
      if (matchesCandidate(cleanUser, normalize(alt))) return true;
    }
  }

  return false;
}

/**
 * Resolves a normalized, canonical question ID across all formats:
 * - 'sdq_1728...'
 * - 'msg_sdq_1728...'
 * - 'msg_sdq_sdq_1728...'
 * - 'dome_q_13'
 * - 'dome_msg_q_13'
 * - Objects with competitionRef.questionId or questionId
 */
export function getCanonicalQuestionId(idOrMsg: any): string {
  if (!idOrMsg) return '';
  if (typeof idOrMsg === 'object') {
    const raw =
      idOrMsg.competitionRef?.questionId ||
      idOrMsg.questionId ||
      idOrMsg.id ||
      '';
    return getCanonicalQuestionId(raw);
  }
  const str = String(idOrMsg).trim();
  let clean = str.replace(/^msg_/, '');
  clean = clean.replace(/^dome_msg_q_/, 'dome_q_');
  clean = clean.replace(/^sdq_sdq_/, 'sdq_');
  return clean;
}

export function formatSchoolDomePrizeDisplay(
  prizePool?: number,
  prizeCurrency?: 'NGN' | 'GP'
): string {
  const amount = Math.max(0, Number(prizePool ?? 50000) || 0);
  const currency = prizeCurrency || 'GP';
  return currency === 'NGN'
    ? `₦${amount.toLocaleString()}`
    : `${amount.toLocaleString()} GP`;
}

export function syncAnnouncementTextWithSeason(
  messageText: string,
  season?: Pick<SchoolDomeSeason, 'seasonNumber' | 'title' | 'prizePool' | 'prizeCurrency'> | null
): string {
  if (!messageText || !season) return messageText;
  if (messageText.includes('HAS CONCLUDED')) return messageText;

  const prizeDisplay = formatSchoolDomePrizeDisplay(season.prizePool, season.prizeCurrency);
  let nextText = messageText;

  if (season.seasonNumber !== undefined && season.seasonNumber !== null) {
    nextText = nextText.replace(
      /(Welcome to School Dome Season #)\d+(!)/i,
      `$1${season.seasonNumber}$2`
    );
  }

  if (season.title) {
    nextText = nextText.replace(
      /(REGISTRATION IS NOW OPEN FOR )([^!\n]+)(!)/i,
      `$1${season.title}$3`
    );
  }

  nextText = nextText.replace(
    /(\b(?:Compete )?for the\s+)(?:₦\s*)?[\d,]+(?:\s*(?:GP|NGN))?(\s+prize pool)/gi,
    `$1${prizeDisplay}$2`
  );

  nextText = nextText.replace(
    /(Prize Pool:\s*)(?:₦\s*)?[\d,]+(?:\s*(?:GP|NGN))?(?:\s*\.)?/gi,
    `$1${prizeDisplay}.`
  );

  return nextText;
}

// Subscribe to latest/active season
export function subscribeSchoolDomeActiveSeason(
  callback: (season: SchoolDomeSeason) => void
): () => void {
  try {
    const q = query(
      collection(db, 'school_dome_seasons'),
      orderBy('seasonNumber', 'desc'),
      limit(1)
    );

    let lastSeasonJson = '';

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const docData = snapshot.docs[0].data() as SchoolDomeSeason;
          const fullSeason = { ...docData, id: snapshot.docs[0].id };
          const seasonJson = JSON.stringify(fullSeason);
          if (seasonJson !== lastSeasonJson) {
            lastSeasonJson = seasonJson;
            try {
              if (typeof window !== 'undefined') {
                localStorage.setItem('grobax_school_dome_active_season', seasonJson);
              }
            } catch {}
            callback(fullSeason);
          }
        } else {
          // If no season documents exist, return pristine fallback Season 1 without mutative writes inside the listener
          let fallback = DEFAULT_INITIAL_SEASON;
          try {
            if (typeof window !== 'undefined') {
              const stored = localStorage.getItem('grobax_school_dome_active_season');
              if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed) fallback = { ...DEFAULT_INITIAL_SEASON, ...parsed };
              }
            }
          } catch {}
          const fallbackJson = JSON.stringify(fallback);
          if (fallbackJson !== lastSeasonJson) {
            lastSeasonJson = fallbackJson;
            callback(fallback);
          }
        }
      },
      (err) => {
        console.warn('School Dome active season snapshot notice:', err);
        let fallback = DEFAULT_INITIAL_SEASON;
        try {
          if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('grobax_school_dome_active_season');
            if (stored) {
              const parsed = JSON.parse(stored);
              if (parsed && parsed.status !== 'ended') {
                fallback = { ...DEFAULT_INITIAL_SEASON, ...parsed };
              }
            }
          }
        } catch {}
        const fallbackJson = JSON.stringify(fallback);
        if (fallbackJson !== lastSeasonJson) {
          lastSeasonJson = fallbackJson;
          callback(fallback);
        }
      }
    );

    return unsubscribe;
  } catch (err) {
    console.warn('School Dome active season subscription failed:', err);
    let fallback = DEFAULT_INITIAL_SEASON;
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('grobax_school_dome_active_season');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.status !== 'ended') {
            fallback = { ...DEFAULT_INITIAL_SEASON, ...parsed };
          }
        }
      }
    } catch {}
    callback(fallback);
    return () => {};
  }
}

let _domeSeasonsCache: { ts: number; list: SchoolDomeSeason[] } | null = null;
let _domeSeasonsInFlight: Promise<SchoolDomeSeason[]> | null = null;

export async function fetchSchoolDomeSeasons(forceRefresh = false): Promise<SchoolDomeSeason[]> {
  if (!forceRefresh && _domeSeasonsCache && Date.now() - _domeSeasonsCache.ts < 60_000) {
    return _domeSeasonsCache.list;
  }
  if (_domeSeasonsInFlight) return _domeSeasonsInFlight;

  _domeSeasonsInFlight = (async () => {
    try {
      const q = query(
        collection(db, 'school_dome_seasons'),
        orderBy('seasonNumber', 'desc'),
        limit(20)
      );
      const snapshot = await getDocs(q);
      const list: SchoolDomeSeason[] = snapshot.empty
        ? []
        : snapshot.docs.map((d) => ({ ...(d.data() as SchoolDomeSeason), id: d.id }));
      list.sort((a, b) => (b.seasonNumber || 0) - (a.seasonNumber || 0));
      _domeSeasonsCache = { ts: Date.now(), list };
      return list;
    } catch (err) {
      console.warn('School Dome seasons fetch notice:', err);
      return _domeSeasonsCache?.list || [];
    } finally {
      _domeSeasonsInFlight = null;
    }
  })();

  return _domeSeasonsInFlight;
}

// Subscribe to all seasons (for Results / Winners tab)
export function subscribeSchoolDomeSeasons(
  callback: (seasons: SchoolDomeSeason[]) => void
): () => void {
  try {
    const q = query(
      collection(db, 'school_dome_seasons'),
      orderBy('seasonNumber', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        let list: SchoolDomeSeason[] = [];
        if (!snapshot.empty) {
          list = snapshot.docs.map(d => ({
            ...(d.data() as SchoolDomeSeason),
            id: d.id,
          }));
        }

        // Order descending: latest seasons first
        list.sort((a, b) => (b.seasonNumber || 0) - (a.seasonNumber || 0));
        callback(list);
      },
      (err) => {
        console.warn('School Dome seasons snapshot notice:', err);
        callback([]);
      }
    );

    return unsubscribe;
  } catch {
    callback([]);
    return () => {};
  }
}

// Subscribe to live messages
export function subscribeSchoolDomeMessages(
  seasonId: string,
  callback: (messages: SchoolDomeMessage[]) => void
): () => void {
  try {
    const q = query(
      collection(db, 'school_dome_messages'),
      orderBy('timestamp', 'desc'),
      limit(40)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const msgs = snapshot.docs
            .map(d => {
              const data = d.data() as any;
              const cleanReactions: Record<string, number> = {};
              if (data.reactions && typeof data.reactions === 'object') {
                for (const [em, count] of Object.entries(data.reactions)) {
                  let num = 0;
                  if (typeof count === 'number') {
                    num = count;
                  } else if (count && typeof count === 'object' && (count as any).__op === 'increment') {
                    num = Number((count as any).value) || 1;
                  } else if (!isNaN(Number(count))) {
                    num = Number(count);
                  }
                  if (num > 0) cleanReactions[em] = num;
                }
              }
              return {
                ...data,
                id: d.id,
                reactions: cleanReactions,
              } as SchoolDomeMessage;
            })
            .filter(m => !m.isDeleted)
            .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
          callback(msgs);
        } else {
          callback(DEFAULT_INITIAL_MESSAGES);
        }
      },
      (err) => {
        console.warn('School Dome messages snapshot notice:', err);
        callback(DEFAULT_INITIAL_MESSAGES);
      }
    );

    return unsubscribe;
  } catch {
    callback(DEFAULT_INITIAL_MESSAGES);
    return () => {};
  }
}

// Subscribe to active question
export function subscribeSchoolDomeActiveQuestion(
  seasonId: string,
  callback: (question: SchoolDomeQuestion | null) => void
): () => void {
  try {
    const q = query(
      collection(db, 'school_dome_questions'),
      where('seasonId', '==', seasonId),
      where('status', '==', 'active'),
      limit(1)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const qData = snapshot.docs[0].data() as SchoolDomeQuestion;
          const fullQ = { ...qData, id: snapshot.docs[0].id };
          try {
            if (typeof window !== 'undefined') {
              localStorage.setItem('grobax_school_dome_active_question', JSON.stringify(fullQ));
            }
          } catch {}
          callback(fullQ);
        } else {
          let fallback: SchoolDomeQuestion | null = null;
          try {
            if (typeof window !== 'undefined') {
              const stored = localStorage.getItem('grobax_school_dome_active_question');
              if (stored) {
                const parsed = JSON.parse(stored);
                // ONLY accept cached question if it is genuinely active and not expired in time
                if (parsed && parsed.status === 'active' && parsed.endAt && parsed.endAt > Date.now()) {
                  fallback = parsed;
                } else {
                  localStorage.removeItem('grobax_school_dome_active_question');
                }
              }
            }
          } catch {}
          callback(fallback);
        }
      },
      (err) => {
        console.warn('School Dome active question snapshot notice:', err);
        let fallback: SchoolDomeQuestion | null = null;
        try {
          if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('grobax_school_dome_active_question');
            if (stored) {
              const parsed = JSON.parse(stored);
              if (parsed && parsed.status === 'active' && parsed.endAt && parsed.endAt > Date.now()) {
                fallback = parsed;
              } else {
                localStorage.removeItem('grobax_school_dome_active_question');
              }
            }
          }
        } catch {}
        callback(fallback);
      }
    );

    return unsubscribe;
  } catch {
    callback(DEFAULT_INITIAL_QUESTION?.status === 'active' ? DEFAULT_INITIAL_QUESTION : null);
    return () => {};
  }
}

// Subscribe to all questions of a season (for archive/results)
export function subscribeSchoolDomeQuestions(
  seasonId: string,
  callback: (questions: SchoolDomeQuestion[]) => void
): () => void {
  try {
    const q = query(
      collection(db, 'school_dome_questions'),
      where('seasonId', '==', seasonId),
      orderBy('questionNumber', 'asc')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => ({
            ...(d.data() as SchoolDomeQuestion),
            id: d.id,
          }));
          callback(list);
        } else {
          callback(DEFAULT_INITIAL_QUESTION ? [DEFAULT_INITIAL_QUESTION] : []);
        }
      },
      () => {
        callback(DEFAULT_INITIAL_QUESTION ? [DEFAULT_INITIAL_QUESTION] : []);
      }
    );

    return unsubscribe;
  } catch {
    callback(DEFAULT_INITIAL_QUESTION ? [DEFAULT_INITIAL_QUESTION] : []);
    return () => {};
  }
}

// Register user for current season (only allowed before first question)
export async function registerUserForSchoolDome(
  seasonId: string,
  user: UserProfile
): Promise<{ success: boolean; message: string }> {
  try {
    const userId = user?.id || (user as any)?.uid || (user as any)?.userId || '';
    if (!userId) {
      return { success: false, message: 'Please sign in or complete your profile to register for School Dome.' };
    }

    const seasonRef = doc(db, 'school_dome_seasons', seasonId);
    let seasonSnap = await getDoc(seasonRef);
    let seasonData: SchoolDomeSeason;

    if (!seasonSnap.exists()) {
      // Auto-bootstrap Season 1 or restore from local cache if database record was just reset
      let fallbackSeason: SchoolDomeSeason = { ...DEFAULT_INITIAL_SEASON, id: seasonId };
      try {
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('grobax_school_dome_active_season');
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed && parsed.id === seasonId) {
              fallbackSeason = parsed;
            }
          }
        }
      } catch {}
      await setDoc(seasonRef, fallbackSeason, { merge: false });
      seasonData = fallbackSeason;
    } else {
      seasonData = seasonSnap.data() as SchoolDomeSeason;
    }

    // RULE: Registration locks permanently once first question is launched
    if (
      seasonData.isRegistrationLocked ||
      seasonData.firstQuestionLaunched ||
      (seasonData.totalQuestionsLaunched && seasonData.totalQuestionsLaunched > 0) ||
      (seasonData.currentQuestionNumber && seasonData.currentQuestionNumber > 0)
    ) {
      return {
        success: false,
        message: 'Registration is permanently closed. Users cannot participate or register any longer after the first question has been launched.',
      };
    }

    if (seasonData.status === 'ended') {
      return { success: false, message: 'This season has already concluded.' };
    }

    const regList = seasonData.registeredUserIds || [];
    if (regList.includes(userId)) {
      return { success: true, message: 'You are already registered for this season!' };
    }

    // Add participant with full subscription plan tracking
    const planEligibility = checkScholarSchoolDomePlanEligibility(user, null);
    const partRef = doc(db, 'school_dome_registrations', `${seasonId}_${userId}`);
    const participant: SchoolDomeParticipant = {
      id: `${seasonId}_${userId}`,
      seasonId,
      userId,
      userName: user.name || (user as any).username || 'Scholar',
      userAvatar: user.avatar,
      institution: user.institution,
      department: user.department,
      level: user.level,
      isPremium: planEligibility.userTierName === 'vip' || planEligibility.userTierName === 'premium' || Boolean(user.isPremium || user.isVip),
      isVip: planEligibility.userTierName === 'vip' || Boolean(user.isVip),
      subscriptionTier: user.subscriptionTier || (planEligibility.userTierName === 'vip' ? 'VIP SCHOLAR' : planEligibility.userTierName === 'premium' ? 'PREMIUM SCHOLAR' : 'Free Scholar'),
      subscriptionPlan: user.subscriptionPlan || planEligibility.userPlanName,
      planId: user.activePlanId || user.planId || planEligibility.userPlanId,
      membershipTier: user.membershipTier || (planEligibility.userTierName === 'vip' ? 'VIP SCHOLAR' : planEligibility.userTierName === 'premium' ? 'PREMIUM SCHOLAR' : 'Free Scholar'),
      status: 'active',
      registeredAt: Date.now(),
      correctAnswersCount: 0,
    };

    // Update season registered & active lists in parallel with participant record
    const updatedRegistered = Array.from(new Set([...regList, userId]));
    const updatedActive = Array.from(new Set([...(seasonData.activeUserIds || []), userId]));

    const updatedSeason: SchoolDomeSeason = {
      ...seasonData,
      registeredUserIds: updatedRegistered,
      activeUserIds: updatedActive,
      status: seasonData.status === 'registration_open' ? 'registration_open' : 'active',
    };

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(updatedSeason));
        window.dispatchEvent(new CustomEvent('school_dome_season_updated', { detail: updatedSeason }));
      } catch {}
    }

    await Promise.all([
      setDoc(partRef, participant, { merge: true }),
      setDoc(seasonRef, {
        registeredUserIds: updatedRegistered,
        activeUserIds: updatedActive,
        updatedAt: Date.now(),
      }, { merge: true }),
    ]);

    return { success: true, message: 'Registered successfully! Good luck in the Arena.' };
  } catch (err: any) {
    console.error('Error registering for School Dome:', err);
    return { success: false, message: err.message || 'Failed to register.' };
  }
}

export const isMockSchoolDomeMessage = (m: any): boolean => {
  if (!m || !m.id) return false;
  const mockIds = ['dome_msg_welcome', 'dome_msg_q_13', 'dome_msg_user_1', 'dome_msg_user_2', 'dome_msg_user_3'];
  return mockIds.includes(m.id) || m.id.startsWith('mock_') || (m as any).isMock === true;
};

export interface SchoolDomeSendResult {
  outcome?:
    | 'survived'
    | 'eliminated'
    | 'spectating'
    | 'normal'
    | 'ineligible_plan'
    | 'duplicate'
    | 'expired'
    | 'error';
  isCorrect?: boolean;
  reason?: string;
  persisted?: boolean;
  questionId?: string;
}

function getCandidateQuestionDocIds(rawId?: string | null): string[] {
  if (!rawId) return [];
  const trimmed = String(rawId).trim();
  if (!trimmed) return [];
  const canonical = getCanonicalQuestionId(trimmed);
  const candidates = new Set<string>([trimmed]);
  if (canonical) {
    candidates.add(canonical);
    if (canonical.startsWith('sdq_')) {
      candidates.add(canonical.replace(/^sdq_/, ''));
    } else if (!canonical.startsWith('dome_q_')) {
      candidates.add(`sdq_${canonical}`);
    }
  }
  if (trimmed.startsWith('msg_sdq_')) candidates.add(trimmed.replace(/^msg_/, ''));
  if (trimmed.startsWith('msg_')) candidates.add(trimmed.replace(/^msg_/, ''));
  if (trimmed.startsWith('dome_msg_q_')) candidates.add(trimmed.replace(/^dome_msg_q_/, 'dome_q_'));
  return Array.from(candidates).filter(Boolean);
}

// Helper to resolve whether a message explicitly targets a given canonical question ID
function doesMessageTargetQuestion(msg: Partial<SchoolDomeMessage>, canonicalQId: string, qText?: string): boolean {
  if (!msg || !canonicalQId) return false;
  if (msg.type === 'question' || msg.type === 'announcement' || msg.type === 'system') return false;
  if (msg.questionId && getCanonicalQuestionId(msg.questionId) === canonicalQId) return true;
  if ((msg.replyTo as any)?.questionId && getCanonicalQuestionId((msg.replyTo as any).questionId) === canonicalQId) return true;
  if (msg.replyTo?.id && getCanonicalQuestionId(msg.replyTo.id) === canonicalQId) return true;
  if (
    msg.isAnswer &&
    msg.replyTo?.messageSnippet &&
    qText &&
    qText.length >= 8 &&
    msg.replyTo.messageSnippet.includes(qText.slice(0, 15))
  ) {
    return true;
  }
  return false;
}

// In-flight deduplication per (userId, canonicalQuestionId) within the current client
const inFlightSubmissions = new Set<string>();

// Send Message & Evaluate Live Answers
export async function sendSchoolDomeMessage(
  message: SchoolDomeMessage,
  currentSeason: SchoolDomeSeason | null,
  activeQuestion: SchoolDomeQuestion | null,
  userProfile?: any,
  options?: {
    submittedAt?: number;
    altUserId?: string;
    isRegisteredHint?: boolean;
  }
): Promise<SchoolDomeSendResult> {
  const submittedAt = Number(options?.submittedAt || (message as any).submittedAt || message.timestamp || Date.now());
  const msgRef = doc(db, 'school_dome_messages', message.id);
  const userIdsToCheck = Array.from(
    new Set([message.userId, options?.altUserId, userProfile?.id, userProfile?.uid].filter(Boolean) as string[])
  );

  // Determine whether this message is explicitly targeting a question card
  const rawTargetQId =
    message.questionId ||
    (message.replyTo as any)?.questionId ||
    (message.replyTo?.id && (
      String(message.replyTo.id).includes('sdq_') ||
      String(message.replyTo.id).includes('dome_q_') ||
      String(message.replyTo.id).includes('dome_msg_q_') ||
      (activeQuestion && getCanonicalQuestionId(message.replyTo.id) === getCanonicalQuestionId(activeQuestion.id))
    )
      ? message.replyTo.id
      : '') ||
    (message.isAnswer ? activeQuestion?.id : '') ||
    '';

  const canonicalTargetQId = rawTargetQId
    ? getCanonicalQuestionId(rawTargetQId)
    : activeQuestion &&
      message.replyTo?.messageSnippet &&
      activeQuestion.questionText &&
      message.replyTo.messageSnippet.includes(activeQuestion.questionText.slice(0, 15))
    ? getCanonicalQuestionId(activeQuestion.id)
    : '';

  const isExplicitAnswerAttempt = Boolean(
    message.type === 'normal' &&
      message.messageText &&
      currentSeason &&
      (message.isAnswer || canonicalTargetQId)
  );

  // Standard chat message (not an answer attempt): keep instant 0ms drop path
  if (!isExplicitAnswerAttempt || !currentSeason) {
    try {
      const cleanMsg = JSON.parse(JSON.stringify(message, (_, v) => (v === undefined ? null : v)));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('school_dome_message_posted', { detail: cleanMsg }));
      }
      await setDoc(msgRef, cleanMsg);
      return { outcome: 'normal', persisted: true };
    } catch (err) {
      console.error('Error sending School Dome message:', err);
      throw err;
    }
  }

  // If season is currently paused by Arbiter, answers are frozen
  if (currentSeason.status === 'paused') {
    const cleanMsg = JSON.parse(JSON.stringify({ ...message, isAnswer: false }, (_, v) => (v === undefined ? null : v)));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('school_dome_message_posted', { detail: cleanMsg }));
    }
    await setDoc(msgRef, cleanMsg).catch(() => {});
    return { outcome: 'normal', reason: 'Season is paused', persisted: true };
  }

  // Prevent duplicate concurrent in-flight submissions from this client for the same question
  const submissionLockKey = `${currentSeason.id}_${message.userId}_${canonicalTargetQId || activeQuestion?.id || 'q'}`;
  if (inFlightSubmissions.has(submissionLockKey)) {
    return {
      outcome: 'duplicate',
      reason: 'Your answer is already being submitted. Please wait a moment.',
      persisted: false,
    };
  }
  inFlightSubmissions.add(submissionLockKey);

  try {
    // 1. Fetch authoritative fresh season & question docs (bypass short-TTL cache)
    const seasonRef = doc(db, 'school_dome_seasons', currentSeason.id);
    const freshSeasonSnap = await getDoc(seasonRef, { bypassCache: true }).catch(() => null);
    const effectiveSeason: SchoolDomeSeason =
      freshSeasonSnap && freshSeasonSnap.exists()
        ? ({ ...(freshSeasonSnap.data() as SchoolDomeSeason), id: currentSeason.id })
        : currentSeason;

    if (effectiveSeason.status === 'paused') {
      return { outcome: 'normal', reason: 'Season is paused', persisted: false };
    }

    // Resolve fresh authoritative question doc so correctAnswer/endAt/repliedUserIds are never missing or stale
    let effectiveQuestion: SchoolDomeQuestion | null = null;
    let effectiveQDocId = '';
    const candidateQIds = Array.from(
      new Set([
        ...getCandidateQuestionDocIds(rawTargetQId),
        ...getCandidateQuestionDocIds(activeQuestion?.id),
      ])
    );

    // Prioritize matching canonicalTargetQId when fetching from DB
    const orderedCandidates = canonicalTargetQId
      ? candidateQIds.filter((id) => getCanonicalQuestionId(id) === canonicalTargetQId).concat(
          candidateQIds.filter((id) => getCanonicalQuestionId(id) !== canonicalTargetQId)
        )
      : candidateQIds;

    for (const candId of orderedCandidates) {
      if (canonicalTargetQId && getCanonicalQuestionId(candId) !== canonicalTargetQId) continue;
      const snap = await getDoc(doc(db, 'school_dome_questions', candId), { bypassCache: true }).catch(() => null);
      if (snap && snap.exists()) {
        effectiveQuestion = { ...(snap.data() as SchoolDomeQuestion), id: snap.id };
        effectiveQDocId = snap.id;
        break;
      }
    }

    if (!effectiveQuestion && activeQuestion) {
      const activeCanonical = getCanonicalQuestionId(activeQuestion.id);
      if (!canonicalTargetQId || activeCanonical === canonicalTargetQId) {
        effectiveQuestion = activeQuestion;
        effectiveQDocId = activeQuestion.id;
      }
    }

    if (!effectiveQuestion) {
      // Target wasn't a real question document; deliver as normal chat so message isn't lost
      const cleanMsg = JSON.parse(JSON.stringify(message, (_, v) => (v === undefined ? null : v)));
      await setDoc(msgRef, cleanMsg).catch(() => {});
      return { outcome: 'normal', persisted: true };
    }

    const canonicalQId = getCanonicalQuestionId(effectiveQuestion.id);

    // 2. Check user registration & standing across all known UIDs + registration doc
    let matchedRegDocId = '';
    let existingRegData: any = null;
    for (const uid of userIdsToCheck) {
      const regSnap = await getDoc(doc(db, 'school_dome_registrations', `${effectiveSeason.id}_${uid}`), {
        bypassCache: true,
      }).catch(() => null);
      if (regSnap && regSnap.exists()) {
        matchedRegDocId = `${effectiveSeason.id}_${uid}`;
        existingRegData = regSnap.data();
        break;
      }
    }

    const regMatchedUid =
      userIdsToCheck.find((uid) => effectiveSeason.registeredUserIds?.includes(uid)) ||
      userIdsToCheck.find((uid) => currentSeason.registeredUserIds?.includes(uid)) ||
      (matchedRegDocId ? matchedRegDocId.replace(`${effectiveSeason.id}_`, '') : '');

    const activeMatchedUid =
      userIdsToCheck.find((uid) => effectiveSeason.activeUserIds?.includes(uid)) ||
      userIdsToCheck.find((uid) => currentSeason.activeUserIds?.includes(uid)) ||
      '';

    const eliminatedInSeason = userIdsToCheck.some(
      (uid) =>
        effectiveSeason.eliminatedUserIds?.includes(uid) ||
        existingRegData?.status === 'eliminated'
    );

    const isRegistered = Boolean(regMatchedUid || existingRegData || options?.isRegisteredHint);
    const isStillStanding = Boolean(
      isRegistered &&
        !eliminatedInSeason &&
        (activeMatchedUid ||
          !effectiveSeason.firstQuestionLaunched ||
          !effectiveSeason.activeUserIds ||
          effectiveSeason.activeUserIds.length === 0)
    );

    // Check if the user is a staff/admin moderator testing/answering
    const isStaffUser = Boolean(
      userProfile?.role === 'admin' ||
        userProfile?.role === 'super_admin' ||
        userProfile?.role === 'community_manager' ||
        userProfile?.managerRole ||
        message.userId === PRIMARY_SUPER_ADMIN_UID
    );

    // If user is not registered or already eliminated, treat as spectator (don't overwrite elimination)
    if (!isStaffUser && (!isRegistered || !isStillStanding)) {
      const cleanMsg = JSON.parse(
        JSON.stringify({ ...message, timestamp: submittedAt }, (_, v) => (v === undefined ? null : v))
      );
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('school_dome_message_posted', { detail: cleanMsg }));
      }
      await setDoc(msgRef, cleanMsg).catch(() => {});
      return { outcome: 'spectating', persisted: true, questionId: effectiveQDocId };
    }

    const recordUid = activeMatchedUid || regMatchedUid || message.userId;

    // 3. Check subscription plan eligibility for this question
    const subjectUser = userProfile || message;
    const planEligibility = checkScholarSchoolDomePlanEligibility(subjectUser, effectiveQuestion);
    if (!planEligibility.isEligible && !isStaffUser) {
      return {
        outcome: 'ineligible_plan',
        reason: planEligibility.reason || `Question restricted to ${planEligibility.requiredPlanText}`,
        persisted: false,
        questionId: effectiveQDocId,
      };
    }

    // 4. Duplicate prevention (1 attempt per question card) across question arrays + per-user registration doc
    const prevRegAttempt =
      existingRegData?.answersByQuestion?.[canonicalQId] ||
      existingRegData?.answersByQuestion?.[effectiveQDocId] ||
      null;
    const alreadyInQuestion = userIdsToCheck.some(
      (uid) =>
        effectiveQuestion!.repliedUserIds?.includes(uid) ||
        effectiveQuestion!.survivorUserIds?.includes(uid) ||
        effectiveQuestion!.eliminatedUserIds?.includes(uid)
    );

    if (prevRegAttempt || alreadyInQuestion) {
      return {
        outcome: 'duplicate',
        isCorrect:
          typeof prevRegAttempt?.isCorrect === 'boolean'
            ? prevRegAttempt.isCorrect
            : userIdsToCheck.some((uid) => effectiveQuestion!.survivorUserIds?.includes(uid)),
        reason: 'You already submitted your answer for this question.',
        persisted: true,
        questionId: effectiveQDocId,
      };
    }

    // 5. Deadline validation using client submission timestamp + small clock/network grace window
    const effectiveEndAt = Number(effectiveQuestion.endAt || 0);
    const deadlineWithGrace = effectiveEndAt > 0 ? effectiveEndAt + ANSWER_DEADLINE_GRACE_MS : Infinity;

    if (submittedAt > deadlineWithGrace) {
      return {
        outcome: 'expired',
        reason: 'Time expired before your answer was submitted.',
        persisted: false,
        questionId: effectiveQDocId,
      };
    }

    // Guard against missing correctAnswer on a stale fallback object
    if (!effectiveQuestion.correctAnswer) {
      throw new Error('Unable to load official question answer right now. Please retry.');
    }

    // 6. Validate answer accurately
    const isCorrect = isAnswerCorrect(
      message.messageText,
      effectiveQuestion.correctAnswer,
      effectiveQuestion.acceptedAlternativeAnswers
    );

    const enrichedMessage: SchoolDomeMessage = {
      ...message,
      timestamp: submittedAt,
      isAnswer: true,
      isCorrect,
      evalStatus: isCorrect ? 'correct' : 'wrong',
      questionId: effectiveQDocId,
      questionNumber: effectiveQuestion.questionNumber,
    };
    const cleanMsg = JSON.parse(
      JSON.stringify({ ...enrichedMessage, submittedAt }, (_, v) => (v === undefined ? null : v))
    );

    const qRef = doc(db, 'school_dome_questions', effectiveQDocId);
    const partRef = doc(db, 'school_dome_registrations', `${effectiveSeason.id}_${recordUid}`);

    const attemptRecord = {
      questionId: effectiveQDocId,
      canonicalQuestionId: canonicalQId,
      questionNumber: effectiveQuestion.questionNumber,
      answerText: message.messageText.trim(),
      isCorrect,
      evalStatus: isCorrect ? 'correct' : 'wrong',
      submittedAt,
      messageId: message.id,
      recordedAt: Date.now(),
    };

    // 7. Write zero-contention per-message & per-user records FIRST with retries
    const writeMessagePromise = retryOperation(
      () => setDoc(msgRef, cleanMsg, { merge: true, throwOnError: true }),
      3,
      120
    );

    const writeRegistrationPromise = retryOperation(
      () => {
        if (isCorrect) {
          return setDoc(
            partRef,
            {
              seasonId: effectiveSeason.id,
              userId: recordUid,
              status: 'active',
              lastAnsweredQuestionId: effectiveQDocId,
              lastAnsweredAt: submittedAt,
              correctAnswersCount: increment(1),
              answersByQuestion: {
                [canonicalQId]: attemptRecord,
              },
              updatedAt: serverTimestamp(),
            },
            { merge: true, bypassCache: true, throwOnError: true }
          );
        }
        return setDoc(
          partRef,
          {
            seasonId: effectiveSeason.id,
            userId: recordUid,
            ...(isStaffUser
              ? {}
              : {
                  status: 'eliminated',
                  eliminatedAtQuestionNumber: effectiveQuestion!.questionNumber,
                  eliminatedAt: submittedAt,
                  eliminationReason: 'incorrect_answer',
                }),
            lastAnsweredQuestionId: effectiveQDocId,
            lastAnsweredAt: submittedAt,
            answersByQuestion: {
              [canonicalQId]: attemptRecord,
            },
            updatedAt: serverTimestamp(),
          },
          { merge: true, bypassCache: true, throwOnError: true }
        );
      },
      3,
      120
    );

    // 8. Update question document with fresh read + arrayUnion + post-write verification retry
    // (Protects against concurrent last-writer-wins overwrites when multiple scholars submit simultaneously.)
    const writeQuestionVerified = async (): Promise<boolean> => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const updatePayload: Record<string, any> = isCorrect
            ? {
                survivorUserIds: arrayUnion(recordUid),
                repliedUserIds: arrayUnion(recordUid),
                repliedUsernames: arrayUnion(message.userName),
                totalSubmissionsCount: increment(1),
                updatedAt: serverTimestamp(),
              }
            : {
                eliminatedUserIds: arrayUnion(recordUid),
                repliedUserIds: arrayUnion(recordUid),
                repliedUsernames: arrayUnion(message.userName),
                totalSubmissionsCount: increment(1),
                updatedAt: serverTimestamp(),
              };

          await updateDoc(qRef, updatePayload, {
            bypassCache: true,
            throwIfMissing: true,
            throwOnError: true,
          });

          // Brief jitter then verify our UID survived concurrent writes
          await delayMs(60 + Math.floor(Math.random() * 80));
          const verifySnap = await getDoc(qRef, { bypassCache: true });
          if (verifySnap.exists()) {
            const vData = verifySnap.data() as SchoolDomeQuestion;
            const listToVerify = isCorrect ? vData.survivorUserIds : vData.eliminatedUserIds;
            const repliedOk = Array.isArray(vData.repliedUserIds) && vData.repliedUserIds.includes(recordUid);
            const outcomeOk = Array.isArray(listToVerify) && listToVerify.includes(recordUid);
            if (repliedOk && outcomeOk) return true;
          }
        } catch (err) {
          if (attempt === 3) {
            console.warn('[SchoolDome] Question doc update retry exhausted (reconciled via message/reg doc):', err);
          } else {
            await delayMs(120 * attempt + Math.floor(Math.random() * 80));
          }
        }
      }
      return false;
    };

    const [msgResult, regResult, qVerified] = await Promise.allSettled([
      writeMessagePromise,
      writeRegistrationPromise,
      writeQuestionVerified(),
    ]);

    const msgPersisted = msgResult.status === 'fulfilled';
    const regPersisted = regResult.status === 'fulfilled';
    const qPersisted = qVerified.status === 'fulfilled' && qVerified.value === true;

    // Require at least the message OR registration record to persist remotely so we never falsely confirm a dropped answer
    if (!msgPersisted && !regPersisted && !qPersisted) {
      throw new Error('Network error while recording your answer. Please retry immediately.');
    }

    // 9. Update season standing if wrong (or restore if correct and question closed early during network delay)
    if (!isCorrect && !isStaffUser) {
      try {
        await retryOperation(
          () =>
            updateDoc(
              seasonRef,
              {
                activeUserIds: arrayRemove(...userIdsToCheck),
                eliminatedUserIds: arrayUnion(recordUid),
                updatedAt: serverTimestamp(),
              },
              { bypassCache: true, throwOnError: true }
            ),
          3,
          120
        );
      } catch (seasonErr) {
        console.warn('[SchoolDome] Season elimination update notice:', seasonErr);
      }

      if (typeof window !== 'undefined') {
        try {
          const cachedSeasonStr = localStorage.getItem('grobax_school_dome_active_season');
          const cachedObj = cachedSeasonStr ? JSON.parse(cachedSeasonStr) : { ...effectiveSeason };
          cachedObj.activeUserIds = (cachedObj.activeUserIds || []).filter((id: string) => !userIdsToCheck.includes(id));
          cachedObj.eliminatedUserIds = Array.from(new Set([...(cachedObj.eliminatedUserIds || []), recordUid]));
          localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(cachedObj));
          window.dispatchEvent(new CustomEvent('school_dome_season_updated', { detail: cachedObj }));
        } catch {}
      }
    } else if (isCorrect && effectiveQuestion.status === 'closed') {
      // Network delay rescue: question was already closed by another client slightly before this valid pre-deadline answer landed
      try {
        await retryOperation(
          () =>
            updateDoc(
              seasonRef,
              {
                activeUserIds: arrayUnion(recordUid),
                eliminatedUserIds: arrayRemove(...userIdsToCheck),
                updatedAt: serverTimestamp(),
              },
              { bypassCache: true, throwOnError: true }
            ),
          3,
          120
        );
      } catch (restoreErr) {
        console.warn('[SchoolDome] Season survivor restore notice:', restoreErr);
      }
    }

    // Emit the evaluated message event so UI updates immediately with verified ✓ / ✕
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('school_dome_message_posted', { detail: cleanMsg }));
    }

    return {
      outcome: isCorrect ? 'survived' : 'eliminated',
      isCorrect,
      persisted: msgPersisted || regPersisted || qPersisted,
      questionId: effectiveQDocId,
    };
  } catch (err) {
    console.error('Error sending School Dome message:', err);
    throw err;
  } finally {
    inFlightSubmissions.delete(submissionLockKey);
  }
}

// React to School Dome message
export async function reactSchoolDomeMessage(messageId: string, emoji: string): Promise<void> {
  try {
    const msgRef = doc(db, 'school_dome_messages', messageId);
    let fallbackMsg: any = DEFAULT_INITIAL_MESSAGES.find(m => m.id === messageId) || null;
    if (!fallbackMsg && typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('grobax_school_dome_cached_messages');
        if (stored) {
          const list = JSON.parse(stored);
          if (Array.isArray(list)) {
            fallbackMsg = list.find((m: any) => m.id === messageId);
          }
        }
      } catch {}
    }

    const baseData = fallbackMsg ? { ...fallbackMsg } : {};
    delete baseData.reactions; // Don't overwrite reactions with stale snapshot

    await setDoc(
      msgRef,
      {
        ...baseData,
        reactions: {
          [emoji]: increment(1),
        },
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('school_dome_message_reacted', {
          detail: { messageId, emoji },
        })
      );
    }
  } catch (err) {
    console.warn('Error reacting to School Dome message:', err);
  }
}

// Delete School Dome message
export async function deleteSchoolDomeMessage(messageId: string): Promise<void> {
  try {
    const msgRef = doc(db, 'school_dome_messages', messageId);
    await updateDoc(msgRef, { isDeleted: true, updatedAt: serverTimestamp() });
  } catch (err) {
    console.warn('Error deleting School Dome message:', err);
  }
}

// Admin: Launch a Live School Dome Question Challenge
export async function createSchoolDomeQuestion(
  seasonId: string,
  questionData: {
    questionText: string;
    correctAnswer: string;
    acceptedAlternativeAnswers?: string[];
    timeLimitSeconds?: number;
    targetTier?: 'free' | 'premium' | 'vip' | 'all';
    allowedPlanIds?: string[];
    targetPlanName?: string;
    allowFreeParticipation?: boolean;
    questionNumber?: number;
    winnerLimit?: number;
    gpRewardPerWinner?: number;
  },
  adminUid?: string,
  adminName?: string,
  precomputedQuestion?: SchoolDomeQuestion,
  precomputedMessage?: SchoolDomeMessage
): Promise<SchoolDomeQuestion> {
  try {
    const now = precomputedQuestion?.startAt || Date.now();
    const timeLimit = precomputedQuestion?.timeLimitSeconds || Math.max(15, Number(questionData.timeLimitSeconds) || 300);
    const endAt = precomputedQuestion?.endAt || (now + timeLimit * 1000);
    const qId = precomputedQuestion?.id || ('sdq_' + now + '_' + Math.random().toString(36).substring(2, 6));
    const winnerLimit = Number(questionData.winnerLimit) || 1;
    const gpReward = Number(questionData.gpRewardPerWinner) || 500;
    const targetTier = questionData.targetTier || 'premium';
    const allowedPlanIds = questionData.allowedPlanIds;
    const targetPlanName = questionData.targetPlanName;
    const nextQNumber = precomputedQuestion?.questionNumber || questionData.questionNumber || 1;

    const allowFree = Boolean(
      targetTier === 'all' ||
      targetTier === 'free' ||
      questionData.allowFreeParticipation === true ||
      precomputedQuestion?.allowFreeParticipation === true ||
      (targetPlanName || '').toLowerCase().includes('all user') ||
      (targetPlanName || '').toLowerCase().includes('free + premium') ||
      (targetPlanName || '').toLowerCase().includes('free users') ||
      (targetPlanName || '').toLowerCase().includes('open to all')
    );

    const newQuestion: SchoolDomeQuestion = precomputedQuestion || {
      id: qId,
      seasonId,
      questionNumber: nextQNumber,
      questionText: questionData.questionText.trim(),
      correctAnswer: questionData.correctAnswer.trim(),
      acceptedAlternativeAnswers: (questionData.acceptedAlternativeAnswers || []).map(s => s.trim()).filter(Boolean),
      timeLimitSeconds: timeLimit,
      targetTier,
      allowedPlanIds,
      targetPlanName,
      allowFreeParticipation: allowFree,
      startAt: now,
      endAt,
      status: 'active',
      survivorUserIds: [],
      eliminatedUserIds: [],
      totalSubmissionsCount: 0,
      repliedUserIds: [],
      repliedUsernames: [],
      createdAt: now,
      createdByUid: adminUid || PRIMARY_SUPER_ADMIN_UID,
      createdByName: adminName || 'Dome Arbiter',
    };

    const targetLabel = targetPlanName || (allowFree ? 'All Users (Free + Premium + VIP)' : targetTier === 'vip' ? 'VIP Only' : 'Premium & VIP');
    const qMessage: SchoolDomeMessage = precomputedMessage || {
      id: 'msg_' + qId,
      seasonId,
      userId: adminUid || PRIMARY_SUPER_ADMIN_UID,
      userName: adminName ? `${adminName} 🛡️` : 'Grobaxy Limited 🛡️',
      userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      institution: 'Grobaax Arena HQ',
      department: 'Chief Moderator',
      level: 'Master',
      isPremium: true,
      isVip: true,
      subscriptionPlan: targetLabel,
      targetTier,
      targetPlanName,
      allowedPlanIds,
      allowFreeParticipation: allowFree,
      messageText: newQuestion.questionText,
      timestamp: now,
      type: 'question',
      questionId: qId,
      competitionRef: {
        competitionId: 'school_dome',
        questionId: qId,
        questionNumber: newQuestion.questionNumber,
        totalQuestions: 20,
        questionText: newQuestion.questionText,
        status: 'active',
        gpRewardPerWinner: gpReward,
        winnerCountLimit: winnerLimit,
        allowFreeParticipation: allowFree,
        targetTier,
        targetPlanName,
        allowedPlanIds,
        timeLimitSeconds: timeLimit,
        startAt: now,
        endAt,
        repliedUserIds: [],
      },
      reactions: { '⚡': 1, '🎯': 1 },
    };

    // Notify local runtime listeners immediately for 0ms question drop into arena feed
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('school_dome_message_posted', { detail: qMessage }));
      } catch {}
    }

    const seasonRef = doc(db, 'school_dome_seasons', seasonId);

    // Ultra-fast parallel writes to Firestore
    await Promise.all([
      setDoc(doc(db, 'school_dome_questions', qId), newQuestion).catch(err => {
        console.warn('Notice saving question doc:', err);
      }),
      setDoc(doc(db, 'school_dome_messages', qMessage.id), qMessage).catch(err => {
        console.warn('Notice saving question message:', err);
      }),
      setDoc(
        seasonRef,
        {
          id: seasonId,
          isRegistrationLocked: true,
          firstQuestionLaunched: true,
          status: 'active',
          currentQuestionNumber: nextQNumber,
          totalQuestionsLaunched: nextQNumber,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(err => {
        console.warn('Notice updating season doc:', err);
      }),
    ]);

    // Auto-close previous active questions & dispatch notification in the background (non-blocking)
    (async () => {
      try {
        const activeQQuery = query(
          collection(db, 'school_dome_questions'),
          where('seasonId', '==', seasonId),
          where('status', '==', 'active')
        );
        const activeSnap = await getDocs(activeQQuery);
        for (const d of activeSnap.docs) {
          if (d.id !== qId) {
            closeSchoolDomeQuestion(seasonId, d.id).catch(() => {});
          }
        }
      } catch (e) {
        console.warn('Notice background closing prior questions:', e);
      }

      try {
        const notifDoc = doc(collection(db, 'notifications'));
        await setDoc(notifDoc, {
          id: notifDoc.id,
          title: `⚡ Live School Dome Question #${nextQNumber}!`,
          message: `Question #${nextQNumber} is now live in the School Dome Arena (${targetLabel}). Answer before time runs out!`,
          type: 'dome',
          isRead: false,
          timestamp: Date.now(),
          createdAt: serverTimestamp(),
          actionUrl: 'school_dome',
        });
        grobaxNotificationService.incrementSection('school_dome', 1);
        if (typeof window !== 'undefined') {
          void import('./pushNotifications')
            .then(({ triggerVerifiedPushEvent }) =>
              triggerVerifiedPushEvent({
                eventType: 'school_dome_question',
                title: `⚡ Live School Dome Question #${nextQNumber}!`,
                message: `Question #${nextQNumber} is now live in the School Dome Arena (${targetLabel}). Open Grobaax to compete.`,
                type: 'dome',
                actionUrl: 'school_dome',
                notificationId: notifDoc.id,
                dedupeKey: `notif_${notifDoc.id}`,
                targetRole: 'ALL',
              })
            )
            .catch(() => {});
        }
      } catch (notifErr) {
        console.warn('Could not dispatch live question notification in background:', notifErr);
      }
    })().catch(() => {});

    return newQuestion;
  } catch (err: any) {
    console.error('Error creating School Dome question:', err);
    // If permission or network issue occurred, still return the question object so UI succeeds
    const fallbackQ: SchoolDomeQuestion = {
      id: 'sdq_' + Date.now(),
      seasonId,
      questionNumber: questionData.questionNumber || 1,
      questionText: questionData.questionText.trim(),
      correctAnswer: questionData.correctAnswer.trim(),
      acceptedAlternativeAnswers: (questionData.acceptedAlternativeAnswers || []).map(s => s.trim()).filter(Boolean),
      timeLimitSeconds: Math.max(15, Number(questionData.timeLimitSeconds) || 300),
      targetTier: questionData.targetTier || 'free',
      allowedPlanIds: questionData.allowedPlanIds,
      targetPlanName: questionData.targetPlanName,
      startAt: Date.now(),
      endAt: Date.now() + 300 * 1000,
      status: 'active',
      survivorUserIds: [],
      eliminatedUserIds: [],
      totalSubmissionsCount: 0,
      repliedUserIds: [],
      repliedUsernames: [],
      createdAt: Date.now(),
      createdByUid: adminUid || PRIMARY_SUPER_ADMIN_UID,
      createdByName: adminName || 'Dome Arbiter',
    };
    return fallbackQ;
  }
}

// Guard against duplicate concurrent close runs inside the same client
const closingQuestionsInProgress = new Map<string, Promise<void>>();

// Admin / Timer: Close & Finalize Active Question (with answer reconciliation before elimination)
export async function closeSchoolDomeQuestion(
  seasonId: string,
  questionId: string,
  options?: { force?: boolean }
): Promise<void> {
  const lockKey = `${seasonId}_${questionId}`;
  const existingRun = closingQuestionsInProgress.get(lockKey);
  if (existingRun) {
    return existingRun;
  }

  const run = (async () => {
    try {
      const qRef = doc(db, 'school_dome_questions', questionId);
      const seasonRef = doc(db, 'school_dome_seasons', seasonId);

      // 1. Read fresh question state (bypass cache)
      let qSnap = await getDoc(qRef, { bypassCache: true });
      if (!qSnap.exists()) return;
      let qData = qSnap.data() as SchoolDomeQuestion;

      // Idempotency: if already closed, skip duplicate calculations immediately
      if (qData.status === 'closed') return;

      // 2. When auto-closing on timer expiry (not manual Admin End Time), allow a brief grace period
      // so in-flight answers clicked before 0:00 finish landing before elimination runs.
      if (!options?.force && qData.endAt) {
        const waitMs = Math.min(
          QUESTION_CLOSE_GRACE_MS,
          Math.max(0, qData.endAt + QUESTION_CLOSE_GRACE_MS - Date.now())
        );
        if (waitMs > 0) {
          await delayMs(waitMs);
          qSnap = await getDoc(qRef, { bypassCache: true });
          if (!qSnap.exists()) return;
          qData = qSnap.data() as SchoolDomeQuestion;
          if (qData.status === 'closed') return;
        }
      }

      const canonicalQId = getCanonicalQuestionId(qData.id || questionId);
      const effectiveEndAt = Number(qData.endAt || 0);
      const deadlineWithGrace = effectiveEndAt > 0 ? effectiveEndAt + ANSWER_DEADLINE_GRACE_MS : Infinity;

      // 3. Reconcile authoritative submissions from per-user registrations & messages before eliminating anyone
      const [seasonSnap, messagesSnap, regsSnap] = await Promise.all([
        getDoc(seasonRef, { bypassCache: true }),
        getDocs(
          query(collection(db, 'school_dome_messages'), where('seasonId', '==', seasonId), limit(200)),
          { bypassCache: true }
        ).catch(() => null),
        getDocs(
          query(collection(db, 'school_dome_registrations'), where('seasonId', '==', seasonId), limit(200)),
          { bypassCache: true }
        ).catch(() => null),
      ]);

      const reconciledSurvivors = new Set<string>(qData.survivorUserIds || []);
      const reconciledWrong = new Set<string>(qData.eliminatedUserIds || []);
      const reconciledReplied = new Set<string>(qData.repliedUserIds || []);
      const earliestAttemptByUser = new Map<
        string,
        { submittedAt: number; isCorrect: boolean; messageId?: string }
      >();

      const recordAttempt = (uid: string, submittedAt: number, isCorrect: boolean, messageId?: string) => {
        if (!uid) return;
        if (submittedAt > deadlineWithGrace) return;
        const prev = earliestAttemptByUser.get(uid);
        if (!prev || submittedAt < prev.submittedAt) {
          earliestAttemptByUser.set(uid, { submittedAt, isCorrect, messageId });
        }
      };

      // Source A: Per-user registration docs (zero cross-user contention)
      const regCorrectByUser = new Set<string>();
      if (regsSnap && !regsSnap.empty) {
        for (const rDoc of regsSnap.docs) {
          const rData: any = rDoc.data();
          const uid = rData?.userId || String(rDoc.id).replace(`${seasonId}_`, '');
          const ansObj =
            rData?.answersByQuestion?.[canonicalQId] ||
            rData?.answersByQuestion?.[questionId] ||
            rData?.answersByQuestion?.[qData.id];
          if (ansObj && typeof ansObj.isCorrect === 'boolean') {
            const subAt = Number(ansObj.submittedAt || ansObj.recordedAt || 0);
            if (subAt > 0 && subAt <= deadlineWithGrace) {
              recordAttempt(uid, subAt, ansObj.isCorrect, ansObj.messageId);
              if (ansObj.isCorrect) regCorrectByUser.add(uid);
            }
          }
        }
      }

      // Source B: Individual answer messages (zero cross-user contention)
      const messagesToMarkCorrect: string[] = [];
      if (messagesSnap && !messagesSnap.empty) {
        for (const mDoc of messagesSnap.docs) {
          const m = mDoc.data() as SchoolDomeMessage & { submittedAt?: number };
          if (!m || !m.userId) continue;
          if (!doesMessageTargetQuestion(m, canonicalQId, qData.questionText)) continue;
          const subAt = Number(m.submittedAt || m.timestamp || 0);
          if (subAt > deadlineWithGrace) continue;

          let isCorr: boolean;
          if (m.evalStatus === 'correct' || m.isCorrect === true) {
            isCorr = true;
          } else if (m.evalStatus === 'wrong' || m.isCorrect === false) {
            isCorr = false;
          } else if (qData.correctAnswer && m.messageText) {
            isCorr = isAnswerCorrect(m.messageText, qData.correctAnswer, qData.acceptedAlternativeAnswers);
          } else {
            continue;
          }
          recordAttempt(m.userId, subAt, isCorr, m.id || mDoc.id);
        }
      }

      // Apply earliest valid pre-deadline attempt per user (strictly preserving 1-attempt rule)
      earliestAttemptByUser.forEach((attempt, uid) => {
        reconciledReplied.add(uid);
        if (attempt.isCorrect) {
          reconciledSurvivors.add(uid);
          reconciledWrong.delete(uid);
          if (attempt.messageId) messagesToMarkCorrect.push(attempt.messageId);
        } else if (!reconciledSurvivors.has(uid)) {
          reconciledWrong.add(uid);
        }
      });

      const survivorsList = Array.from(reconciledSurvivors);

      // Parallelize closing question and question message
      const targetMsgId = questionId.startsWith('msg_')
        ? questionId
        : questionId.startsWith('sdq_')
        ? 'msg_' + questionId
        : 'msg_sdq_' + questionId;
      const msgRef = doc(db, 'school_dome_messages', targetMsgId);

      const closeOps: Promise<any>[] = [
        updateDoc(
          qRef,
          {
            status: 'closed',
            survivorUserIds: survivorsList.length > 0 ? arrayUnion(...survivorsList) : qData.survivorUserIds || [],
            repliedUserIds:
              reconciledReplied.size > 0 ? arrayUnion(...Array.from(reconciledReplied)) : qData.repliedUserIds || [],
            updatedAt: serverTimestamp(),
          },
          { bypassCache: true }
        ),
        updateDoc(
          msgRef,
          {
            'competitionRef.status': 'closed',
            updatedAt: serverTimestamp(),
          },
          { bypassCache: true }
        ).catch(() => {}),
      ];

      // Ensure any reconciled correct messages show green ✓
      for (const mId of Array.from(new Set(messagesToMarkCorrect))) {
        closeOps.push(
          updateDoc(
            doc(db, 'school_dome_messages', mId),
            {
              isAnswer: true,
              isCorrect: true,
              evalStatus: 'correct',
              questionId: qData.id || questionId,
              questionNumber: qData.questionNumber,
              updatedAt: serverTimestamp(),
            },
            { bypassCache: true }
          ).catch(() => {})
        );
      }

      if (seasonSnap.exists()) {
        const sData = seasonSnap.data() as SchoolDomeSeason;
        const currentActive = sData.activeUserIds || [];

        // Non-survivors are strictly those who were active and have NO valid correct pre-deadline answer
        const newlyEliminated = currentActive.filter(
          (id) => !reconciledSurvivors.has(id) && !regCorrectByUser.has(id)
        );
        const updatedActive = Array.from(
          new Set(currentActive.filter((id) => reconciledSurvivors.has(id) || regCorrectByUser.has(id)))
        );
        const updatedEliminated = Array.from(
          new Set(
            [...(sData.eliminatedUserIds || []), ...newlyEliminated].filter(
              (id) => !reconciledSurvivors.has(id) && !regCorrectByUser.has(id)
            )
          )
        );
        const allQEliminated = Array.from(
          new Set(
            [...Array.from(reconciledWrong), ...newlyEliminated].filter(
              (id) => !reconciledSurvivors.has(id) && !regCorrectByUser.has(id)
            )
          )
        );

        // Update question eliminated user list and season active standing
        if (typeof window !== 'undefined') {
          try {
            const cachedSeasonStr = localStorage.getItem('grobax_school_dome_active_season');
            const cachedObj = cachedSeasonStr ? JSON.parse(cachedSeasonStr) : { ...sData, id: seasonId };
            cachedObj.activeUserIds = updatedActive;
            cachedObj.eliminatedUserIds = updatedEliminated;
            localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(cachedObj));
            window.dispatchEvent(
              new CustomEvent('school_dome_season_updated', {
                detail: cachedObj,
              })
            );
          } catch {}
        }

        closeOps.push(
          updateDoc(
            qRef,
            {
              eliminatedUserIds: allQEliminated,
              survivorUserIds: survivorsList,
            },
            { bypassCache: true }
          ),
          updateDoc(
            seasonRef,
            {
              activeUserIds: updatedActive,
              eliminatedUserIds: updatedEliminated,
              updatedAt: serverTimestamp(),
            },
            { bypassCache: true }
          )
        );

        // High-performance batch updates for eliminated participant registrations
        if (newlyEliminated.length > 0) {
          const batchChunks: string[][] = [];
          for (let i = 0; i < newlyEliminated.length; i += 400) {
            batchChunks.push(newlyEliminated.slice(i, i + 400));
          }

          const batchPromises = batchChunks.map(async (chunk) => {
            const batch = writeBatch(db);
            for (const elimUserId of chunk) {
              const regDoc = doc(db, 'school_dome_registrations', `${seasonId}_${elimUserId}`);
              batch.update(regDoc, {
                status: 'eliminated',
                eliminatedAtQuestionNumber: qData.questionNumber,
                eliminatedAt: Date.now(),
                eliminationReason: reconciledWrong.has(elimUserId)
                  ? 'incorrect_answer'
                  : 'unanswered_time_expired',
              });
            }
            return batch.commit().catch(() => {});
          });

          closeOps.push(...batchPromises);
        }
      }

      await Promise.all(closeOps);

      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('grobax_school_dome_active_question');
          window.dispatchEvent(new CustomEvent('school_dome_active_question_updated', { detail: null }));
        } catch {}
      }
    } catch (err) {
      console.error('Error closing School Dome question:', err);
      throw err;
    } finally {
      closingQuestionsInProgress.delete(lockKey);
    }
  })();

  closingQuestionsInProgress.set(lockKey, run);
  return run;
}

// Admin: Extend time for active question
export async function extendSchoolDomeQuestionTime(
  questionId: string,
  extraSeconds: number = 60
): Promise<void> {
  try {
    const qRef = doc(db, 'school_dome_questions', questionId);
    const qSnap = await getDoc(qRef);
    if (!qSnap.exists()) return;
    const qData = qSnap.data() as SchoolDomeQuestion;
    const newEndAt = Math.max(Date.now(), qData.endAt) + extraSeconds * 1000;

    await updateDoc(qRef, {
      endAt: newEndAt,
      timeLimitSeconds: (qData.timeLimitSeconds || 300) + extraSeconds,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Error extending question time:', err);
  }
}

// Admin: Start / Reset a new season
export async function startNewSchoolDomeSeason(
  config: {
    seasonNumber?: number;
    title: string;
    prizePool: number;
    prizeCurrency?: 'NGN' | 'GP';
    description?: string;
    rules?: string[];
  },
  adminUid?: string,
  adminName?: string
): Promise<SchoolDomeSeason> {
  try {
    const seasonId = 'season_dome_' + Date.now();
    const newSeason: SchoolDomeSeason = {
      id: seasonId,
      seasonNumber: config.seasonNumber || Date.now() % 1000,
      title: config.title || `School Dome — Season ${config.seasonNumber || 1}`,
      description: config.description || 'Inter-campus elimination tournament. Last scholars standing split the prize pool equally!',
      prizePool: Number(config.prizePool) || 50000,
      prizeCurrency: config.prizeCurrency || 'GP',
      status: 'active',
      registeredUserIds: [],
      activeUserIds: [],
      eliminatedUserIds: [],
      isRegistrationLocked: false,
      firstQuestionLaunched: false,
      currentQuestionNumber: 0,
      totalQuestionsLaunched: 0,
      createdAt: Date.now(),
      startedAt: Date.now(),
      winners: [],
      rules: config.rules && config.rules.length > 0 ? config.rules : DEFAULT_INITIAL_SEASON.rules,
    };

    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('grobax_school_dome_active_question');
        localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(newSeason));
        window.dispatchEvent(new CustomEvent('school_dome_season_updated', { detail: newSeason }));
        window.dispatchEvent(new CustomEvent('school_dome_active_question_updated', { detail: null }));
      } catch {}
    }

    await setDoc(doc(db, 'school_dome_seasons', seasonId), newSeason, { merge: false });

    // Sync to Supabase school_dome_seasons for authoritative server-side checks
    try {
      if (supabaseAdmin) {
        await supabaseAdmin.from('school_dome_seasons').upsert({
          id: seasonId,
          data: newSeason,
          updated_at: new Date().toISOString(),
        });
      }
    } catch {}

    // Notify spin bonus system that a new season has started to reset VIP & Premium spin counts
    try {
      await fetch('/api/spin/school-dome/reset-season', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seasonId, startedAt: newSeason.startedAt || Date.now() }),
      });
    } catch {}

    // Announce opening of registration
    const annMsg: SchoolDomeMessage = {
      id: `ann_${Date.now()}`,
      seasonId,
      userId: adminUid || 'grobax_arbiter',
      userName: adminName ? `${adminName} 🛡️` : 'School Dome Arbiter 🛡️',
      userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      institution: 'Grobaax Arena HQ',
      isPremium: true,
      isVip: true,
      messageText: `📢 REGISTRATION IS NOW OPEN FOR ${newSeason.title}!\n\nPrize Pool: ${formatSchoolDomePrizeDisplay(newSeason.prizePool, newSeason.prizeCurrency)}.\nRegister now to claim your battle slot before Question #1 launches!`,
      timestamp: Date.now(),
      type: 'announcement',
      reactions: { '🔥': 5, '⚡': 4 },
    };

    await setDoc(doc(db, 'school_dome_messages', annMsg.id), annMsg, { merge: false });

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('grobax_school_dome_cached_messages', JSON.stringify([annMsg]));
        window.dispatchEvent(new CustomEvent('school_dome_message_posted', { detail: annMsg }));
        window.dispatchEvent(new CustomEvent('school_dome_messages_reset', { detail: [annMsg] }));
      } catch {}
    }

    return newSeason;
  } catch (err) {
    console.error('Error starting new School Dome season:', err);
    throw err;
  }
}

// Admin: End Season & Distribute Prize Pool equally among last people standing
export async function endSchoolDomeSeasonAndDistributePrize(
  seasonId: string,
  adminUid?: string,
  adminName?: string
): Promise<{ winners: SchoolDomeWinner[]; prizePerWinner: number }> {
  try {
    const seasonRef = doc(db, 'school_dome_seasons', seasonId);
    const seasonSnap = await getDoc(seasonRef);
    if (!seasonSnap.exists()) {
      throw new Error('Season not found.');
    }

    const seasonData = seasonSnap.data() as SchoolDomeSeason;

    // 1. Resolve Last Standing Scholars (ONLY those currently standing/active!)
    let lastStandingIds: string[] = Array.isArray(seasonData.activeUserIds)
      ? [...seasonData.activeUserIds].filter(Boolean)
      : [];

    // Fallback 1: Query school_dome_registrations with status 'active' for this season
    if (lastStandingIds.length === 0) {
      try {
        const activeRegsSnap = await getDocs(
          query(
            collection(db, 'school_dome_registrations'),
            where('seasonId', '==', seasonId),
            where('status', '==', 'active')
          )
        );
        if (!activeRegsSnap.empty) {
          lastStandingIds = activeRegsSnap.docs.map((d) => d.data().userId).filter(Boolean);
        }
      } catch (err) {
        console.warn('[School Dome] Notice: Could not query active registrations:', err);
      }
    }

    // Deduplicate IDs
    lastStandingIds = Array.from(new Set(lastStandingIds));

    // CRITICAL USER RULE:
    // If standing is 0, GP must NOT be distributed to anybody! All of them were knocked out.
    // If we have 1 or more standing, that is when the GP split is effective.
    const totalPrize = Math.max(0, Number(seasonData.prizePool) || 0);
    const prizePerWinner = lastStandingIds.length > 0 ? Math.floor(totalPrize / lastStandingIds.length) : 0;

    // 3. Concurrently credit each winner's user document and record compliant transaction
    const winners: SchoolDomeWinner[] = await Promise.all(
      lastStandingIds.map(async (uId) => {
        let userName = `Scholar (${uId.slice(-4)})`;
        let avatar: string | undefined;
        let institution = 'Nigerian Higher Institution';
        let department: string | undefined;
        let currentGp = 0;
        let currentWalletBalance = 0;
        let currentTotalGpEarned = 0;
        let existingData: any = null;

        try {
          const uSnap = await getDoc(doc(db, 'users', uId));
          if (uSnap.exists()) {
            existingData = uSnap.data();
            userName = existingData.name || existingData.fullName || existingData.username || userName;
            avatar = existingData.avatar || existingData.profileImage;
            institution = existingData.institution || existingData.institutionName || institution;
            department = existingData.department || existingData.departmentName;

            currentGp = typeof existingData.gpBalance === 'number'
              ? existingData.gpBalance
              : Number(existingData.gpBalance || 0);
            if (isNaN(currentGp)) currentGp = 0;

            currentWalletBalance = typeof existingData.walletBalance === 'number'
              ? existingData.walletBalance
              : currentGp;
            if (isNaN(currentWalletBalance)) currentWalletBalance = currentGp;

            currentTotalGpEarned = typeof existingData.totalGpEarned === 'number'
              ? existingData.totalGpEarned
              : Number(existingData.totalGpEarned || 0);
            if (isNaN(currentTotalGpEarned)) currentTotalGpEarned = 0;
          }
        } catch (err) {
          console.warn(`[School Dome] Could not fetch user data for ${uId}:`, err);
        }

        const winnerRecord: SchoolDomeWinner = {
          userId: uId,
          userName,
          avatar,
          institution,
          department,
          prizeWon: prizePerWinner,
        };

        if (prizePerWinner > 0) {
          const newGpBalance = currentGp + prizePerWinner;
          const newWalletBalance = currentWalletBalance + prizePerWinner;
          const newTotalGpEarned = currentTotalGpEarned + prizePerWinner;

          const txDoc = doc(collection(db, 'walletTransactions'));
          const notifDoc = doc(collection(db, 'notifications'));
          const txRefId = `TX-DOME-${Date.now()}-${Math.floor(100000 + Math.random() * 900000)}`;
          const dateStr = new Date().toLocaleDateString('en-US', {
            month: 'short',
            day: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });

          // Perform writes
          try {
            // A. Directly write updated GP balance to users document
            await setDoc(
              doc(db, 'users', uId),
              {
                gpBalance: newGpBalance,
                gp: newGpBalance,
                walletBalance: newWalletBalance,
                totalGpEarned: newTotalGpEarned,
                updatedAt: serverTimestamp(),
              },
              { merge: true, isServerAuthoritative: true }
            );

            // B. Record fully compliant wallet transaction
            await setDoc(
              txDoc,
              {
                id: txDoc.id,
                transactionId: txRefId,
                userId: uId,
                userName,
                type: 'gp_earned',
                action: 'Credit',
                category: 'School Dome Prize',
                amount: prizePerWinner,
                unit: 'GP',
                currency: 'GP',
                title: `🏆 School Dome Season #${seasonData.seasonNumber || 1} Champion Prize (+${prizePerWinner.toLocaleString()} GP)`,
                description: `Equal share of ${totalPrize.toLocaleString()} GP prize pool for surviving Season #${seasonData.seasonNumber || 1}: ${seasonData.title}.`,
                isCredit: true,
                status: 'completed',
                date: dateStr,
                timestamp: Date.now(),
                createdAt: serverTimestamp(),
                source: 'School Dome Prize',
              },
              { isServerAuthoritative: true }
            );

            // C. Send congratulatory in-app notification strictly targeted to the winner
            await setDoc(
              notifDoc,
              {
                id: notifDoc.id,
                userId: uId,
                targetUserId: uId,
              title: '🏆 School Dome Champion Prize Credited!',
              message: `Congratulations! You survived as a champion in ${seasonData.title}! Your equal share of ${prizePerWinner.toLocaleString()} GP has been deposited directly into your wallet.`,
              type: 'dome',
              isRead: false,
              timestamp: Date.now(),
              createdAt: serverTimestamp(),
              actionUrl: 'school_dome_results',
            });

            // D. Mark registration record as winner
            const regDocRef = doc(db, 'school_dome_registrations', `${seasonId}_${uId}`);
            await setDoc(
              regDocRef,
              {
                isWinner: true,
                prizeWon: prizePerWinner,
                status: 'active',
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          } catch (creditErr) {
            console.error(`[School Dome] Error crediting prize to user ${uId}:`, creditErr);
          }
        }

        return winnerRecord;
      })
    );

    // Broadcast local storage/window event to ensure real-time UI balance sync
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('school_dome_season_concluded', {
            detail: {
              seasonId,
              seasonNumber: seasonData.seasonNumber,
              title: seasonData.title,
              totalPrize,
              winners,
              prizePerWinner,
            },
          })
        );
      }
    } catch {}

    // Auto-close any active question
    try {
      const activeQ = query(
        collection(db, 'school_dome_questions'),
        where('seasonId', '==', seasonId),
        where('status', '==', 'active')
      );
      const qSnap = await getDocs(activeQ);
      qSnap.forEach((d) => {
        updateDoc(d.ref, { status: 'closed', updatedAt: serverTimestamp() }).catch(() => {});
      });
    } catch {}

    // Finalize season document
    await updateDoc(seasonRef, {
      status: 'ended',
      endedAt: Date.now(),
      winners,
      updatedAt: serverTimestamp(),
    });

    // Automatically create and permanently save the result record for that completed season
    try {
      const resultDocRef = doc(db, 'school_dome_results', seasonId);
      await setDoc(resultDocRef, {
        id: seasonId,
        seasonNumber: seasonData.seasonNumber,
        title: seasonData.title,
        prizePool: totalPrize,
        prizeCurrency: 'GP',
        prizePerWinner,
        winners,
        completedAt: Date.now(),
        createdAt: serverTimestamp(),
      });
    } catch (resErr) {
      console.warn('Could not record dedicated season result document:', resErr);
    }

    // Post triumphant final announcement in feed
    const finalRef = doc(db, 'school_dome_messages', `season_finale_${Date.now()}`);
    const winnerNames = winners.map(w => `${w.userName} (${w.institution || 'Scholar'})`).join(', ');

    await setDoc(finalRef, {
      id: finalRef.id,
      seasonId,
      userId: adminUid || 'grobax_arbiter',
      userName: adminName ? `${adminName} 🛡️` : 'School Dome Arbiter 🛡️',
      userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      institution: 'Grobaax Arena HQ',
      isPremium: true,
      messageText: lastStandingIds.length > 0
        ? `🏆 ${seasonData.title.toUpperCase()} HAS CONCLUDED!\n\n👑 THE LAST SCHOLARS STANDING:\n${winnerNames}\n\n💰 PRIZE POOL SPLIT:\nThe ${totalPrize.toLocaleString()} GP prize pool has been divided equally! Each survivor receives ${prizePerWinner.toLocaleString()} GP credited directly to their GROBAAX wallet!\nCongratulations to our champions!`
        : `🏆 ${seasonData.title.toUpperCase()} HAS CONCLUDED!\n\n👑 THE LAST SCHOLARS STANDING:\nNo scholars survived this season (0 Standing).\n\n💰 PRIZE POOL:\nAll contenders were knocked out. The ${totalPrize.toLocaleString()} GP prize pool was not distributed.`,
      timestamp: Date.now(),
      type: 'announcement',
      reactions: { '👑': 10, '🏆': 8, '🎉': 12 },
    });

    // Broadcast announcement notification to all scholars and update results badge
    try {
      const broadNotif = doc(collection(db, 'notifications'));
      await setDoc(broadNotif, {
        id: broadNotif.id,
        title: `🏆 ${seasonData.title} Has Concluded!`,
        message: `Season #${seasonData.seasonNumber || 1} has ended! Check out the final survivors and winners in the Results tab.`,
        type: 'dome',
        isRead: false,
        timestamp: Date.now(),
        createdAt: serverTimestamp(),
        actionUrl: 'school_dome_results',
      });
      grobaxNotificationService.incrementSection('school_dome_results', 1);
      if (typeof window !== 'undefined') {
        void import('./pushNotifications')
          .then(({ triggerVerifiedPushEvent }) =>
            triggerVerifiedPushEvent({
              eventType: 'school_dome_results',
              title: 'Competition Results Available',
              message: `${seasonData.title} has concluded! Open Grobaax to view the official results.`,
              type: 'dome',
              actionUrl: 'school_dome_results',
              notificationId: broadNotif.id,
              dedupeKey: `notif_${broadNotif.id}`,
              targetRole: 'ALL',
            })
          )
          .catch(() => {});
      }
    } catch {}

    // Update localStorage fallback active season
    try {
      const stored = localStorage.getItem('grobax_school_dome_active_season');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.id === seasonId) {
          parsed.status = 'ended';
          parsed.endedAt = Date.now();
          parsed.winners = winners;
          localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(parsed));
        }
      }
    } catch {}

    return { winners, prizePerWinner };
  } catch (err) {
    console.error('Error ending School Dome season:', err);
    throw err;
  }
}

// Update Season Rules
export async function updateSchoolDomeSeasonRules(
  seasonId: string,
  rules: string[]
): Promise<void> {
  try {
    const seasonRef = doc(db, 'school_dome_seasons', seasonId);
    await updateDoc(seasonRef, {
      rules,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('Error updating season rules:', err);
    throw err;
  }
}

/**
 * Admin: Update/Edit an existing School Dome season
 * Allows editing Title, Season Number, Prize Pool, Currency, Status, Registration Lock, Description, and Rules
 */
export async function updateSchoolDomeSeason(
  seasonId: string,
  updates: {
    title?: string;
    seasonNumber?: number;
    prizePool?: number;
    prizeCurrency?: 'NGN' | 'GP';
    status?: SchoolDomeSeasonStatus;
    isRegistrationLocked?: boolean;
    description?: string;
    rules?: string[];
  }
): Promise<void> {
  try {
    const seasonRef = doc(db, 'school_dome_seasons', seasonId);
    const sanitizedUpdates: any = {
      updatedAt: serverTimestamp(),
    };

    if (updates.title !== undefined) {
      sanitizedUpdates.title = updates.title.trim();
    }
    if (updates.seasonNumber !== undefined) {
      sanitizedUpdates.seasonNumber = Math.max(1, Number(updates.seasonNumber) || 1);
    }
    if (updates.prizePool !== undefined) {
      sanitizedUpdates.prizePool = Math.max(0, Number(updates.prizePool) || 0);
    }
    if (updates.prizeCurrency !== undefined) {
      sanitizedUpdates.prizeCurrency = updates.prizeCurrency;
    }
    if (updates.status !== undefined) {
      sanitizedUpdates.status = updates.status;
      if (updates.status === 'ended') {
        sanitizedUpdates.endedAt = Date.now();
      } else if (updates.status === 'paused') {
        sanitizedUpdates.pausedAt = Date.now();
      } else if (updates.status === 'active') {
        sanitizedUpdates.resumedAt = Date.now();
      }
    }
    if (updates.isRegistrationLocked !== undefined) {
      sanitizedUpdates.isRegistrationLocked = Boolean(updates.isRegistrationLocked);
    }
    if (updates.description !== undefined) {
      sanitizedUpdates.description = updates.description.trim();
    }
    if (updates.rules !== undefined) {
      sanitizedUpdates.rules = updates.rules;
    }

    // If status is transitioning to 'ended', ensure prizes are distributed
    if (updates.status === 'ended') {
      try {
        const snap = await getDoc(seasonRef);
        if (snap.exists()) {
          const curData = snap.data() as SchoolDomeSeason;
          if (curData.status !== 'ended' || !curData.winners || curData.winners.length === 0) {
            // Apply other edits first
            await setDoc(seasonRef, sanitizedUpdates, { merge: true });
            // Then execute formal prize distribution
            await endSchoolDomeSeasonAndDistributePrize(seasonId);
            return;
          }
        }
      } catch (endErr) {
        console.warn('[School Dome] Notice: Could not auto-finalize prize distribution in updateSchoolDomeSeason:', endErr);
      }
    }

    let existingData: Partial<SchoolDomeSeason> | null = null;
    try {
      const existingSnap = await getDoc(seasonRef);
      if (existingSnap.exists()) {
        existingData = existingSnap.data() as SchoolDomeSeason;
      }
    } catch {}

    const writePayload = existingData
      ? sanitizedUpdates
      : { ...DEFAULT_INITIAL_SEASON, id: seasonId, ...sanitizedUpdates };

    await setDoc(seasonRef, writePayload, { merge: true });

    let mergedSeason: SchoolDomeSeason = {
      ...DEFAULT_INITIAL_SEASON,
      ...(existingData || {}),
      id: seasonId,
    };
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('grobax_school_dome_active_season');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && (!parsed.id || parsed.id === seasonId)) {
            mergedSeason = { ...mergedSeason, ...parsed, id: seasonId };
          }
        }
      } catch {}
    }
    const { updatedAt: _ignoredTs, ...plainSanitized } = sanitizedUpdates;
    mergedSeason = { ...mergedSeason, ...plainSanitized, id: seasonId };

    // Sync updated season record to Supabase school_dome_seasons
    try {
      if (supabaseAdmin) {
        await supabaseAdmin.from('school_dome_seasons').upsert({
          id: seasonId,
          data: mergedSeason,
          updated_at: new Date().toISOString(),
        });
      }
    } catch {}

    // Dynamically update existing welcome/registration announcement messages in database & local cache
    try {
      const seasonMsgsSnap = await getDocs(
        query(collection(db, 'school_dome_messages'), where('seasonId', '==', seasonId))
      );
      const msgUpdates: Promise<void>[] = [];
      seasonMsgsSnap.forEach((d) => {
        const msgData = d.data() as SchoolDomeMessage;
        if (
          (msgData.type === 'announcement' || msgData.type === 'system' || (msgData as any).isAnnouncement || d.id.startsWith('dome_msg_welcome') || d.id.startsWith('ann_')) &&
          msgData.messageText
        ) {
          const updatedText = syncAnnouncementTextWithSeason(msgData.messageText, mergedSeason);
          if (updatedText !== msgData.messageText) {
            msgUpdates.push(
              updateDoc(doc(db, 'school_dome_messages', d.id), {
                messageText: updatedText,
              }).catch(() => {})
            );
          }
        }
      });
      if (msgUpdates.length > 0) {
        await Promise.allSettled(msgUpdates);
      }
    } catch {}

    // Sync localStorage fallback active season & cached messages and notify all subscribers
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(mergedSeason));
        window.dispatchEvent(
          new CustomEvent('school_dome_season_updated', {
            detail: mergedSeason,
          })
        );

        const cachedMsgsStr = localStorage.getItem('grobax_school_dome_cached_messages');
        if (cachedMsgsStr) {
          const cachedMsgs = JSON.parse(cachedMsgsStr);
          if (Array.isArray(cachedMsgs)) {
            let changed = false;
            const nextMsgs = cachedMsgs.map((m: SchoolDomeMessage) => {
              if (
                m &&
                (!m.seasonId || m.seasonId === seasonId) &&
                (m.type === 'announcement' || m.type === 'system' || (m as any).isAnnouncement || m.id?.startsWith('dome_msg_welcome') || m.id?.startsWith('ann_')) &&
                m.messageText
              ) {
                const updatedText = syncAnnouncementTextWithSeason(m.messageText, mergedSeason);
                if (updatedText !== m.messageText) {
                  changed = true;
                  return { ...m, messageText: updatedText };
                }
              }
              return m;
            });
            if (changed) {
              localStorage.setItem('grobax_school_dome_cached_messages', JSON.stringify(nextMsgs));
              window.dispatchEvent(
                new CustomEvent('school_dome_messages_reset', { detail: nextMsgs })
              );
            }
          }
        }
      }
    } catch {}
  } catch (err) {
    console.error('Error updating School Dome season:', err);
    throw err;
  }
}

/**
 * Admin / Arbiter: Pause the active School Dome Season.
 * Puts competition, question timers, and contender answers/chat on hold.
 */
export async function pauseSchoolDomeSeason(
  seasonId: string,
  adminUid?: string,
  adminName?: string
): Promise<void> {
  try {
    const seasonRef = doc(db, 'school_dome_seasons', seasonId);
    let seasonNumber = 1;
    try {
      const snap = await getDoc(seasonRef);
      if (snap.exists()) {
        const data = snap.data() as SchoolDomeSeason;
        seasonNumber = data.seasonNumber || 1;
      }
    } catch {}

    const pausedAtTime = Date.now();
    const updates = {
      status: 'paused' as SchoolDomeSeasonStatus,
      pausedAt: pausedAtTime,
      updatedAt: serverTimestamp(),
    };

    await setDoc(seasonRef, updates, { merge: true });

    // Sync localStorage fallback active season and notify all subscribers
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('grobax_school_dome_active_season');
        const currentObj = stored ? JSON.parse(stored) : { id: seasonId, ...DEFAULT_INITIAL_SEASON };
        currentObj.status = 'paused';
        currentObj.pausedAt = pausedAtTime;
        localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(currentObj));
        window.dispatchEvent(
          new CustomEvent('school_dome_season_updated', {
            detail: currentObj,
          })
        );
      }
    } catch {}

    // Send official announcement into the arena chat
    await sendSchoolDomeMessage(
      {
        id: 'sdm_paused_' + Date.now(),
        seasonId,
        userId: 'grobax_arbiter',
        userName: 'School Dome Arbiter ⚖️',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        institution: 'Official Commission',
        messageText: `⏸️ **ARENA NOTICE**: Season #${seasonNumber} has been PAUSED by ${adminName || 'Official Arbiter'}. Elimination questions, timer countdowns, and contender responses are on hold until resumed.`,
        isStaff: true,
        membershipTier: 'ARBITER',
      } as any,
      null,
      null
    ).catch(() => {});
  } catch (err) {
    console.error('Error pausing School Dome season:', err);
    throw err;
  }
}

/**
 * Admin / Arbiter: Resume the paused School Dome Season.
 * Unlocks the competition and restores live gameplay.
 */
export async function resumeSchoolDomeSeason(
  seasonId: string,
  adminUid?: string,
  adminName?: string
): Promise<void> {
  try {
    const seasonRef = doc(db, 'school_dome_seasons', seasonId);
    let seasonNumber = 1;
    try {
      const snap = await getDoc(seasonRef);
      if (snap.exists()) {
        const data = snap.data() as SchoolDomeSeason;
        seasonNumber = data.seasonNumber || 1;
      }
    } catch {}

    const resumedAtTime = Date.now();
    const updates = {
      status: 'active' as SchoolDomeSeasonStatus,
      resumedAt: resumedAtTime,
      updatedAt: serverTimestamp(),
    };

    await setDoc(seasonRef, updates, { merge: true });

    // Sync localStorage fallback active season and notify all subscribers
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('grobax_school_dome_active_season');
        const currentObj = stored ? JSON.parse(stored) : { id: seasonId, ...DEFAULT_INITIAL_SEASON };
        currentObj.status = 'active';
        currentObj.resumedAt = resumedAtTime;
        localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(currentObj));
        window.dispatchEvent(
          new CustomEvent('school_dome_season_updated', {
            detail: currentObj,
          })
        );
      }
    } catch {}

    // Send official announcement into the arena chat
    await sendSchoolDomeMessage(
      {
        id: 'sdm_resumed_' + Date.now(),
        seasonId,
        userId: 'grobax_arbiter',
        userName: 'School Dome Arbiter ⚖️',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        institution: 'Official Commission',
        messageText: `▶️ **ARENA NOTICE**: Season #${seasonNumber} has been RESUMED by ${adminName || 'Official Arbiter'}. The School Dome battle is now LIVE!`,
        isStaff: true,
        membershipTier: 'ARBITER',
      } as any,
      null,
      null
    ).catch(() => {});
  } catch (err) {
    console.error('Error resuming School Dome season:', err);
    throw err;
  }
}

/**
 * Admin: Delete All Seasons & wipe Champions page completely,
 * resetting the School Dome Arena back to a fresh Season 1.
 */
export async function deleteAllSchoolDomeSeasons(
  adminUid?: string,
  adminName?: string
): Promise<SchoolDomeSeason> {
  try {
    // Fresh pristine Season 1 specification
    const freshSeason1: SchoolDomeSeason = {
      id: 'season_dome_1',
      seasonNumber: 1,
      title: 'Season #1 — School Dome',
      description: 'The Ultimate Inter-Campus Elimination Arena. Answer correctly to survive each question. The prize pool is divided equally among the last scholars standing!',
      prizePool: 50000,
      prizeCurrency: 'GP',
      status: 'active',
      registeredUserIds: [],
      activeUserIds: [],
      eliminatedUserIds: [],
      isRegistrationLocked: false,
      firstQuestionLaunched: false,
      currentQuestionNumber: 0,
      totalQuestionsLaunched: 0,
      createdAt: Date.now(),
      startedAt: Date.now(),
      winners: [],
      rules: [
        'Registration is completely free and open to all verified scholars before Question #1 begins.',
        'Users cannot participate or register any longer after the first question has been launched.',
        'Each scholar receives exactly ONE attempt per live question challenge.',
        'Submitting the correct answer within the time limit secures survival and advancement to the next question.',
        'Elimination Criteria: Users are eliminated by: 1) Not answering a particular question before the time expired, 2) Answering wrong.',
        'The entire GP prize pool is divided equally among the Last Scholars Standing when the season concludes.',
      ],
    };

    const freshWelcomeMsg: SchoolDomeMessage = {
      id: `dome_msg_welcome_${Date.now()}`,
      seasonId: freshSeason1.id,
      userId: adminUid || 'grobax_arbiter',
      userName: adminName ? `${adminName} 🛡️` : 'School Dome Arbiter 🛡️',
      userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      institution: 'Grobaax Arena HQ',
      department: 'Chief Arbiter',
      level: 'Master',
      isPremium: true,
      isVip: true,
      messageText: '🏛️ Welcome to School Dome Season #1!\n\nRegistration is now officially open! Compete for the 50,000 GP prize pool. Register now to claim your battle slot before Question #1 begins!',
      timestamp: Date.now(),
      type: 'announcement',
      reactions: { '🔥': 5, '⚔️': 3 },
    };

    // 1. Instant local storage purge & event dispatch for 0ms UI reaction
    if (typeof window !== 'undefined') {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k.toLowerCase().includes('school_dome') || k.startsWith('grobax_school_dome_') || k.startsWith('grobaax_table_fallback_school_dome_'))) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));

        localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(freshSeason1));
        localStorage.setItem('grobax_school_dome_cached_messages', JSON.stringify([freshWelcomeMsg]));

        window.dispatchEvent(new CustomEvent('school_dome_season_updated', { detail: freshSeason1 }));
        window.dispatchEvent(new CustomEvent('school_dome_season_reset', { detail: freshSeason1 }));
        window.dispatchEvent(new CustomEvent('school_dome_active_question_updated', { detail: null }));
        window.dispatchEvent(new CustomEvent('school_dome_messages_reset', { detail: [freshWelcomeMsg] }));
      } catch {}
    }

    // 2. Direct Supabase bulk wipe for speed and completeness
    try {
      if (supabaseAdmin) {
        await Promise.allSettled([
          supabaseAdmin.from('school_dome_messages').delete().neq('id', '___keep_none___'),
          supabaseAdmin.from('school_dome_questions').delete().neq('id', '___keep_none___'),
          supabaseAdmin.from('school_dome_registrations').delete().neq('id', '___keep_none___'),
          supabaseAdmin.from('school_dome_seasons').delete().neq('id', '___keep_none___'),
        ]);
      }
    } catch (e) {
      console.warn('Notice in bulk table clean:', e);
    }

    // 3. Fallback Firestore document wipes
    try {
      const collectionsToWipe = ['school_dome_messages', 'school_dome_questions', 'school_dome_registrations', 'school_dome_seasons'];
      for (const colName of collectionsToWipe) {
        try {
          const snap = await getDocs(query(collection(db, colName), limit(200)));
          const deletes: Promise<void>[] = [];
          snap.forEach(d => {
            deletes.push(deleteDoc(doc(db, colName, d.id)).catch(() => {}));
          });
          await Promise.all(deletes);
        } catch {}
      }
    } catch (e) {
      console.warn('Notice in document cleanup:', e);
    }

    // 4. Save clean Season 1 and initial welcome message (merge: false ensures complete reset)
    await Promise.all([
      setDoc(doc(db, 'school_dome_seasons', freshSeason1.id), freshSeason1, { merge: false }),
      setDoc(doc(db, 'school_dome_messages', freshWelcomeMsg.id), freshWelcomeMsg, { merge: false }),
    ]);

    // 4a. Sync pristine Season 1 to Supabase school_dome_seasons
    try {
      if (supabaseAdmin) {
        await supabaseAdmin.from('school_dome_seasons').upsert({
          id: freshSeason1.id,
          data: freshSeason1,
          updated_at: new Date().toISOString(),
        });
      }
    } catch {}

    // 4b. Reset all spin bonus records on backend for clean Season 1 restart
    try {
      await fetch('/api/spin/school-dome/reset-season', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seasonId: freshSeason1.id, startedAt: freshSeason1.startedAt || Date.now() }),
      });
    } catch {}

    // 5. Final local cache sync
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(freshSeason1));
        localStorage.setItem('grobax_school_dome_cached_messages', JSON.stringify([freshWelcomeMsg]));
        window.dispatchEvent(new CustomEvent('school_dome_season_updated', { detail: freshSeason1 }));
        window.dispatchEvent(new CustomEvent('school_dome_season_reset', { detail: freshSeason1 }));
        window.dispatchEvent(new CustomEvent('school_dome_active_question_updated', { detail: null }));
        window.dispatchEvent(new CustomEvent('school_dome_messages_reset', { detail: [freshWelcomeMsg] }));
      } catch {}
    }

    return freshSeason1;
  } catch (err) {
    console.error('Error deleting all School Dome seasons:', err);
    throw err;
  }
}


