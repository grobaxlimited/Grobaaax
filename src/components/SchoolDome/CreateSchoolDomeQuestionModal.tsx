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
    <div className="gbx-modal-backdrop z-50 animate-in fade-in duration-200">
      <div className="gbx-modal-panel max-w-xl text-slate-900 dark:text-white animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 sm:p-5 border-b border-white/10 bg-[#0F2761] text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F5B71A] text-[#0F172A] flex items-center justify-center font-bold text-base shrink-0">
              Q
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold tracking-tight flex items-center gap-2 flex-wrap">
                <span>Post Live Q&amp;A Challenge</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 text-[10px] font-bold border border-amber-400/30">
                  Instant Rewards
                </span>
              </h2>
              <p className="text-[11px] sm:text-xs text-blue-200 mt-0.5 truncate">
                Answer accurately before the countdown ends to survive
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-3.5 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
          {errorMsg && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 rounded-xl text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Question Text */}
          <div className="space-y-1">
            <label className="gbx-label flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
              <span>Question Text / Challenge *</span>
            </label>
            <textarea
              required
              rows={3}
              value={questionText}
              onChange={e => setQuestionText(e.target.value)}
              placeholder="e.g. What is 13 × 7?"
              className="gbx-input text-xs sm:text-sm"
            />
          </div>

          {/* Correct Answer */}
          <div className="space-y-1">
            <label className="gbx-label flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Official Correct Answer *</span>
              </span>
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                Hidden until round ends
              </span>
            </label>
            <input
              required
              type="text"
              value={correctAnswer}
              onChange={e => setCorrectAnswer(e.target.value)}
              placeholder="e.g. 91"
              className="gbx-input text-xs sm:text-sm font-semibold"
            />
          </div>

          {/* Alternative Answers */}
          <div className="space-y-1">
            <label className="gbx-label">
              Alternative Accepted Spellings (Optional, comma-separated)
            </label>
            <input
              type="text"
              value={alternativeAnswers}
              onChange={e => setAlternativeAnswers(e.target.value)}
              placeholder="e.g. Ninety one, ninety-one, 91"
              className="gbx-input text-xs sm:text-sm"
            />
          </div>

          {/* Target Contender Tier */}
          <div className="space-y-2 pt-1">
            <label className="gbx-label flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#F5B71A]" />
                <span>Allowed Subscription Plan</span>
              </span>
              <span className={`text-[11px] font-bold ${selectedPlanFilter === 'tier_all' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                {selectedPlanFilter === 'tier_all'
                  ? 'All Users'
                  : selectedPlanFilter === 'tier_vip' || selectedPlanFilter === 'plan_titan_naira'
                  ? 'VIP Only'
                  : 'Premium & VIP'}
              </span>
            </label>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handlePlanFilterChange('tier_all')}
                className={`px-2 py-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-0.5 transition cursor-pointer ${
                  selectedPlanFilter === 'tier_all'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 text-emerald-700 dark:text-emerald-400'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>All Users</span>
                <span className="text-[10px] font-normal opacity-80">Free + Paid</span>
              </button>

              <button
                type="button"
                onClick={() => handlePlanFilterChange('tier_premium')}
                className={`px-2 py-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-0.5 transition cursor-pointer ${
                  selectedPlanFilter === 'tier_premium'
                    ? 'bg-blue-50 dark:bg-blue-950/30 border-[#1D4ED8] text-[#0F2761] dark:text-blue-400'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>Premium</span>
                <span className="text-[10px] font-normal opacity-80">Paid Plans</span>
              </button>

              <button
                type="button"
                onClick={() => handlePlanFilterChange('tier_vip')}
                className={`px-2 py-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-0.5 transition cursor-pointer ${
                  selectedPlanFilter === 'tier_vip' || selectedPlanFilter === 'plan_titan_naira'
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-[#F5B71A] text-amber-800 dark:text-amber-300'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>VIP / Titan</span>
                <span className="text-[10px] font-normal opacity-80">VIP Only</span>
              </button>
            </div>

            <div>
              <select
                value={selectedPlanFilter}
                onChange={e => handlePlanFilterChange(e.target.value)}
                className="gbx-input text-xs"
              >
                <option value="tier_all">All Users (Free + Premium + VIP)</option>
                <option value="tier_premium">Premium & VIP (All Paid Subscribers)</option>
                <option value="tier_vip">VIP Only (Titan Annual VIP)</option>
                <option value="plan_basic_naira">Scholar Starter Plan (₦1,000 / mo) & Above</option>
                <option value="plan_pro_naira">Champions Pro Scholar (₦2,500 / mo) & Above</option>
                <option value="plan_titan_naira">Grobaax Titan Annual VIP (₦25,000 / yr)</option>
              </select>
            </div>
          </div>

          {/* Time Limit Setting */}
          <div className="space-y-1.5 pt-1">
            <label className="gbx-label flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                <span>Answer Time Limit</span>
              </span>
              <span className="text-xs font-bold text-[#0F2761] dark:text-blue-400 tabular-nums">
                {timeLimitSeconds}s ({Math.floor(timeLimitSeconds / 60)}m {timeLimitSeconds % 60}s)
              </span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[30, 60, 90, 120, 180, 300, 600].map(secs => (
                <button
                  key={secs}
                  type="button"
                  onClick={() => setTimeLimitSeconds(secs)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer tabular-nums ${
                    timeLimitSeconds === secs
                      ? 'bg-[#0F2761] dark:bg-blue-600 text-white border-[#0F2761] dark:border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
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
                className="gbx-input w-28 text-xs font-bold tabular-nums"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400">custom seconds</span>
            </div>
          </div>

          {/* Rule Note */}
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-[#F5B71A] shrink-0 mt-0.5" />
            <span>
              Contenders must answer correctly within <strong className="tabular-nums">{timeLimitSeconds}s</strong> to survive and split the <strong className="tabular-nums">{season?.prizePool ? season.prizePool.toLocaleString() : '50,000'} GP</strong> pool.
            </span>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !questionText.trim() || !correctAnswer.trim()}
              className="px-4 py-2 bg-[#0F2761] hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs sm:text-sm font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <span>Posting Question...</span>
              ) : (
                <>
                  <Flame className="w-4 h-4 text-[#F5B71A]" />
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
