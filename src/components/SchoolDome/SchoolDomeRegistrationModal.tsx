import React, { useState } from 'react';
import {
  Swords,
  Trophy,
  Users,
  CheckCircle2,
  AlertCircle,
  X,
  Lock,
  Sparkles,
  Building2,
} from 'lucide-react';
import { registerUserForSchoolDome } from '../../lib/schoolDomeService';
import { SchoolDomeSeason, UserProfile } from '../../types';
import { auth } from '../../lib/firebase';

interface SchoolDomeRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  season: SchoolDomeSeason;
  currentUser: UserProfile | null;
  onRegistrationSuccess?: () => void;
}

export const SchoolDomeRegistrationModal: React.FC<SchoolDomeRegistrationModalProps> = ({
  isOpen,
  onClose,
  season,
  currentUser,
  onRegistrationSuccess,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handleRegister = async () => {
    if (!currentUser) {
      setErrorMsg('Please log in to register for School Dome.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg('');
      const res = await registerUserForSchoolDome(season.id, currentUser);
      if (res.success) {
        setSuccessMsg(res.message);
        if (typeof window !== 'undefined') {
          try {
            const currentUid = auth.currentUser?.uid || currentUser?.id || (currentUser as any)?.uid;
            const updatedReg = Array.from(new Set([...(season.registeredUserIds || []), currentUid]));
            const updatedAct = Array.from(new Set([...(season.activeUserIds || []), currentUid]));
            const updatedSeason = { ...season, registeredUserIds: updatedReg, activeUserIds: updatedAct };
            localStorage.setItem('grobax_school_dome_active_season', JSON.stringify(updatedSeason));
            window.dispatchEvent(new CustomEvent('school_dome_season_updated', { detail: updatedSeason }));
          } catch {}
        }
        if (onRegistrationSuccess) onRegistrationSuccess();
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        setErrorMsg(res.message);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const prizeText = `${season.prizeCurrency === 'NGN' ? '₦' : ''}${season.prizePool.toLocaleString()} ${season.prizeCurrency === 'GP' ? 'GP' : ''}`;
  const isRegistrationLocked = Boolean(
    season.firstQuestionLaunched ||
    season.isRegistrationLocked ||
    (season.totalQuestionsLaunched || 0) > 0 ||
    (season.currentQuestionNumber || 0) > 0 ||
    season.status === 'ended'
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-3 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-amber-500/10 via-blue-500/5 to-transparent shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
              <Swords className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                Enter the Arena
              </h2>
              <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                {season.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg sm:rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-3 sm:p-5 space-y-2.5 sm:space-y-4 overflow-y-auto">
          {errorMsg && (
            <div className="p-2.5 sm:p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-[10.5px] sm:text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-2.5 sm:p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-[10.5px] sm:text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Season Prize Banner */}
          <div className="p-3 sm:p-4 bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-xl sm:rounded-2xl border border-amber-500/30 ring-1 ring-amber-500/20 space-y-1 sm:space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[9px] sm:text-[10px] uppercase font-bold text-amber-400">GRAND TOURNAMENT POOL</span>
              <span className="text-[10px] sm:text-xs font-black text-emerald-400">FREE ENTRY</span>
            </div>
            <div className="text-lg sm:text-2xl font-black text-amber-400 tabular-nums">
              {prizeText}
            </div>
            <p className="text-[10.5px] sm:text-xs text-slate-300 leading-snug sm:leading-relaxed">
              Divided equally among all scholars who answer every question accurately and survive until the finale!
            </p>
          </div>

          {/* Participant Profile Preview */}
          {currentUser && (
            <div className="p-2.5 sm:p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5 sm:space-y-2">
              <span className="text-[9px] sm:text-[10px] font-bold uppercase text-slate-400 block">
                Registering Scholar
              </span>
              <div className="flex items-center gap-2 sm:gap-3">
                <img
                  src={currentUser.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                  alt={currentUser.name}
                  className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover ring-1 ring-slate-300 dark:ring-slate-700"
                />
                <div className="min-w-0">
                  <h4 className="text-[11px] sm:text-xs font-black text-slate-900 dark:text-white truncate">
                    {currentUser.name}
                  </h4>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                    <Building2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 text-blue-500" />
                    <span>{currentUser.institution || 'Verified Scholar'}</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Important Lock Notice */}
          <div className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-[10.5px] sm:text-xs flex items-start gap-2 border ${
            isRegistrationLocked
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/80 text-amber-800 dark:text-amber-300'
          }`}>
            <Lock className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 mt-0.5 ${isRegistrationLocked ? 'text-rose-500' : 'text-amber-500'}`} />
            <p className="leading-snug sm:leading-relaxed">
              {isRegistrationLocked ? (
                <span>
                  <strong>Registration Closed:</strong> Question #1 has already launched. Users cannot participate or register any longer after the first question has been launched.
                </span>
              ) : (
                <span>
                  <strong>Registration Window:</strong> Free entry is open right now. Once Question #1 is launched by the Arbiter, registration locks permanently for this entire season.
                </span>
              )}
            </p>
          </div>

          {/* Register Action Button */}
          <div className="pt-1 sm:pt-2">
            <button
              type="button"
              disabled={isSubmitting || Boolean(successMsg) || isRegistrationLocked}
              onClick={handleRegister}
              className="w-full py-2.5 sm:py-3 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-slate-950 font-black text-[11px] sm:text-sm rounded-xl sm:rounded-2xl shadow-lg cursor-pointer transition hover:scale-101 active:scale-98 disabled:opacity-50 flex items-center justify-center gap-1.5 sm:gap-2"
            >
              {isSubmitting ? (
                <span>Registering...</span>
              ) : successMsg ? (
                <span>Registered Successfully!</span>
              ) : isRegistrationLocked ? (
                <span>Registration Closed (Question #1 Launched)</span>
              ) : (
                <>
                  <Swords className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>Confirm Free Registration</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
