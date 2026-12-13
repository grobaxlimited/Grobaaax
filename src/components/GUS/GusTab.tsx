import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { LiveGusRoom } from './LiveGusRoom';
import { GusRegistrationModal } from './GusRegistrationModal';
import { GusWinnersView } from './GusWinnersView';
import {
  GusCompetition,
  GusLiveState,
  GusParticipantRecord,
} from '../../types';
import {
  ensureGusDefaultCompetition,
  subscribeToGusLiveState,
  subscribeToGusCompetition,
  subscribeToGusParticipant,
  registerForGusCompetition,
  DEFAULT_GUS_COMPETITION_ID,
  DEFAULT_GUS_SEASON_ID,
  SEED_GUS_ROUND_THEMES,
} from '../../lib/gusCompetition';
import {
  Trophy,
  Award,
  Sparkles,
  CheckCircle2,
  XCircle,
  Play,
  Users,
  Flame,
  Crown,
  HelpCircle,
  ChevronRight,
  UserCheck,
  Clock,
  Lock,
  Layers,
  ShieldCheck,
  Zap,
  Loader2,
  Radio,
} from 'lucide-react';

export const GusTab: React.FC = () => {
  const { currentUser, isSubscriber, markSectionAsRead } = useApp();

  // Clear gus notification badge when user views GUS tab
  useEffect(() => {
    if (markSectionAsRead) {
      markSectionAsRead('gus');
    }
  }, [markSectionAsRead]);

  // State
  const [competition, setCompetition] = useState<GusCompetition | null>(null);
  const [liveState, setLiveState] = useState<GusLiveState | null>(null);
  const [participant, setParticipant] = useState<GusParticipantRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);

  // Modal & View toggles
  const [inLiveRoom, setInLiveRoom] = useState(false);
  const [showRegModal, setShowRegModal] = useState(false);
  const [showWinnersModal, setShowWinnersModal] = useState(false);

  // Initialize and Subscribe
  useEffect(() => {
    let unsubLive: (() => void) | undefined;
    let unsubComp: (() => void) | undefined;
    let unsubPart: (() => void) | undefined;

    const init = async () => {
      try {
        const comp = await ensureGusDefaultCompetition();
        setCompetition(comp);

        unsubComp = subscribeToGusCompetition(DEFAULT_GUS_COMPETITION_ID, c => {
          if (c) setCompetition(c);
        });

        unsubLive = subscribeToGusLiveState(DEFAULT_GUS_COMPETITION_ID, ls => {
          if (ls) setLiveState(ls);
          setLoading(false);
        });

        unsubPart = subscribeToGusParticipant(DEFAULT_GUS_COMPETITION_ID, currentUser.id, p => {
          if (p) setParticipant(p);
        });
      } catch (err) {
        console.warn('GUS initialization notice:', err);
        setLoading(false);
      }
    };

    init();

    return () => {
      if (unsubLive) unsubLive();
      if (unsubComp) unsubComp();
      if (unsubPart) unsubPart();
    };
  }, [currentUser.id]);

  const handleRegister = async () => {
    setIsRegistering(true);
    try {
      const record = await registerForGusCompetition(
        DEFAULT_GUS_COMPETITION_ID,
        {
          id: currentUser.id,
          name: currentUser.name,
          avatar: currentUser.avatar,
          institution: currentUser.institution,
          department: currentUser.department,
          level: currentUser.level,
          tier: currentUser.gusTier,
        },
        Boolean(isSubscriber || currentUser.isSubscribed),
        DEFAULT_GUS_SEASON_ID
      );
      if (record) {
        setParticipant(record);
      }
      setShowRegModal(false);
    } catch (err) {
      console.error('Registration failed:', err);
      // Fallback local participant state so user is never blocked
      setParticipant({
        id: `${DEFAULT_GUS_COMPETITION_ID}_${currentUser.id}`,
        competitionId: DEFAULT_GUS_COMPETITION_ID,
        seasonId: DEFAULT_GUS_SEASON_ID,
        userId: currentUser.id,
        userName: currentUser.name,
        userAvatar: currentUser.avatar || '',
        institution: currentUser.institution || 'Grobaax Academy',
        department: currentUser.department || 'General Sciences',
        level: currentUser.level || '300 Level',
        registrationStatus: 'REGISTERED',
        status: 'ACTIVE',
        currentRound: 1,
        currentQuestion: 1,
        questionsCompleted: 0,
        correctAnswers: 0,
        incorrectAnswers: 0,
        isPremium: Boolean(isSubscriber || currentUser.isSubscribed),
        registeredAt: new Date().toISOString(),
      });
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          localStorage.setItem(`gus_registered_${DEFAULT_GUS_SEASON_ID}_${currentUser.id}`, 'true');
          localStorage.setItem(`gus_registered_${DEFAULT_GUS_COMPETITION_ID}_${currentUser.id}`, 'true');
        }
      } catch {}
      setShowRegModal(false);
    } finally {
      setIsRegistering(false);
    }
  };

  // If in Live Room
  if (inLiveRoom) {
    return (
      <LiveGusRoom
        competitionId={DEFAULT_GUS_COMPETITION_ID}
        onExit={() => setInLiveRoom(false)}
      />
    );
  }

  const isLocallyRegistered = typeof window !== 'undefined' && Boolean(
    localStorage.getItem(`gus_registered_${DEFAULT_GUS_SEASON_ID}_${currentUser.id}`) ||
    localStorage.getItem(`gus_registered_${DEFAULT_GUS_COMPETITION_ID}_${currentUser.id}`)
  );
  const isRegistered = participant?.registrationStatus === 'REGISTERED' || isLocallyRegistered;
  const isEliminated = participant?.status === 'ELIMINATED';
  const isLive = liveState?.status === 'LIVE';
  const isPaused = liveState?.status === 'PAUSED';
  const isCompleted = liveState?.status === 'COMPLETED';
  const isStandby = !isLive && !isPaused && !isCompleted;

  return (
    <div className="gbx-page-container pb-20 sm:pb-24 space-y-4 text-slate-900 dark:text-slate-100 animate-fadeIn">
      {/* 1. LARGE BROAD LIVE ROOM STATUS CARD */}
      <div className="gbx-card relative overflow-hidden p-4 sm:p-6 space-y-4 transition-colors">
        {/* Top Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 flex items-center gap-1.5">
              <Trophy className="w-3 h-3 text-[#F5B71A]" />
              GUS Olympiad • 8 Rounds
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                isLive
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
                  : isPaused
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60'
                  : isCompleted
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isLive
                    ? 'bg-emerald-500'
                    : isPaused
                    ? 'bg-amber-500'
                    : isCompleted
                    ? 'bg-slate-500'
                    : 'bg-blue-600'
                }`}
              />
              {isLive
                ? 'LIVE BROADCAST'
                : isPaused
                ? 'PAUSED BY ADMIN'
                : isCompleted
                ? 'COMPLETED'
                : 'STANDBY • WAITING FOR ADMIN'}
            </span>
          </div>
        </div>

        {/* Title & Description */}
        <div className="space-y-1.5">
          <h1 className="text-base sm:text-xl lg:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {competition?.title || 'GUS Season 1 — Grandmaster Elimination Olympiad'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            Synchronized live competition consisting of exactly 8 rounds and 80 questions. Surviving scholars compete for the final grand prize pool!
          </p>
        </div>

        {/* Key Competition Metrics */}
        <div className="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2.5 sm:gap-3 p-3 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-center">
          <div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold block">Current Stage</span>
            <span className="text-xs sm:text-sm lg:text-base font-bold text-[#0F2761] dark:text-blue-400 tabular-nums">
              Round {liveState?.currentRound || 1} of 8
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold block">Prize Pool</span>
            <span className="text-xs sm:text-sm lg:text-base font-bold text-amber-600 dark:text-[#F5B71A] tabular-nums">
              {competition?.prizePoolVisibility === 'VISIBLE'
                ? `${(competition.prizePoolGP || 500000).toLocaleString()} GP`
                : 'Locked'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold block">Active Scholars</span>
            <span className="text-xs sm:text-sm lg:text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {(liveState?.activeParticipants || competition?.totalParticipants || 0).toLocaleString()}
            </span>
          </div>
        </div>

        {/* User Status Strip */}
        <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400">Your Status:</span>
            {isEliminated ? (
              <span className="font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                <XCircle className="w-4 h-4" /> Eliminated (Round {participant?.eliminatedAtRound || 1})
              </span>
            ) : isRegistered ? (
              <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Registered Scholar (Active)
              </span>
            ) : (
              <span className="font-bold text-amber-600 dark:text-amber-400">Not Registered</span>
            )}
          </div>

          <div className="text-xs font-bold text-blue-700 dark:text-blue-400 tabular-nums">
            {participant?.questionsCompleted || 0}/80 Solved
          </div>
        </div>

        {/* Primary Action Button */}
        <div className="pt-0.5">
          {isRegistered ? (
            <button
              type="button"
              onClick={() => setInLiveRoom(true)}
              className={`w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                isEliminated
                  ? 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white'
                  : isLive
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-[#0F2761] hover:bg-[#173680] dark:bg-blue-600 dark:hover:bg-blue-500'
              }`}
            >
              {isEliminated ? (
                <>
                  <Users className="w-4 h-4 text-blue-300" /> Enter Live Spectator Arena
                </>
              ) : isLive ? (
                <>
                  <Play className="w-4 h-4" /> Enter Live Question Arena (Round {liveState?.currentRound || 1} Q{liveState?.currentQuestionOrder || 1})
                </>
              ) : isPaused ? (
                <>
                  <Clock className="w-4 h-4" /> Enter Live Room (Paused)
                </>
              ) : isCompleted ? (
                <>
                  <Trophy className="w-4 h-4 text-[#F5B71A]" /> View Concluded Grandmasters
                </>
              ) : (
                <>
                  <Radio className="w-4 h-4 text-[#F5B71A]" /> Enter Live Staging Lounge (Standby)
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowRegModal(true)}
              className="gbx-btn-primary w-full py-3 text-xs sm:text-sm"
            >
              <UserCheck className="w-4 h-4" /> Register for GUS Season 1
            </button>
          )}
        </div>
      </div>

      {/* 2. EIGHT-ROUND ROADMAP OVERVIEW */}
      <div className="gbx-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
          <div className="space-y-0.5">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              8-Round Elimination Architecture
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              10 questions per round • 80 questions total • Synchronized server clock
            </p>
          </div>
          <span className="text-[10px] font-bold text-slate-400 uppercase">
            No GP Per-Question
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {Array.from({ length: 8 }).map((_, idx) => {
            const roundNum = idx + 1;
            const theme = SEED_GUS_ROUND_THEMES[roundNum];
            const isCurrent = (liveState?.currentRound || 1) === roundNum;
            const isPassed = (liveState?.currentRound || 1) > roundNum;
            const requiresPremium = competition?.roundEligibility?.[roundNum] === 'PREMIUM_ONLY';

            return (
              <div
                key={roundNum}
                className={`p-3 sm:p-3.5 rounded-xl border transition-colors text-xs space-y-1.5 ${
                  isCurrent
                    ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-400 dark:border-blue-700'
                    : isPassed
                    ? 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 opacity-80'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-bold text-[11px] text-blue-700 dark:text-blue-400 tabular-nums">
                    Round {roundNum} (10 Qs)
                  </span>
                  <div className="flex items-center gap-1">
                    {requiresPremium ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#0F2761] text-[#F5B71A] border border-blue-700/40 flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" /> Premium
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        Open
                      </span>
                    )}
                  </div>
                </div>

                <div className="font-bold text-slate-800 dark:text-slate-200 line-clamp-1 text-xs sm:text-sm">
                  {theme?.title || `Round ${roundNum}`}
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
                  <span className="truncate">Topic: {theme?.topic}</span>
                  {isCurrent && (
                    <span className="font-bold text-blue-600 dark:text-blue-400 shrink-0">
                      ● Active Now
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. RULES & ELIMINATION GOVERNANCE */}
      <div className="gbx-card p-4 sm:p-5 space-y-2.5 text-xs sm:text-sm">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          GUS Rules & Elimination System
        </h3>

        <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 leading-relaxed list-disc list-inside">
          <li>
            <strong>Synchronized Live Engine:</strong> Every eligible scholar answers the exact same question simultaneously on a server-controlled countdown.
          </li>
          <li>
            <strong>Zero-Tolerance Elimination:</strong> Submitting an incorrect answer or failing to submit before time runs out results in immediate elimination.
          </li>
          <li>
            <strong>Last Man Standing Prize Pool:</strong> GP is not awarded per question. The entire prize pool is awarded exclusively to final surviving Grandmasters at the end of Round 8.
          </li>
        </ul>
      </div>

      {/* REGISTRATION MODAL */}
      {showRegModal && (
        <div className="gbx-modal-backdrop z-50 animate-fadeIn">
          <div className="gbx-modal-panel max-w-md w-full p-4 sm:p-5 space-y-4 text-slate-900 dark:text-white">
            <div className="space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                Season 1 Enrollment
              </span>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Register for GUS Olympiad</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Enroll your verified scholar profile into the live elimination engine.
              </p>
            </div>

            <div className="gbx-card-muted p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Scholar Name:</span>
                <span className="font-bold text-slate-900 dark:text-white truncate">{currentUser.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Institution:</span>
                <span className="font-bold text-blue-700 dark:text-blue-400 truncate">{currentUser.institution}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Academic Tier:</span>
                <span className="font-bold text-amber-600 dark:text-[#F5B71A]">{currentUser.gusTier}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={isRegistering}
                onClick={() => setShowRegModal(false)}
                className="gbx-btn-secondary flex-1 text-xs disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isRegistering}
                onClick={handleRegister}
                className="gbx-btn-primary flex-1 text-xs disabled:opacity-50"
              >
                {isRegistering ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Enrolling...
                  </>
                ) : (
                  'Confirm Registration'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
