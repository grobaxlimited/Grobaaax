import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  CompetitionHint,
  CompetitionHintType,
  PRIMARY_SUPER_ADMIN_UID,
} from '../../types';
import {
  fetchCompetitionHints,
  getCachedCompetitionHints,
} from '../../lib/hintsService';
import { useSWR } from '../../lib/swrCache';
import { isSubscriptionExpired } from '../../lib/firebase';
import {
  Lightbulb,
  Trophy,
  Swords,
  Lock,
  Unlock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Search,
  ArrowRight,
  Compass,
  Zap,
  ChevronRight,
  Crown,
  Shield,
  Key,
  X,
  User,
  Check,
  HelpCircle,
  Eye,
} from 'lucide-react';

export function HintsView() {
  const {
    currentUser,
    firebaseUser,
    activeTab,
    setActiveTab,
    openWalletModal,
    openAuthModal,
    isUserSubscribed,
    sectionNotifications,
  } = useApp();

  const [hints, setHints] = useState<CompetitionHint[]>(() => getCachedCompetitionHints());
  const [selectedCompetition, setSelectedCompetition] = useState<'all' | CompetitionHintType>('all');
  const [accessFilter, setAccessFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(8);
  const [selectedHintToUnlock, setSelectedHintToUnlock] = useState<CompetitionHint | null>(null);

  // Administrative check
  const isSuperOrAdmin =
    firebaseUser?.uid === PRIMARY_SUPER_ADMIN_UID ||
    firebaseUser?.email === 'grobaxycompany@gmail.com' ||
    currentUser?.email === 'grobaxycompany@gmail.com' ||
    firebaseUser?.email === 'basmock@gmail.com' ||
    currentUser?.email === 'basmock@gmail.com' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'super_admin' ||
    Boolean((currentUser as any)?.managerRole);

  // Admin tier simulator to preview and test how each tier sees the page
  const [adminSimulatedTier, setAdminSimulatedTier] = useState<'actual' | 'free' | 'premium' | 'vip' | 'admin'>('actual');

  // Check user subscription status
  const isExpired = !isSuperOrAdmin && (
    isSubscriptionExpired(currentUser) ||
    Boolean(currentUser?.subscriptionExpiry && new Date(currentUser.subscriptionExpiry).getTime() <= Date.now())
  );

  const rawTier = (
    currentUser?.subscriptionTier ||
    currentUser?.membershipTier ||
    (currentUser as any)?.subscriptionPlan ||
    (currentUser as any)?.tier ||
    (currentUser as any)?.activePlanId ||
    ''
  ).toLowerCase();

  const isExplicitFree = !isSuperOrAdmin && (
    rawTier.includes('free') ||
    (!currentUser?.isPremium && !currentUser?.isSubscribed && !isUserSubscribed && !rawTier)
  );

  const isVipTier =
    isSuperOrAdmin ||
    (!isExpired &&
    !isExplicitFree &&
    (Boolean(currentUser?.isVip) ||
      rawTier.includes('vip') ||
      rawTier.includes('titan') ||
      rawTier.includes('legend') ||
      rawTier.includes('annual')));

  const isPremiumTier =
    !isExpired &&
    !isExplicitFree &&
    (isVipTier ||
      Boolean(currentUser?.isPremium) ||
      Boolean((currentUser as any)?.isSubscribed) ||
      Boolean(isUserSubscribed) ||
      rawTier.includes('premium') ||
      rawTier.includes('pro') ||
      rawTier.includes('starter') ||
      rawTier.includes('basic') ||
      rawTier.includes('champions') ||
      rawTier.includes('master'));

  // Determine actual user tier: 'vip' | 'premium' | 'free'
  const actualUserTier: 'vip' | 'premium' | 'free' = useMemo(() => {
    if (!currentUser && !firebaseUser) return 'free';
    if (isExpired) return 'free';
    if (isVipTier) return 'vip';
    if (isPremiumTier) return 'premium';
    return 'free';
  }, [currentUser, firebaseUser, isExpired, isVipTier, isPremiumTier]);

  // Identified tier (respecting admin simulator)
  const identifiedTier: 'admin' | 'vip' | 'premium' | 'free' = useMemo(() => {
    if (isSuperOrAdmin) {
      if (adminSimulatedTier !== 'actual') {
        return adminSimulatedTier;
      }
      return actualUserTier === 'free' ? 'vip' : actualUserTier;
    }
    return actualUserTier;
  }, [isSuperOrAdmin, adminSimulatedTier, actualUserTier]);

  // Backward compatibility helper to extract questions
  const getHintQuestions = (hint: CompetitionHint): string[] => {
    if (hint.possibleQuestions && Array.isArray(hint.possibleQuestions) && hint.possibleQuestions.length > 0) {
      return hint.possibleQuestions.filter((q) => typeof q === 'string' && q.trim().length > 0);
    }
    const legacyList: string[] = [];
    if (hint.preparationMessage && hint.preparationMessage.trim()) {
      legacyList.push(hint.preparationMessage.trim());
    }
    if (hint.areasToPrepare && Array.isArray(hint.areasToPrepare)) {
      hint.areasToPrepare.forEach((a) => {
        if (a && a.trim()) legacyList.push(a.trim());
      });
    }
    if (hint.topic && hint.topic.trim()) {
      legacyList.push(hint.topic.trim());
    }
    return legacyList;
  };

  // Fetch & cache competition hints via SWR (zero always-on Realtime subscription)
  const {
    data: swrHints,
    isLoading: swrLoading,
    mutate: mutateHints,
  } = useSWR('competition_hints', () => fetchCompetitionHints(), {
    fallbackData: getCachedCompetitionHints(),
  });

  useEffect(() => {
    if (Array.isArray(swrHints)) {
      setHints(swrHints);
    }
    setLoading(swrLoading && hints.length === 0);
  }, [swrHints, swrLoading]);

  useEffect(() => {
    const onHintsUpdated = () => {
      setHints(getCachedCompetitionHints());
      void mutateHints();
    };
    window.addEventListener('grobax_hints_updated', onHintsUpdated);
    return () => window.removeEventListener('grobax_hints_updated', onHintsUpdated);
  }, [mutateHints]);

  useEffect(() => {
    setVisibleCount(8);
  }, [selectedCompetition, accessFilter, searchQuery]);

  // Filter only published hints for students
  const publishedHints = useMemo(() => {
    return hints.filter((hint) => hint.status === 'published');
  }, [hints]);

  // Counts for competition tabs
  const schoolDomeCount = useMemo(
    () => publishedHints.filter((h) => h.competitionType === 'school_dome').length,
    [publishedHints]
  );

  // Check if a hint is recently published (within the last 48 hours)
  const isRecentHint = (hint: CompetitionHint): boolean => {
    const timeStr = hint.updatedAt || hint.createdAt;
    if (!timeStr) return false;
    const ts = new Date(timeStr).getTime();
    if (isNaN(ts)) return false;
    return Date.now() - ts < 48 * 60 * 60 * 1000;
  };

  const recentHintsCount = useMemo(
    () => publishedHints.filter((h) => isRecentHint(h)).length,
    [publishedHints]
  );
  const schoolDomeNewCount = useMemo(
    () => publishedHints.filter((h) => h.competitionType === 'school_dome' && isRecentHint(h)).length,
    [publishedHints]
  );

  const activeHintsSignal = Math.max(sectionNotifications?.hints || 0, recentHintsCount);

  // Check access permissions for an individual hint based on user tier
  const canAccessHint = (_hint: CompetitionHint): boolean => {
    if (identifiedTier === 'admin') return true;
    if (identifiedTier === 'vip') return true;
    if (identifiedTier === 'premium') return true;
    // Free users cannot view hint contents - upgrade to Premium or VIP is required
    return false;
  };

  // Filtered hints by competition, search query, and access status
  const filteredHints = useMemo(() => {
    return publishedHints.filter((h) => {
      if (selectedCompetition !== 'all' && h.competitionType !== selectedCompetition) {
        return false;
      }
      const hasAccess = canAccessHint(h);
      if (accessFilter === 'unlocked' && !hasAccess) return false;
      if (accessFilter === 'locked' && hasAccess) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchRound = (h.roundLabel || '').toLowerCase().includes(q);
        const matchTitle = (h.title || '').toLowerCase().includes(q);
        const matchComp = 'school dome'.includes(q);
        const questions = getHintQuestions(h);
        const matchQuestions = questions.some((ques) => Boolean(ques && ques.toLowerCase().includes(q)));
        return matchRound || matchTitle || matchComp || matchQuestions;
      }
      return true;
    });
  }, [publishedHints, selectedCompetition, accessFilter, searchQuery, identifiedTier]);

  // Unlocked vs locked counts
  const unlockedCount = useMemo(
    () => publishedHints.filter((h) => canAccessHint(h)).length,
    [publishedHints, identifiedTier]
  );
  const lockedCount = publishedHints.length - unlockedCount;

  // Direct user to subscribe
  const handleOpenUpgrade = () => {
    if (!currentUser && !firebaseUser) {
      if (openAuthModal) openAuthModal('LOGIN');
      return;
    }
    setSelectedHintToUnlock(null);
    if (openWalletModal) {
      openWalletModal('upgrade');
    }
  };

  const handleUnlockHintClick = (hint: CompetitionHint) => {
    if (!currentUser && !firebaseUser) {
      if (openAuthModal) openAuthModal('LOGIN');
      return;
    }
    setSelectedHintToUnlock(hint);
  };

  return (
    <div className="gbx-page-container py-3 sm:py-5 space-y-3.5 sm:space-y-5 pb-10 sm:pb-14">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0F2761] dark:bg-[#0B1324] text-white p-4 sm:p-7 border border-blue-900/40 dark:border-slate-800 shadow-sm">
        <div className="max-w-3xl space-y-2.5 sm:space-y-3.5">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-blue-200 flex-wrap">
            <Lightbulb className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F5B71A] shrink-0" />
            <span>Official Competition Hints</span>
            {activeHintsSignal > 0 && (
              <span className="text-[#F5B71A] font-bold">
                · {activeHintsSignal} New
              </span>
            )}
          </div>

          <h1 className="text-lg sm:text-2xl lg:text-3xl font-bold tracking-tight text-white leading-snug">
            Prepare Ahead for Upcoming Competitions
          </h1>

          <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed max-w-2xl">
            Review strategic preparation insights for <span className="font-bold text-[#F5B71A]">School Dome Arena</span>—key subjects, likely topics, and focus areas before questions drop.
          </p>

          {/* User Tier Quick Action */}
          <div className="pt-0.5 flex flex-wrap items-center gap-2">
            {identifiedTier === 'free' && (
              <button
                onClick={handleOpenUpgrade}
                className="gbx-btn-gold"
              >
                <Key className="w-3.5 h-3.5 fill-current" />
                <span>Unlock All Hints (Subscribe)</span>
              </button>
            )}

            {identifiedTier === 'premium' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-blue-100 text-xs font-semibold">
                  <Shield className="w-3.5 h-3.5 text-blue-300" />
                  <span>Premium Active</span>
                </span>
                <button
                  onClick={handleOpenUpgrade}
                  className="gbx-btn-gold min-h-8 py-1.5 px-3"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>Upgrade to VIP</span>
                </button>
              </div>
            )}

            {identifiedTier === 'vip' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/35 text-amber-200 text-xs font-semibold">
                <Crown className="w-3.5 h-3.5 text-[#F5B71A]" />
                <span>VIP Scholar Active · All Hints Unlocked</span>
              </span>
            )}

            {identifiedTier === 'admin' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Administrator Access (Full Preview)</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Account Tier Status Card */}
      <div className="gbx-card p-3.5 sm:p-5 space-y-3">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                identifiedTier === 'vip'
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/50'
                  : identifiedTier === 'premium'
                  ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1D4ED8] dark:text-blue-400 border-blue-200 dark:border-blue-800/50'
                  : identifiedTier === 'admin'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50'
                  : 'bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              {identifiedTier === 'vip' ? (
                <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-[#F5B71A]" />
              ) : identifiedTier === 'premium' ? (
                <Shield className="w-4 h-4 sm:w-5 sm:h-5" />
              ) : identifiedTier === 'admin' ? (
                <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
              ) : (
                <Lock className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </div>

            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  Account Tier:
                </span>
                <span
                  className={`font-bold ${
                    identifiedTier === 'vip'
                      ? 'text-amber-700 dark:text-[#F5B71A]'
                      : identifiedTier === 'premium'
                      ? 'text-[#1D4ED8] dark:text-blue-400'
                      : identifiedTier === 'admin'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {identifiedTier === 'vip'
                    ? 'VIP Scholar'
                    : identifiedTier === 'premium'
                    ? 'Premium Scholar'
                    : identifiedTier === 'admin'
                    ? 'Administrator'
                    : 'Free Scholar'}
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                  {unlockedCount} of {publishedHints.length} unlocked
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                {identifiedTier === 'vip' &&
                  'All competition rounds, hints, and preparation strategies are unlocked.'}
                {identifiedTier === 'premium' &&
                  'Standard and Premium hints are unlocked. Upgrade to VIP for VIP-exclusive rounds.'}
                {identifiedTier === 'admin' &&
                  'Administrative preview active. All hint rounds and hints are visible.'}
                {identifiedTier === 'free' &&
                  'Hint content is hidden on the Free plan. Subscribe to Premium or VIP to unlock all hints.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full md:w-auto">
            {identifiedTier === 'free' && (
              <button
                onClick={handleOpenUpgrade}
                className="gbx-btn-primary w-full md:w-auto"
              >
                <Key className="w-3.5 h-3.5 text-[#F5B71A]" />
                <span>Unlock All Hints</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}

            {identifiedTier === 'premium' && lockedCount > 0 && (
              <button
                onClick={handleOpenUpgrade}
                className="gbx-btn-gold w-full md:w-auto"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Upgrade to VIP ({lockedCount} Locked)</span>
              </button>
            )}
          </div>
        </div>

        {/* Admin Tier Simulator */}
        {isSuperOrAdmin && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2.5 flex-wrap bg-slate-50 dark:bg-slate-800/40 -mx-3.5 -mb-3.5 sm:-mx-5 sm:-mb-5 p-3 sm:px-5 rounded-b-2xl">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <Eye className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
              <span>Admin Preview:</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['actual', 'free', 'premium', 'vip', 'admin'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setAdminSimulatedTier(mode)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    adminSimulatedTier === mode
                      ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-2xs'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {mode === 'actual' ? 'Actual' : mode.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Navigation Tabs & Search Controls */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
        {/* Competition Filter Rail */}
        <div className="gbx-tab-rail w-full lg:w-auto">
          <button
            onClick={() => setSelectedCompetition('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer shrink-0 ${
              selectedCompetition === 'all'
                ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>All Hints</span>
            <span className={`text-[11px] tabular-nums ${selectedCompetition === 'all' ? 'text-blue-200' : 'text-slate-400'}`}>
              ({publishedHints.length})
            </span>
            {recentHintsCount > 0 && (
              <span className={`text-[10px] font-bold ${selectedCompetition === 'all' ? 'text-[#F5B71A]' : 'text-emerald-600 dark:text-emerald-400'}`}>
                · +{recentHintsCount} new
              </span>
            )}
          </button>

          <button
            onClick={() => setSelectedCompetition('school_dome')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer shrink-0 ${
              selectedCompetition === 'school_dome'
                ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>School Dome</span>
            <span className={`text-[11px] tabular-nums ${selectedCompetition === 'school_dome' ? 'text-blue-200' : 'text-slate-400'}`}>
              ({schoolDomeCount})
            </span>
            {schoolDomeNewCount > 0 && (
              <span className={`text-[10px] font-bold ${selectedCompetition === 'school_dome' ? 'text-[#F5B71A]' : 'text-emerald-600 dark:text-emerald-400'}`}>
                · +{schoolDomeNewCount} new
              </span>
            )}
          </button>
        </div>

        {/* Access Status Filter & Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="gbx-tab-rail w-full sm:w-auto">
            <button
              onClick={() => setAccessFilter('all')}
              className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                accessFilter === 'all'
                  ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setAccessFilter('unlocked')}
              className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                accessFilter === 'unlocked'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Unlock className="w-3 h-3" />
              <span>Unlocked ({unlockedCount})</span>
            </button>
            <button
              onClick={() => setAccessFilter('locked')}
              className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                accessFilter === 'locked'
                  ? 'bg-[#F5B71A] text-slate-950 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>Locked ({lockedCount})</span>
            </button>
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topic or subject..."
              className="gbx-input pl-8.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Hints Cards List */}
      {filteredHints.length === 0 ? (
        <div className="gbx-card p-6 sm:p-12 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-[#F5B71A] border border-amber-200 dark:border-amber-800/50 flex items-center justify-center mx-auto">
            <Lightbulb className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              {searchQuery || accessFilter !== 'all'
                ? 'No matching hints found'
                : 'No competition hints published yet'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {searchQuery || accessFilter !== 'all'
                ? 'Try adjusting your search query or switching access filter tabs.'
                : 'Hints will be published here ahead of upcoming School Dome rounds. Check back soon!'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {filteredHints.slice(0, visibleCount).map((hint) => {
              const hasAccess = canAccessHint(hint);
              const questions = getHintQuestions(hint);
              const questionCount = questions.length;

              return (
                <div
                  key={hint.id}
                  className="gbx-card overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                >
                  {/* Card Body */}
                  <div className="p-3.5 sm:p-5 space-y-3">
                    {/* Top Row: Source/Round · Status/Unlock */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 min-w-0 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-[#0F2761] dark:text-blue-400 font-bold">
                          <Swords className="w-3.5 h-3.5 shrink-0" />
                          <span>School Dome</span>
                        </span>
                        {hint.roundLabel && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="text-slate-700 dark:text-slate-200 font-semibold">{hint.roundLabel}</span>
                          </>
                        )}
                        {isRecentHint(hint) && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">New</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            hint.accessLevel === 'vip'
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/50'
                              : hint.accessLevel === 'premium'
                              ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1D4ED8] dark:text-blue-300 border-blue-200 dark:border-blue-800/50'
                              : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50'
                          }`}
                        >
                          {hint.accessLevel === 'vip'
                            ? 'VIP Only'
                            : hint.accessLevel === 'premium'
                            ? 'Premium'
                            : 'All Tiers'}
                        </span>

                        {hasAccess ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <Unlock className="w-3 h-3" />
                            <span>Unlocked</span>
                          </span>
                        ) : (
                          <button
                            onClick={() => handleUnlockHintClick(hint)}
                            className="gbx-btn-gold min-h-7 py-1 px-2.5 text-[11px]"
                            title="Unlock this Hint"
                          >
                            <Key className="w-3 h-3 fill-current" />
                            <span>Unlock</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Title & Inline Metadata */}
                    <div className="space-y-1">
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                        {hint.title}
                      </h3>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium flex-wrap">
                        <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                          {questionCount} {questionCount === 1 ? 'Hint' : 'Hints'}
                        </span>
                        {hint.category && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span>{hint.category}</span>
                          </>
                        )}
                        {hint.updatedAt && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span>Updated {new Date(hint.updatedAt).toLocaleDateString()}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Protected Content Area */}
                    {hasAccess ? (
                      <div className="space-y-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                        {questionCount > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                <HelpCircle className="w-3.5 h-3.5 text-[#F5B71A]" />
                                <span>Hints ({questionCount})</span>
                              </span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Unlocked</span>
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              {questions.map((question, qIdx) => (
                                <div
                                  key={qIdx}
                                  className="p-2.5 sm:p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-start gap-2.5"
                                >
                                  <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-[#0F2761]/10 dark:bg-blue-500/20 text-[#0F2761] dark:text-blue-300 font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                                    {qIdx + 1}
                                  </span>
                                  <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                                    {question}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {hint.topic && (
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                            <span className="font-semibold text-slate-500 dark:text-slate-400 mr-1.5">Topic Area:</span>
                            <span className="font-semibold text-slate-900 dark:text-white">{hint.topic}</span>
                          </div>
                        )}

                        {hint.preparationMessage && (
                          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200/70 dark:border-blue-800/40 space-y-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F2761] dark:text-blue-300 flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5 text-[#F5B71A]" />
                              <span>Strategy & Advice</span>
                            </span>
                            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                              {hint.preparationMessage}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl overflow-hidden border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/40 dark:bg-amber-950/15 p-3.5 sm:p-4 space-y-3">
                        <div className="filter blur-xs select-none opacity-30 space-y-2 pointer-events-none">
                          <div className="h-3.5 bg-slate-300 dark:bg-slate-700 rounded w-4/5" />
                          <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-full" />
                          <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                        </div>

                        <div className="text-center space-y-2.5">
                          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto">
                            <Lock className="w-4 h-4" />
                          </div>

                          <div className="space-y-0.5">
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                              Locked Content ({questionCount} {questionCount === 1 ? 'Hint' : 'Hints'}) · {hint.accessLevel === 'vip' ? 'VIP' : 'Premium & VIP'}
                            </h4>
                            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 max-w-xs mx-auto leading-snug">
                              {hint.accessLevel === 'vip'
                                ? 'This competition round is reserved for VIP subscribers.'
                                : 'Subscribe or upgrade to reveal all hints and preparation strategies.'}
                            </p>
                          </div>

                          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 pt-0.5">
                            <button
                              onClick={() => handleUnlockHintClick(hint)}
                              className="gbx-btn-gold w-full"
                            >
                              <Key className="w-3.5 h-3.5 fill-current" />
                              <span>Unlock Hint</span>
                            </button>

                            <button
                              onClick={handleOpenUpgrade}
                              className="gbx-btn-primary w-full"
                            >
                              <Zap className="w-3.5 h-3.5 text-[#F5B71A] fill-current" />
                              <span>Subscribe</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="px-3.5 sm:px-5 py-2.5 bg-slate-50/80 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      School Dome Arena
                    </span>

                    <button
                      onClick={() => setActiveTab('school_dome')}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] dark:text-blue-400 hover:underline transition cursor-pointer"
                    >
                      <span>Enter Arena</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {visibleCount < filteredHints.length && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 8)}
                className="gbx-btn-secondary"
              >
                Load More Hints ({filteredHints.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Unlock Hint Modal */}
      {selectedHintToUnlock && (
        <div
          role="dialog"
          aria-modal="true"
          className="gbx-modal-backdrop animate-in fade-in duration-150"
        >
          <div className="gbx-modal-panel max-w-md p-4 sm:p-6 space-y-4 overflow-y-auto">
            <button
              onClick={() => setSelectedHintToUnlock(null)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white bg-slate-100 dark:bg-slate-800 transition cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1.5 pr-8">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/50 flex items-center justify-center">
                <Key className="w-5 h-5 fill-current" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Unlock Competition Hint
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Subscribe to unlock all hints and strategic round insights.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex-wrap">
                <span className="text-[#0F2761] dark:text-blue-400 font-bold">School Dome</span>
                {selectedHintToUnlock.roundLabel && (
                  <>
                    <span>·</span>
                    <span>{selectedHintToUnlock.roundLabel}</span>
                  </>
                )}
                {selectedHintToUnlock.category && (
                  <>
                    <span>·</span>
                    <span>{selectedHintToUnlock.category}</span>
                  </>
                )}
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {selectedHintToUnlock.title}
              </h4>
            </div>

            <div className="space-y-2">
              <span className="gbx-label">What this unlock includes</span>
              <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    <strong>{getHintQuestions(selectedHintToUnlock).length} {getHintQuestions(selectedHintToUnlock).length === 1 ? 'Hint' : 'Hints'}</strong> for this round
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Curriculum topics & subject areas to revise</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Strategic preparation guidance for competition speed</span>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">Current Tier</span>
              <span className="font-bold text-amber-700 dark:text-amber-300 uppercase">
                {identifiedTier === 'free'
                  ? 'Free Scholar'
                  : identifiedTier === 'premium'
                  ? 'Premium Scholar'
                  : identifiedTier.toUpperCase()}
              </span>
            </div>

            <div className="space-y-2 pt-1">
              <button
                onClick={handleOpenUpgrade}
                className="gbx-btn-primary w-full py-2.5 text-xs sm:text-sm"
              >
                <Zap className="w-4 h-4 text-[#F5B71A] fill-current" />
                <span>
                  {selectedHintToUnlock.accessLevel === 'vip' && identifiedTier === 'premium'
                    ? 'Upgrade to VIP to Unlock'
                    : 'Subscribe to Unlock Hint'}
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setSelectedHintToUnlock(null)}
                className="gbx-btn-secondary w-full"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

