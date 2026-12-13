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
    <div className="gbx-modal-backdrop z-50 animate-in fade-in">
      <div className="gbx-modal-panel max-w-md text-slate-900 dark:text-white">
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-[#0F2761] text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F5B71A] text-[#0F172A] flex items-center justify-center shrink-0">
              <Swords className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                Enter the Arena
              </h2>
              <p className="text-[11px] sm:text-xs text-blue-200 truncate">
                {season.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-blue-100 hover:text-white rounded-lg hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-3.5 sm:p-5 space-y-3 overflow-y-auto flex-1">
          {errorMsg && (
            <div className="p-2.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Season Prize Banner */}
          <div className="p-3.5 bg-[#0B1324] text-white rounded-xl border border-amber-500/40 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider text-amber-400">Tournament Prize Pool</span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">Free Entry</span>
            </div>
            <div className="text-lg sm:text-2xl font-bold text-[#F5B71A] tabular-nums">
              {prizeText}
            </div>
            <p className="text-xs text-slate-300 leading-snug">
              Divided equally among scholars who answer every challenge accurately until the finale.
            </p>
          </div>

          {/* Participant Profile Preview */}
          {currentUser && (
            <div className="gbx-card-muted p-3 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Registering Scholar
              </span>
              <div className="flex items-center gap-2.5">
                <img
                  src={currentUser.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=96&auto=format&fit=crop&q=75'}
                  alt={currentUser.name}
                  loading="lazy"
                  decoding="async"
                  className="w-9 h-9 rounded-full object-cover ring-1 ring-slate-300 dark:ring-slate-700"
                />
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {currentUser.name}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                    <Building2 className="w-3 h-3 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
                    <span>{currentUser.institution || 'Verified Scholar'}</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Important Lock Notice */}
          <div className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
            isRegistrationLocked
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/40 text-rose-800 dark:text-rose-300'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-800/40 text-amber-800 dark:text-amber-300'
          }`}>
            <Lock className={`w-4 h-4 shrink-0 mt-0.5 ${isRegistrationLocked ? 'text-rose-500' : 'text-[#F5B71A]'}`} />
            <p className="leading-snug">
              {isRegistrationLocked ? (
                <span>
                  <strong>Registration Closed:</strong> Question #1 has launched. Registration is locked for this season.
                </span>
              ) : (
                <span>
                  <strong>Registration Window:</strong> Free entry is open until Question #1 is launched by the Arbiter.
                </span>
              )}
            </p>
          </div>

          {/* Register Action Button */}
          <div className="pt-1">
            <button
              type="button"
              disabled={isSubmitting || Boolean(successMsg) || isRegistrationLocked}
              onClick={handleRegister}
              className="w-full py-2.5 bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-xs sm:text-sm rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>Registering...</span>
              ) : successMsg ? (
                <span>Registered Successfully!</span>
              ) : isRegistrationLocked ? (
                <span>Registration Closed (Question #1 Launched)</span>
              ) : (
                <>
                  <Swords className="w-4 h-4" />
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
