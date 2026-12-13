import React, { useState } from 'react';
import {
  HelpCircle,
  Trophy,
  Users,
  Clock,
  Sparkles,
  X,
  CheckCircle2,
  AlertCircle,
  Flame,
} from 'lucide-react';
import { createSchoolDomeQuestion } from '../../lib/schoolDomeService';
import { SchoolDomeQuestion, SchoolDomeSeason, SchoolDomeMessage, PRIMARY_SUPER_ADMIN_UID } from '../../types';

interface CreateSchoolDomeQuestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  season?: SchoolDomeSeason | null;
  adminUid?: string;
  adminName?: string;
  defaultWinnerCount?: number;
  defaultGpReward?: number;
  defaultTimeLimitSeconds?: number;
  onQuestionCreated?: (question: SchoolDomeQuestion, questionMessage?: SchoolDomeMessage) => void;
}

export const CreateSchoolDomeQuestionModal: React.FC<CreateSchoolDomeQuestionModalProps> = ({
  isOpen,
  onClose,
  season,
  adminUid,
  adminName,
  defaultWinnerCount = 1,
  defaultGpReward = 500,
  defaultTimeLimitSeconds = 300,
  onQuestionCreated,
}) => {
  const [questionText, setQuestionText] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [alternativeAnswers, setAlternativeAnswers] = useState('');
  const [targetTier, setTargetTier] = useState<'free' | 'premium' | 'vip' | 'all'>('premium');
  const [selectedPlanFilter, setSelectedPlanFilter] = useState<string>('tier_premium');
  const [timeLimitSeconds, setTimeLimitSeconds] = useState(defaultTimeLimitSeconds || 120);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handlePlanFilterChange = (val: string) => {
    setSelectedPlanFilter(val);
    if (val === 'tier_all' || val === 'all') {
      setTargetTier('all');
    } else if (val === 'plan_titan_naira' || val === 'tier_vip') {
      setTargetTier('vip');
    } else {
      setTargetTier('premium');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim()) {
      setErrorMsg('Please enter a valid question.');
      return;
    }
    if (!correctAnswer.trim()) {
      setErrorMsg('Please specify the official correct answer.');
      return;
    }
    if (timeLimitSeconds < 15) {
      setErrorMsg('Time limit must be at least 15 seconds.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg('');

      const altArray = alternativeAnswers
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      const seasonId = season?.id || 'season_dome_1';

      let allowedPlanIds: string[] | undefined = undefined;
      let targetPlanName: string | undefined = undefined;
      let allowFree = false;
      let finalTargetTier: 'free' | 'premium' | 'vip' | 'all' = targetTier;

      if (selectedPlanFilter === 'tier_all' || selectedPlanFilter === 'all') {
        finalTargetTier = 'all';
        targetPlanName = 'All Users (Free + Premium + VIP)';
        allowedPlanIds = undefined;
        allowFree = true;
      } else if (selectedPlanFilter === 'plan_basic_naira') {
        finalTargetTier = 'premium';
        allowedPlanIds = ['plan_basic_naira', 'plan_pro_naira', 'plan_titan_naira'];
        targetPlanName = 'Scholar Starter Plan (₦1,000) & Above';
      } else if (selectedPlanFilter === 'plan_pro_naira') {
        finalTargetTier = 'premium';
        allowedPlanIds = ['plan_pro_naira', 'plan_titan_naira'];
        targetPlanName = 'Champions Pro Scholar (₦2,500) & Above';
      } else if (selectedPlanFilter === 'plan_titan_naira') {
        finalTargetTier = 'vip';
        allowedPlanIds = ['plan_titan_naira'];
        targetPlanName = 'Grobaax Titan Annual VIP';
      } else if (selectedPlanFilter === 'tier_premium') {
        finalTargetTier = 'premium';
        targetPlanName = 'Premium & VIP';
      } else if (selectedPlanFilter === 'tier_vip') {
        finalTargetTier = 'vip';
        targetPlanName = 'VIP / Titan Only';
      }

      const now = Date.now();
      const timeLimitSecs = Math.max(15, Number(timeLimitSeconds));
      const endAt = now + timeLimitSecs * 1000;
      const qId = 'sdq_' + now + '_' + Math.random().toString(36).substring(2, 6);
      const nextQNumber = (season?.totalQuestionsLaunched || season?.currentQuestionNumber || 0) + 1;

      // Optimistic Question Object (0ms creation)
      const createdQ: SchoolDomeQuestion = {
        id: qId,
        seasonId,
        questionNumber: nextQNumber,
        questionText: questionText.trim(),
        correctAnswer: correctAnswer.trim(),
        acceptedAlternativeAnswers: altArray,
        timeLimitSeconds: timeLimitSecs,
        targetTier: finalTargetTier,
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

      const targetLabel = targetPlanName || (finalTargetTier === 'all' ? 'All Users (Free + Premium + VIP)' : finalTargetTier === 'vip' ? 'VIP Only' : 'Premium & VIP');

      // Optimistic Arena Feed Message (0ms creation)
      const qMessage: SchoolDomeMessage = {
        id: 'msg_' + qId,
        seasonId,
        userId: adminUid || PRIMARY_SUPER_ADMIN_UID,
        userName: adminName ? `${adminName} 🛡️ (Arbiter)` : 'Grobaax Arbiter 🛡️',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        institution: 'Grobaax Arena HQ',
        department: 'Chief Moderator',
        level: 'Master',
        isPremium: true,
        isVip: true,
        subscriptionPlan: targetLabel,
        targetTier: finalTargetTier,
        targetPlanName,
        allowedPlanIds,
        allowFreeParticipation: allowFree,
        messageText: `⚡ ELIMINATION QUESTION #${createdQ.questionNumber}: ${createdQ.questionText}\n\n⏱️ Time Limit: ${Math.round(timeLimitSecs / 60)} min. Answer correctly to survive!`,
        timestamp: now,
        type: 'question',
        questionId: createdQ.id,
        competitionRef: {
          competitionId: 'school_dome',
          questionId: qId,
          questionNumber: createdQ.questionNumber,
          totalQuestions: 20,
          questionText: createdQ.questionText,
          status: 'active',
          gpRewardPerWinner: 500,
          winnerCountLimit: 1,
          allowFreeParticipation: allowFree,
          targetTier: finalTargetTier,
          targetPlanName,
          allowedPlanIds,
          timeLimitSeconds: timeLimitSecs,
          startAt: now,
          endAt,
          repliedUserIds: [],
        },
        reactions: { '⚡': 1, '🎯': 1 },
      };

      // 1. Instantly deliver question to School Dome UI feed (0ms latency)
      if (onQuestionCreated) {
        onQuestionCreated(createdQ, qMessage);
      }

      // Broadcast globally for 0ms multi-tab and multi-view visibility
      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(
            new CustomEvent('school_dome_message_posted', {
              detail: qMessage,
            })
          );
          window.dispatchEvent(
            new CustomEvent('school_dome_question_launched', {
              detail: { question: createdQ, message: qMessage },
            })
          );
          localStorage.setItem('grobax_school_dome_active_question', JSON.stringify(createdQ));
          const rawMsgs = localStorage.getItem('grobax_school_dome_cached_messages');
          const parsed = rawMsgs ? JSON.parse(rawMsgs) : [];
          if (!parsed.some((m: any) => m.id === qMessage.id)) {
            parsed.push(qMessage);
            localStorage.setItem('grobax_school_dome_cached_messages', JSON.stringify(parsed));
          }
        } catch {}
      }

      // 2. Instantly reset & close modal so admin is not kept waiting
      setQuestionText('');
      setCorrectAnswer('');
      setAlternativeAnswers('');
      setSelectedPlanFilter('tier_premium');
      setTargetTier('premium');
      onClose();

      // 3. Persist to Firestore asynchronously in background
      createSchoolDomeQuestion(
        seasonId,
        {
          questionText: createdQ.questionText,
          correctAnswer: createdQ.correctAnswer,
          acceptedAlternativeAnswers: altArray,
          timeLimitSeconds: timeLimitSecs,
          targetTier: finalTargetTier,
          allowedPlanIds,
          targetPlanName,
          allowFreeParticipation: allowFree,
          questionNumber: nextQNumber,
        },
        adminUid,
        adminName,
        createdQ,
        qMessage
      ).catch(err => {
        console.warn('Background notice saving School Dome question:', err);
      });
    } catch (err: any) {
      console.error('Error creating School Dome question:', err);
      setErrorMsg(err?.message || 'Failed to post live question. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-3 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black text-sm sm:text-lg shadow-md shrink-0">
              Q
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-black tracking-tight flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span>Post Live Q&A Challenge</span>
                <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[9px] sm:text-[10px] uppercase font-bold tracking-wider border border-amber-400/30">
                  Instant Rewards
                </span>
              </h2>
              <p className="text-[10px] sm:text-xs text-blue-200/90 mt-0.5 truncate">
                First scholars to type the exact answer in live chat win instant GP
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-3 sm:p-6 space-y-3 sm:space-y-4 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Question Text */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Question Text / Challenge</span>
            </label>
            <textarea
              required
              rows={3}
              value={questionText}
              onChange={e => setQuestionText(e.target.value)}
              placeholder="e.g. What is 13 × 7?"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          {/* Correct Answer */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>Official Correct Answer</span>
              </span>
              <span className="text-[11px] text-amber-600 dark:text-amber-400 font-normal italic">
                (Hidden from scholars until round ends)
              </span>
            </label>
            <input
              required
              type="text"
              value={correctAnswer}
              onChange={e => setCorrectAnswer(e.target.value)}
              placeholder="e.g. 91"
              className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 font-semibold"
            />
          </div>

          {/* Alternative Answers */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Alternative Accepted Spellings / Answers (Optional, comma-separated)
            </label>
            <input
              type="text"
              value={alternativeAnswers}
              onChange={e => setAlternativeAnswers(e.target.value)}
              placeholder="e.g. Ninety one, ninety-one, 91"
              className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          {/* Target Contender Tier & Subscription Plan Selection */}
          <div className="space-y-2 pt-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-amber-500" />
                <span>Eligibility / Allowed Subscription Plan</span>
              </span>
              <span className={`text-[11px] font-bold ${selectedPlanFilter === 'tier_all' ? 'text-emerald-500' : 'text-amber-500'}`}>
                {selectedPlanFilter === 'tier_all'
                  ? '🌐 All Users (Free + Premium + VIP)'
                  : selectedPlanFilter === 'tier_vip' || selectedPlanFilter === 'plan_titan_naira'
                  ? '👑 VIP Only Contenders'
                  : '⭐ Premium & VIP Contenders'}
              </span>
            </label>

            {/* Quick Tier Buttons: 3 Options */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handlePlanFilterChange('tier_all')}
                className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  selectedPlanFilter === 'tier_all'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-400 ring-2 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <span className="flex items-center gap-1">🌐 ALL USERS</span>
                <span className="text-[10px] font-normal opacity-90">Free + Premium + VIP</span>
              </button>

              <button
                type="button"
                onClick={() => handlePlanFilterChange('tier_premium')}
                className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  selectedPlanFilter === 'tier_premium'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-700 dark:text-amber-400 ring-2 ring-amber-500/20'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <span className="flex items-center gap-1">⭐ PREMIUM & VIP</span>
                <span className="text-[10px] font-normal opacity-80">Paid Subscribers Only</span>
              </button>

              <button
                type="button"
                onClick={() => handlePlanFilterChange('tier_vip')}
                className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  selectedPlanFilter === 'tier_vip' || selectedPlanFilter === 'plan_titan_naira'
                    ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 text-purple-700 dark:text-purple-400 ring-2 ring-purple-500/20'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <span className="flex items-center gap-1">👑 VIP / TITAN ONLY</span>
                <span className="text-[10px] font-normal opacity-80">VIP Subscribers Only</span>
              </button>
            </div>

            {/* Granular Subscription Plan Selector */}
            <div className="pt-1">
              <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 block">
                Filter by Exact Subscription Plan:
              </label>
              <select
                value={selectedPlanFilter}
                onChange={e => handlePlanFilterChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20"
              >
                <option value="tier_all">🌐 All Users (Free Users + Premium + VIP — Everyone Can Answer)</option>
                <option value="tier_premium">⭐ Premium & VIP (All Paid Subscribers — Free Users Restricted)</option>
                <option value="tier_vip">👑 VIP Only (Titan Annual VIP Subscribers)</option>
                <option value="plan_basic_naira">🥉 Scholar Starter Plan (₦1,000 / mo) & Above</option>
                <option value="plan_pro_naira">🥈 Champions Pro Scholar (₦2,500 / mo) & Above</option>
                <option value="plan_titan_naira">👑 Grobaax Titan Annual VIP (₦25,000 / yr) Exclusively</option>
              </select>
            </div>

            {/* Real-time Eligibility Rule Preview */}
            <div className={`p-2.5 rounded-xl text-[11px] flex items-start gap-2 border ${
              selectedPlanFilter === 'tier_all'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-300'
                : 'bg-blue-50 dark:bg-blue-950/30 border-blue-200/80 dark:border-blue-900/60 text-blue-900 dark:text-blue-300'
            }`}>
              <Sparkles className={`w-4 h-4 shrink-0 mt-0.5 ${selectedPlanFilter === 'tier_all' ? 'text-emerald-500' : 'text-blue-500'}`} />
              <div>
                <strong>Dome Filter Rule:</strong>{' '}
                {selectedPlanFilter === 'tier_all' && (
                  <span>
                    <strong>Open to All Users:</strong> Free users + Premium + VIP are all able to reply and submit answers for this question card!
                  </span>
                )}
                {selectedPlanFilter === 'plan_basic_naira' && 'Only scholars on Scholar Starter (₦1k) or higher can answer.'}
                {selectedPlanFilter === 'plan_pro_naira' && 'Only scholars on Champions Pro (₦2.5k) or Titan VIP can answer.'}
                {selectedPlanFilter === 'plan_titan_naira' && 'Exclusively reserved for Grobaax Titan Annual VIP members.'}
                {selectedPlanFilter === 'tier_premium' && 'Scholars with active Premium or VIP subscription plans can answer.'}
                {selectedPlanFilter === 'tier_vip' && 'Only VIP & Titan scholars can answer.'}
                {selectedPlanFilter !== 'tier_all' && (
                  <span>{' '}🔒 <em>Free users cannot reply to this question card unless set to All Users.</em></span>
                )}
              </div>
            </div>
          </div>

          {/* Time Limit Setting */}
          <div className="space-y-1.5 pt-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-500" />
                <span>Time Limit for Answers</span>
              </span>
              <span className="text-xs font-black text-blue-600 dark:text-blue-400">
                {timeLimitSeconds} seconds ({Math.floor(timeLimitSeconds / 60)}m {timeLimitSeconds % 60}s)
              </span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[30, 60, 90, 120, 180, 300, 600].map(secs => (
                <button
                  key={secs}
                  type="button"
                  onClick={() => setTimeLimitSeconds(secs)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                    timeLimitSeconds === secs
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {secs >= 60 ? `${secs / 60}m` : `${secs}s`}
                </button>
              ))}
            </div>
            <div className="pt-1 flex items-center gap-2">
              <input
                type="number"
                min={15}
                max={3600}
                step={5}
                value={timeLimitSeconds}
                onChange={e => setTimeLimitSeconds(Math.max(15, Number(e.target.value)))}
                className="w-28 px-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-hidden"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400">custom seconds</span>
            </div>
          </div>

          {/* Rule Note */}
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <span>
              <strong>Elimination Rules:</strong> Contenders must answer correctly before the {timeLimitSeconds}s timer expires to survive. Wrong answer or no answer = eliminated. Last standing split the {season?.prizePool ? season.prizePool.toLocaleString() : '50,000'} GP prize pool!
            </span>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 sm:pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg sm:rounded-xl transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !questionText.trim() || !correctAnswer.trim()}
              className="px-4 sm:px-5 py-2 sm:py-2.5 bg-gradient-to-r from-blue-900 via-indigo-800 to-blue-900 hover:from-blue-800 hover:to-indigo-700 text-white text-[11px] sm:text-sm font-black rounded-lg sm:rounded-xl shadow-lg shadow-blue-900/20 flex items-center gap-1.5 sm:gap-2 cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <span>Posting Question...</span>
              ) : (
                <>
                  <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 animate-pulse" />
                  <span>Launch Live Challenge</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
