import React, { useState } from 'react';
import { UserProfile, InstitutionCategory } from '../../../types';
import { joinGrobaaxCampus } from '../../../lib/campusService';
import { CampusSkillsSelector } from './CampusSkillsSelector';
import {
  GraduationCap,
  Phone,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  Loader2,
  Building2,
  BookOpen,
} from 'lucide-react';

interface CampusJoinScreenProps {
  currentUser: UserProfile;
  onJoined: (whatsappNumber: string, skills?: string[], skillIds?: string[]) => void;
  onClose?: () => void;
}

export const CampusJoinScreen: React.FC<CampusJoinScreenProps> = ({
  currentUser,
  onJoined,
}) => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>(currentUser.skillIds || []);
  const [selectedSkills, setSelectedSkills] = useState<string[]>(currentUser.skills || []);
  const [skillsSkipped, setSkillsSkipped] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Derived academic info
  const institutionName =
    currentUser.institution ||
    currentUser.institutionName ||
    currentUser.academicProfile?.institutionName ||
    'Your Institution';

  const category: InstitutionCategory =
    currentUser.institutionCategory ||
    currentUser.academicProfile?.institutionCategory ||
    'University';

  const facultyName =
    currentUser.faculty ||
    currentUser.facultyName ||
    currentUser.academicProfile?.facultyName ||
    currentUser.academicProfile?.faculty ||
    'General Faculty';

  const departmentName =
    currentUser.department ||
    currentUser.departmentName ||
    currentUser.academicProfile?.departmentName ||
    'General Department';

  const levelName =
    currentUser.level ||
    currentUser.academicProfile?.level ||
    '100 Level';

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleaned = phoneNumber.replace(/[^0-9+]/g, '');
    const digits = cleaned.replace(/[^0-9]/g, '');

    if (digits.length < 10 || digits.length > 15) {
      setError('Please enter a valid WhatsApp phone number (e.g. 08012345678 or +2348012345678).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await joinGrobaaxCampus({
        userId: currentUser.id,
        whatsappNumber: cleaned,
        institution: institutionName,
        institutionId: currentUser.institutionId || currentUser.academicProfile?.institutionId,
        institutionCategory: category,
        faculty: facultyName,
        department: departmentName,
        level: levelName,
        skillIds: skillsSkipped ? [] : selectedSkillIds,
        skills: skillsSkipped ? [] : selectedSkills,
      });

      if (res.success && res.membership) {
        onJoined(
          res.membership.whatsappNumber,
          skillsSkipped ? [] : selectedSkills,
          skillsSkipped ? [] : selectedSkillIds
        );
      } else {
        setError(res.error || 'Failed to join Campus. Please try again.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unexpected error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="gbx-card max-w-xl mx-auto my-3 sm:my-6 p-4 sm:p-6 space-y-4 sm:space-y-5 animate-in fade-in zoom-in-95 duration-200">
      {/* Header */}
      <div className="flex flex-col items-center text-center space-y-2">
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#0F2761] text-[#F5B71A] flex items-center justify-center shadow-xs">
          <GraduationCap className="w-6 h-6 sm:w-7 sm:h-7" />
        </div>

        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Grobaax Campus
          </p>
          <h2 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Join Grobaax Campus
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-md">
            Connect with registered scholars across your institution.
          </p>
        </div>
      </div>

      {/* Verified Academic Profile Summary */}
      <div className="p-3 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Your Registered Campus
          </span>
          <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold">
            <CheckCircle2 className="w-3 h-3" /> Synced
          </span>
        </div>
        <div>
          <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
            {institutionName}
          </h4>
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 mt-1 flex-wrap">
            <span className="flex items-center gap-1 font-medium">
              <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> {departmentName}
            </span>
            <span>·</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {levelName}
            </span>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Join Form */}
      <form onSubmit={handleJoin} className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            WhatsApp Number
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Phone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <input
              id="campus-whatsapp-number-input"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+234 XXX XXX XXXX"
              required
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-semibold placeholder:font-normal placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition-all"
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>
              Your number is stored securely and only shared after you accept a chat request.
            </span>
          </p>
        </div>

        {/* Optional Campus Skills Selection */}
        <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
          {skillsSkipped ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                Skills selection skipped — add skills anytime from Campus settings.
              </span>
              <button
                type="button"
                onClick={() => setSkillsSkipped(false)}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
              >
                Add Skills
              </button>
            </div>
          ) : (
            <CampusSkillsSelector
              selectedSkillNames={selectedSkills}
              selectedSkillIds={selectedSkillIds}
              compact
              allowSkip
              onSkip={() => {
                setSelectedSkills([]);
                setSelectedSkillIds([]);
                setSkillsSkipped(true);
              }}
              onChange={(ids, names) => {
                setSelectedSkillIds(ids);
                setSelectedSkills(names);
              }}
            />
          )}
        </div>

        <button
          id="campus-join-submit-btn"
          type="submit"
          disabled={isSubmitting}
          className="gbx-btn-primary w-full py-3 px-5 text-sm cursor-pointer disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Joining Campus...</span>
            </>
          ) : (
            <>
              <span>Join Campus</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
};
