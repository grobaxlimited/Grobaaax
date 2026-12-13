import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Swords,
  Trophy,
  Users,
  CheckCircle2,
  UserX,
  Eye,
  Shield,
  Coins,
  Sparkles,
  Award,
  Crown,
  Info,
} from 'lucide-react';
import { SchoolDomeSeason, UserProfile, SchoolDomeParticipant } from '../../types';
import { db, collection, query, where, limit, onSnapshot, auth } from '../../lib/firebase';

interface SchoolDomeContendersModalProps {
  isOpen: boolean;
  onClose: () => void;
  season: SchoolDomeSeason | null;
  currentUser: UserProfile;
  isUserRegistered: boolean;
  isUserStanding: boolean;
  isUserEliminated: boolean;
  isRegistrationOpen: boolean;
  isRegistering: boolean;
  onRegister: () => void;
}

export const SchoolDomeContendersModal: React.FC<SchoolDomeContendersModalProps> = ({
  isOpen,
  onClose,
  season,
  currentUser,
  isUserRegistered,
  isUserStanding,
  isUserEliminated,
  isRegistrationOpen,
  isRegistering,
  onRegister,
}) => {
  const [activeRosterTab, setActiveRosterTab] = useState<'all' | 'standing' | 'knockout'>('standing');
  const [participantsMap, setParticipantsMap] = useState<Record<string, SchoolDomeParticipant>>({});

  // Real-time listener for registered scholar details for this season (bounded)
  useEffect(() => {
    if (!isOpen || !season?.id) return;
    try {
      const q = query(
        collection(db, 'school_dome_registrations'),
        where('seasonId', '==', season.id),
        limit(60)
      );
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const map: Record<string, SchoolDomeParticipant> = {};
          snapshot.forEach((d) => {
            const data = d.data() as SchoolDomeParticipant;
            if (data.userId) {
              map[data.userId] = data;
            }
          });
          setParticipantsMap(map);
        },
        (err) => {
          console.warn('Contender registrations listener notice:', err);
        }
      );
      return () => unsubscribe();
    } catch (e) {
      console.warn('Notice listening to contenders:', e);
    }
  }, [isOpen, season?.id]);

  // Close on Escape key and prevent background scrolling
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !season) return null;

  const registeredCount = season.registeredUserIds?.length || 0;
  const standingCount = season.activeUserIds?.length ?? 0;
  const knockoutCount = season.eliminatedUserIds?.length || 0;

  const prizePool = season.prizePool || 50000;
  const currency = season.prizeCurrency || 'GP';
  const prizePoolDisplay = `${prizePool.toLocaleString()} ${currency}`;

  // Estimate payout per standing scholar (0 if no scholars are standing)
  const prizePerStanding = standingCount > 0 ? Math.floor(prizePool / standingCount) : 0;
  const survivalRate = registeredCount > 0 ? Math.round((standingCount / registeredCount) * 100) : 0;

  // Filter list based on roster tab
  let currentRosterIds: string[] = [];
  if (activeRosterTab === 'standing') {
    currentRosterIds = season.activeUserIds || [];
  } else if (activeRosterTab === 'knockout') {
    currentRosterIds = season.eliminatedUserIds || [];
  } else {
    currentRosterIds = season.registeredUserIds || [];
  }

  const modalContent = (
    <div
      id="school-dome-contenders-modal-backdrop"
      className="gbx-modal-backdrop z-[100] animate-in fade-in duration-200 select-none sm:select-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="contenders-modal-title"
    >
      <div
        id="school-dome-contenders-modal-card"
        className="gbx-modal-panel max-w-lg text-slate-900 dark:text-white animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-3.5 sm:p-5 bg-[#0F2761] text-white border-b border-white/10 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 text-[#F5B71A] flex items-center justify-center shrink-0">
              <Swords className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="contenders-modal-title"
                  className="text-sm sm:text-base font-bold tracking-tight text-white truncate"
                >
                  Season #{season.seasonNumber || 1} Contenders
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F5B71A] text-[#0F172A] shrink-0 tabular-nums">
                  {prizePoolDisplay}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-blue-200 truncate mt-0.5">
                {season.status === 'ended'
                  ? 'Season Concluded • Final Standings'
                  : season.firstQuestionLaunched
                  ? `Active Elimination • Question #${season.currentQuestionNumber || season.totalQuestionsLaunched || 1}`
                  : 'Registration Open • Prepare for Q#1'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            id="btn-close-contenders-modal"
            className="p-1.5 text-blue-100 hover:text-white rounded-lg hover:bg-white/10 transition cursor-pointer shrink-0 flex items-center justify-center"
            title="Close Contenders Pop-up"
            aria-label="Close"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-3 sm:p-5 overflow-y-auto space-y-3 text-xs flex-1">
          {/* 3 Core Metric Cards */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Member Breakdown
              </span>
              <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                Live Sync
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div
                id="stat-card-registered"
                className="gbx-card-muted p-2.5 sm:p-3 flex flex-col items-center justify-center"
              >
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0F2761] dark:text-blue-400 flex items-center justify-center mb-1">
                  <Users className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap">
                  Registered
                </span>
                <span className="text-base sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums my-0.5">
                  {registeredCount}
                </span>
                <span className="text-[10px] text-slate-400 whitespace-nowrap">
                  Enrolled
                </span>
              </div>

              <div
                id="stat-card-standing"
                className="p-2.5 sm:p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 flex flex-col items-center justify-center"
              >
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase whitespace-nowrap">
                  Standing
                </span>
                <span className="text-base sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums my-0.5">
                  {standingCount}
                </span>
                <span className="text-[10px] font-semibold text-emerald-600/80 dark:text-emerald-400/80 whitespace-nowrap tabular-nums">
                  {survivalRate}% Safe
                </span>
              </div>

              <div
                id="stat-card-knockout"
                className="p-2.5 sm:p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 flex flex-col items-center justify-center"
              >
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-1">
                  <UserX className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase whitespace-nowrap">
                  Knockout
                </span>
                <span className="text-base sm:text-xl font-bold text-rose-600 dark:text-rose-400 tabular-nums my-0.5">
                  {knockoutCount}
                </span>
                <span className="text-[10px] text-rose-500/80 dark:text-rose-400/80 whitespace-nowrap">
                  Eliminated
                </span>
              </div>
            </div>
          </div>

          {/* Survival Rate & Projected Prize Share */}
          <div className="gbx-card-muted p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                <Trophy className="w-4 h-4 text-[#F5B71A] shrink-0" />
                <span>Est. Prize / Survivor</span>
              </div>
              <span className="font-bold text-amber-600 dark:text-amber-400 text-xs sm:text-sm whitespace-nowrap tabular-nums">
                {standingCount > 0 ? `~${prizePerStanding.toLocaleString()} ${currency}` : `0 ${currency}`}
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                <span>Retention</span>
                <span>{standingCount} of {registeredCount} ({survivalRate}%)</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden flex">
                <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${survivalRate}%` }} />
                <div className="bg-rose-500 transition-all duration-500" style={{ width: `${100 - survivalRate}%` }} />
              </div>
            </div>
          </div>

          {/* Scholar's Own Status */}
          <div id="scholar-arena-status-card" className="gbx-card-muted p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Your Standing
              </span>
              {isUserEliminated ? (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center gap-1 whitespace-nowrap">
                  <UserX className="w-3 h-3" /> Knocked Out
                </span>
              ) : isUserStanding ? (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1 whitespace-nowrap">
                  <CheckCircle2 className="w-3 h-3" /> {season.firstQuestionLaunched ? 'Still Standing' : 'Registered'}
                </span>
              ) : isUserRegistered ? (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/10 text-[#1D4ED8] dark:text-blue-400 border border-blue-500/20 flex items-center gap-1 whitespace-nowrap">
                  <CheckCircle2 className="w-3 h-3" /> Registered
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/20 flex items-center gap-1 whitespace-nowrap">
                  <Eye className="w-3 h-3" /> Spectator
                </span>
              )}
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#0B1324] border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                {isUserEliminated ? (
                  <UserX className="w-4 h-4 text-rose-500" />
                ) : isUserStanding || isUserRegistered ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Eye className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <div className="flex-1 space-y-0.5 min-w-0">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                  {isUserEliminated
                    ? 'Eliminated (Spectator Mode)'
                    : isUserStanding
                    ? (season.firstQuestionLaunched ? 'Active Contender' : 'Registered & Ready')
                    : isUserRegistered
                    ? 'Registered & Ready'
                    : 'Not Registered (Spectator Mode)'}
                </h4>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  {isUserEliminated
                    ? 'You were eliminated by a wrong answer or timeout. Watch live battles in spectator mode.'
                    : isUserStanding
                    ? (season.firstQuestionLaunched
                        ? 'Answer live challenges accurately before time runs out to keep standing.'
                        : `You are registered for Season #${season.seasonNumber || 1}! Battles start on Question #1.`)
                    : isUserRegistered
                    ? `You are registered for Season #${season.seasonNumber || 1}.`
                    : isRegistrationOpen
                    ? `Free entry is open for Season #${season.seasonNumber || 1}. Register to join.`
                    : 'Registration closed on Question #1 launch. Spectator mode active.'}
                </p>
              </div>
            </div>

            {!isUserRegistered && isRegistrationOpen && (
              <button
                type="button"
                id="btn-modal-register-season"
                onClick={() => onRegister()}
                disabled={isRegistering}
                className="w-full py-2 px-4 bg-[#0F2761] hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Users className="w-4 h-4" />
                <span>
                  {isRegistering
                    ? 'Registering...'
                    : `Register for Season #${season.seasonNumber || 1} Free`}
                </span>
              </button>
            )}
          </div>

          {/* Interactive Member Roster Filter Tabs */}
          <div className="space-y-2 pt-0.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Contender Roster
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {currentRosterIds.length} scholar{currentRosterIds.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="gbx-tab-rail w-full grid grid-cols-3 text-[11px] sm:text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveRosterTab('standing')}
                className={`py-1.5 px-1.5 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                  activeRosterTab === 'standing'
                    ? 'bg-white dark:bg-[#0B1324] text-emerald-700 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>Standing</span>
                <span className="tabular-nums opacity-80">({standingCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveRosterTab('knockout')}
                className={`py-1.5 px-1.5 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                  activeRosterTab === 'knockout'
                    ? 'bg-white dark:bg-[#0B1324] text-rose-700 dark:text-rose-400 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>Knockout</span>
                <span className="tabular-nums opacity-80">({knockoutCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveRosterTab('all')}
                className={`py-1.5 px-1.5 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                  activeRosterTab === 'all'
                    ? 'bg-white dark:bg-[#0B1324] text-[#0F2761] dark:text-blue-400 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>Enrolled</span>
                <span className="tabular-nums opacity-80">({registeredCount})</span>
              </button>
            </div>

            {/* Roster Member List */}
            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-0.5">
              {currentRosterIds.length > 0 ? (
                currentRosterIds.map((uid, index) => {
                  const myUid = auth.currentUser?.uid || currentUser?.id || (currentUser as any)?.uid || '';
                  const isCurrent = Boolean(myUid && (uid === myUid || uid === auth.currentUser?.uid || (currentUser as any)?.email === uid));
                  const isStanding = season.activeUserIds?.includes(uid);
                  const isEliminated = season.eliminatedUserIds?.includes(uid);
                  const participant = participantsMap[uid];

                  const scholarName = isCurrent
                    ? (currentUser.fullName || currentUser.name || participant?.userName || 'Scholar')
                    : (participant?.userName || `Contender #${index + 1}`);

                  const avatarUrl = isCurrent
                    ? (currentUser.avatar || participant?.userAvatar)
                    : participant?.userAvatar;

                  const institutionName = isCurrent
                    ? (currentUser.institutionName || currentUser.institution || participant?.institution)
                    : participant?.institution;

                  return (
                    <div
                      key={uid || index}
                      className={`p-2 rounded-xl border flex items-center justify-between gap-2 transition ${
                        isCurrent
                          ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/50'
                          : 'bg-white dark:bg-[#0B1324] border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={scholarName}
                            loading="lazy"
                            decoding="async"
                            className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[11px] font-bold text-slate-700 dark:text-slate-200 shrink-0">
                            {scholarName ? scholarName[0]?.toUpperCase() : `#${index + 1}`}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {scholarName}
                            </span>
                            {isCurrent && (
                              <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-[#0F2761] dark:bg-blue-600 text-white">
                                YOU
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 truncate block">
                            {institutionName ? `${institutionName}` : `ID: ${uid.substring(0, 8)}`}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isStanding ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                            <CheckCircle2 className="w-3 h-3" /> Standing
                          </span>
                        ) : isEliminated ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                            <UserX className="w-3 h-3" /> Knockout
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
                            Registered
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-5 text-center text-xs text-slate-400 space-y-1">
                  <Info className="w-4 h-4 mx-auto text-slate-400" />
                  <p className="font-medium text-slate-600 dark:text-slate-300">
                    No scholars in this category yet.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 bg-slate-50 dark:bg-[#080F1E] border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden sm:block">
            Eliminated on wrong answer or timeout.
          </div>
          <button
            type="button"
            onClick={onClose}
            id="btn-footer-close-contenders-modal"
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-white font-bold text-xs transition cursor-pointer text-center"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
