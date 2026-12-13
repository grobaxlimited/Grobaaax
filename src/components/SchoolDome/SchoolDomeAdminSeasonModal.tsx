import React, { useState, useEffect } from 'react';
import {
  Trophy,
  Users,
  Shield,
  X,
  AlertCircle,
  CheckCircle2,
  Lock,
  Unlock,
  Play,
  Award,
  Swords,
  Coins,
  Pencil,
  Save,
  Trash2,
} from 'lucide-react';
import {
  startNewSchoolDomeSeason,
  endSchoolDomeSeasonAndDistributePrize,
  updateSchoolDomeSeason,
  deleteAllSchoolDomeSeasons,
} from '../../lib/schoolDomeService';
import { SchoolDomeSeason, SchoolDomeWinner, SchoolDomeSeasonStatus } from '../../types';

interface SchoolDomeAdminSeasonModalProps {
  isOpen: boolean;
  onClose: () => void;
  season: SchoolDomeSeason;
  adminUid?: string;
  adminName?: string;
  initialTab?: 'edit' | 'manage' | 'new_season';
  onSeasonUpdated?: () => void;
}

export const SchoolDomeAdminSeasonModal: React.FC<SchoolDomeAdminSeasonModalProps> = ({
  isOpen,
  onClose,
  season,
  adminUid,
  adminName,
  initialTab = 'edit',
  onSeasonUpdated,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'edit' | 'manage' | 'new_season'>(initialTab);

  // Edit Existing Season Form State
  const [editTitle, setEditTitle] = useState(season.title || '');
  const [editSeasonNumber, setEditSeasonNumber] = useState<number>(season.seasonNumber || 1);
  const [editPrizePool, setEditPrizePool] = useState<string | number>(season.prizePool !== undefined ? season.prizePool : 50000);
  const [editCurrency, setEditCurrency] = useState<'NGN' | 'GP'>(season.prizeCurrency || 'GP');
  const [editStatus, setEditStatus] = useState<SchoolDomeSeasonStatus>(season.status || 'active');
  const [editIsRegistrationLocked, setEditIsRegistrationLocked] = useState<boolean>(Boolean(season.isRegistrationLocked));
  const [editDescription, setEditDescription] = useState(season.description || '');
  const [editRules, setEditRules] = useState(
    (season.rules && season.rules.length > 0 ? season.rules : [
      'Registration is completely free and open to all verified scholars before Question #1 begins.',
      'Users cannot participate or register any longer after the first question has been launched.',
      'Question cards are exclusively reserved for Premium and VIP scholars; Free users cannot reply to question cards.',
      'Each scholar receives exactly ONE attempt per live elimination question challenge.',
      'Elimination Criteria: Users are eliminated by: 1) Not answering a particular question before the time expired, 2) Answering wrong.',
      'Submitting the correct answer within the time limit secures survival and advancement to the next question.',
      'The entire GP prize pool is divided equally among the Last Scholars Standing when the season concludes.',
    ]).join('\n')
  );

  // Determine smart default for next season number
  const isFreshUnplayed = (!season.firstQuestionLaunched && (season.currentQuestionNumber || 0) === 0 && (!season.winners || season.winners.length === 0));
  const initialCalculatedNum = isFreshUnplayed ? (season.seasonNumber || 1) : ((season.seasonNumber || 0) + 1);

  // New Season Form State
  const [newSeasonNumber, setNewSeasonNumber] = useState<number>(initialCalculatedNum);
  const [newTitle, setNewTitle] = useState(`Season #${initialCalculatedNum} — School Dome`);
  const [newPrizePool, setNewPrizePool] = useState<string | number>(50000);
  const [newCurrency, setNewCurrency] = useState<'NGN' | 'GP'>('GP');
  const [newDescription, setNewDescription] = useState('');
  const [newRules, setNewRules] = useState(
    '1. Users cannot participate or register any longer after the first question has been launched.\n2. Users are eliminated by not answering a particular question before the time expired.\n3. Users are eliminated by answering wrong.\n4. Answer correctly before time expires to survive each question.\n5. Surviving scholars split the entire prize pool equally at season end.'
  );

  const [isProcessing, setIsProcessing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Synchronize edit fields when modal opens or when switching season ID
  useEffect(() => {
    if (isOpen) {
      setActiveSubTab(initialTab);
      setEditTitle(season.title || '');
      setEditSeasonNumber(season.seasonNumber || 1);
      setEditPrizePool(season.prizePool !== undefined ? season.prizePool : 50000);
      setEditCurrency(season.prizeCurrency || 'GP');
      setEditStatus(season.status || 'active');
      setEditIsRegistrationLocked(Boolean(season.isRegistrationLocked));
      setEditDescription(season.description || '');
      setEditRules(
        (season.rules && season.rules.length > 0 ? season.rules : [
          'Registration is completely free and open to all verified scholars before Question #1 begins.',
          'Users cannot participate or register any longer after the first question has been launched.',
          'Question cards are exclusively reserved for Premium and VIP scholars; Free users cannot reply to question cards.',
          'Each scholar receives exactly ONE attempt per live elimination question challenge.',
          'Elimination Criteria: Users are eliminated by: 1) Not answering a particular question before the time expired, 2) Answering wrong.',
          'Submitting the correct answer within the time limit secures survival and advancement to the next question.',
          'The entire GP prize pool is divided equally among the Last Scholars Standing when the season concludes.',
        ]).join('\n')
      );
      setFeedback(null);
    }
  }, [isOpen, initialTab, season.id]);

  if (!isOpen) return null;

  const handleSaveSeasonEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a season title.' });
      return;
    }
    const numericPrizePool = Math.max(0, Number(editPrizePool) || 0);

    try {
      setIsProcessing(true);
      setFeedback(null);

      const parsedRules = editRules
        .split('\n')
        .map(r => r.trim())
        .filter(Boolean);

      await updateSchoolDomeSeason(season.id, {
        title: editTitle.trim(),
        seasonNumber: Number(editSeasonNumber) || 1,
        prizePool: numericPrizePool,
        prizeCurrency: editCurrency,
        status: editStatus,
        isRegistrationLocked: editIsRegistrationLocked,
        description: editDescription.trim(),
        rules: parsedRules,
      });

      setFeedback({
        type: 'success',
        text: `Season #${editSeasonNumber} details saved successfully! Prize Pool: ${editCurrency === 'NGN' ? '₦' : ''}${numericPrizePool.toLocaleString()} ${editCurrency === 'GP' ? 'GP' : ''}`,
      });

      if (onSeasonUpdated) onSeasonUpdated();
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update season.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEndSeasonAndSplitPrize = async () => {
    const standingCount = (season.activeUserIds && season.activeUserIds.length > 0)
      ? season.activeUserIds.length
      : 0;
    const confirmText = standingCount > 0
      ? `Are you sure you want to end ${season.title}?\n\nThe ${season.prizeCurrency === 'NGN' ? '₦' : ''}${season.prizePool.toLocaleString()} prize pool will be divided EQUALLY among the last scholar(s) standing (${season.prizeCurrency === 'NGN' ? '₦' : ''}${Math.floor(season.prizePool / standingCount).toLocaleString()} each).`
      : `Are you sure you want to end ${season.title}?\n\n0 scholars survived (0 Standing). The prize pool will NOT be distributed to anybody.`;

    if (!window.confirm(confirmText)) return;

    try {
      setIsProcessing(true);
      setFeedback(null);

      const result = await endSchoolDomeSeasonAndDistributePrize(season.id, adminUid, adminName);
      setFeedback({
        type: 'success',
        text: result.winners.length > 0
          ? `Season successfully concluded! ${result.winners.length} winner(s) credited with ${season.prizeCurrency === 'NGN' ? '₦' : ''}${result.prizePerWinner.toLocaleString()} each!`
          : 'Season successfully concluded with 0 survivors. Prize pool was not distributed.',
      });

      if (onSeasonUpdated) onSeasonUpdated();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to finalize season.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartNewSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a season title.' });
      return;
    }
    const numericNewPrize = Math.max(1000, Number(newPrizePool) || 0);
    if (numericNewPrize < 1000) {
      setFeedback({ type: 'error', text: 'Prize pool must be at least 1,000.' });
      return;
    }

    try {
      setIsProcessing(true);
      setFeedback(null);

      await startNewSchoolDomeSeason(
        {
          seasonNumber: Number(newSeasonNumber) || 1,
          title: newTitle.trim(),
          prizePool: numericNewPrize,
          prizeCurrency: newCurrency,
          description: newDescription.trim(),
          rules: newRules
            .split('\n')
            .map(r => r.trim())
            .filter(Boolean),
        },
        adminUid,
        adminName
      );

      setFeedback({
        type: 'success',
        text: `New season "${newTitle}" created with registration open!`,
      });

      if (onSeasonUpdated) onSeasonUpdated();
      setActiveSubTab('manage');
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to start new season.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteAllSeasonsModal = async () => {
    if (!window.confirm('⚠️ DANGER: Delete ALL seasons, wipe past questions and champions, and restart the School Dome Arena completely fresh from Season #1?\n\nThis will open Season #1 with registration open for all scholars.')) {
      return;
    }
    try {
      setIsProcessing(true);
      setFeedback(null);
      await deleteAllSchoolDomeSeasons(adminUid, adminName);
      setFeedback({
        type: 'success',
        text: 'All seasons have been deleted! School Dome has restarted fresh from Season #1 with registration open.',
      });
      if (onSeasonUpdated) onSeasonUpdated();
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Failed to delete all seasons.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const lastStandingCount = season.activeUserIds?.length || 0;
  const currentPrizePerWinner = Math.floor((season.prizePool || 0) / Math.max(1, lastStandingCount));

  return (
    <div className="gbx-modal-backdrop z-50 animate-in fade-in">
      <div className="gbx-modal-panel max-w-xl text-slate-900 dark:text-white">
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 sm:p-5 border-b border-white/10 bg-[#0F2761] text-white shrink-0 gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F5B71A] text-[#0F172A] flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                School Dome Season Control
              </h2>
              <p className="text-[11px] sm:text-xs text-blue-200 truncate">
                Edit active season, launch new seasons, or split prizes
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

        {/* Sub tabs */}
        <div className="px-3.5 sm:px-5 pt-3 shrink-0">
          <div className="gbx-tab-rail">
            <button
              type="button"
              onClick={() => { setActiveSubTab('edit'); setFeedback(null); }}
              className={`flex-1 py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeSubTab === 'edit'
                  ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" />
              <span>Edit Season</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveSubTab('manage'); setFeedback(null); }}
              className={`flex-1 py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeSubTab === 'manage'
                  ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span>Prize &amp; Status</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveSubTab('new_season'); setFeedback(null); }}
              className={`flex-1 py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeSubTab === 'new_season'
                  ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Play className="w-3.5 h-3.5 shrink-0" />
              <span>New Season</span>
            </button>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`mx-3.5 sm:mx-5 mt-3 p-2.5 rounded-xl border text-xs flex items-center gap-2 shrink-0 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Body content scrollable */}
        <div className="overflow-y-auto flex-1">
          {/* TAB 1: EDIT ACTIVE SEASON FORM */}
          {activeSubTab === 'edit' && (
            <form onSubmit={handleSaveSeasonEdits} className="p-3.5 sm:p-5 space-y-3.5">
              <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/40 rounded-xl text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                <Pencil className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#0F2761] dark:text-blue-300">Edit Active Season Settings</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    Modify the title, prize pool, status, registration lock, and rules for Season #{season.seasonNumber}.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="space-y-1 sm:col-span-1">
                  <label className="gbx-label">
                    Season # *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={editSeasonNumber}
                    onChange={e => setEditSeasonNumber(Math.max(1, Number(e.target.value) || 1))}
                    className="gbx-input font-bold tabular-nums"
                  />
                </div>

                <div className="space-y-1 sm:col-span-3">
                  <label className="gbx-label">
                    Season Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={e => setEditTitle(e.target.value)}
                    placeholder="e.g. Season #1 — School Dome"
                    className="gbx-input font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="gbx-label">
                    Prize Pool Amount *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="500"
                    value={editPrizePool}
                    onChange={e => setEditPrizePool(e.target.value)}
                    className="gbx-input font-bold tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="gbx-label">
                    Currency *
                  </label>
                  <select
                    value={editCurrency}
                    onChange={e => setEditCurrency(e.target.value as any)}
                    className="gbx-input"
                  >
                    <option value="GP">GP (Grobaax Points)</option>
                    <option value="NGN">NGN (₦ Nigerian Naira Cash)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="gbx-label">
                    Season Status *
                  </label>
                  <select
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value as any)}
                    className="gbx-input font-semibold"
                  >
                    <option value="active">Active (Competition & Arena Live)</option>
                    <option value="registration_open">Registration Open (Scholars Joining)</option>
                    <option value="ended">Concluded / Inactive (Season Ended)</option>
                    <option value="upcoming">Upcoming (Announced)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="gbx-label">
                    Registration Gate *
                  </label>
                  <select
                    value={editIsRegistrationLocked ? 'locked' : 'open'}
                    onChange={e => setEditIsRegistrationLocked(e.target.value === 'locked')}
                    className="gbx-input font-semibold"
                  >
                    <option value="open">Open (New scholars can register)</option>
                    <option value="locked">Locked (No new registrations allowed)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="gbx-label">
                  Season Description / Theme
                </label>
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  placeholder="Description of this season's arena, objectives, and awards..."
                  className="gbx-input"
                />
              </div>

              <div className="space-y-1">
                <label className="gbx-label">
                  Competition Rules (One rule per line) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={editRules}
                  onChange={e => setEditRules(e.target.value)}
                  placeholder="Enter arena rules, one rule per line"
                  className="gbx-input text-[11px]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-4 py-2 bg-[#0F2761] hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-bold text-xs rounded-xl cursor-pointer transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isProcessing ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: MANAGE & PRIZE SPLIT TAB */}
          {activeSubTab === 'manage' && (
            <div className="p-3.5 sm:p-5 space-y-3.5">
              {/* Status Card */}
              <div className="gbx-card-muted p-3 sm:p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {season.title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      Season #{season.seasonNumber} · Questions Launched: {season.totalQuestionsLaunched || 0}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap shrink-0 ${
                    season.status === 'ended'
                      ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800/50'
                      : season.status === 'active'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50'
                      : 'bg-blue-50 dark:bg-blue-950/30 text-[#0F2761] dark:text-blue-400 border-blue-200 dark:border-blue-800/50'
                  }`}>
                    {season.status === 'ended' ? 'Concluded' : season.status === 'active' ? 'Live' : 'Reg Open'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="p-2.5 bg-white dark:bg-[#0B1324] rounded-xl border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block">Prize Pool</span>
                    <strong className="text-xs sm:text-sm font-bold text-amber-600 dark:text-[#F5B71A] tabular-nums">
                      {season.prizeCurrency === 'NGN' ? '₦' : ''}{season.prizePool.toLocaleString()} {season.prizeCurrency === 'GP' ? 'GP' : ''}
                    </strong>
                  </div>
                  <div className="p-2.5 bg-white dark:bg-[#0B1324] rounded-xl border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block">Registered</span>
                    <strong className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {season.registeredUserIds?.length || 0}
                    </strong>
                  </div>
                  <div className="p-2.5 bg-white dark:bg-[#0B1324] rounded-xl border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block">Standing</span>
                    <strong className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {lastStandingCount}
                    </strong>
                  </div>
                  <div className="p-2.5 bg-white dark:bg-[#0B1324] rounded-xl border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block">Per Winner</span>
                    <strong className="text-xs sm:text-sm font-bold text-[#1D4ED8] dark:text-blue-400 tabular-nums">
                      {season.prizeCurrency === 'NGN' ? '₦' : ''}{currentPrizePerWinner.toLocaleString()}
                    </strong>
                  </div>
                </div>

                {/* Registration status */}
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs pt-0.5">
                  {season.isRegistrationLocked ? (
                    <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-semibold">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Registration is locked (Question #1 launched)</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                      <Unlock className="w-3.5 h-3.5 shrink-0" />
                      <span>Registration is open to all scholars</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Equal Prize Split Action Card */}
              <div className="p-3 sm:p-4 bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/40 rounded-xl space-y-2.5">
                <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-bold text-xs">
                  <Trophy className="w-4 h-4 text-[#F5B71A] shrink-0" />
                  <span>Equal Prize Pool Division</span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Concluding this season splits <strong className="tabular-nums">{season.prizeCurrency === 'NGN' ? '₦' : ''}{season.prizePool.toLocaleString()}</strong> equally among all <strong className="tabular-nums">{lastStandingCount}</strong> surviving scholar(s) immediately.
                </p>

                {season.status !== 'ended' ? (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleEndSeasonAndSplitPrize}
                    className="w-full py-2.5 px-3 bg-[#F5B71A] hover:bg-amber-400 text-[#0F172A] font-bold text-xs rounded-xl cursor-pointer transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <Award className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      Conclude &amp; Split ({season.prizeCurrency === 'NGN' ? '₦' : ''}{currentPrizePerWinner.toLocaleString()} each)
                    </span>
                  </button>
                ) : (
                  <div className="p-2.5 bg-white dark:bg-[#0B1324] rounded-xl text-center text-xs font-semibold text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800">
                    Season concluded — prizes have been distributed.
                  </div>
                )}
              </div>

              {/* Danger Zone: Delete All Seasons & Reset to Season 1 */}
              <div className="p-3 sm:p-4 bg-rose-50 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-800/40 rounded-xl space-y-2">
                <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-bold text-xs">
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Reset Arena to Season 1</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Permanently clear all previous seasons, questions, and contender logs, and restart fresh from Season #1 with registration open.
                </p>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleDeleteAllSeasonsModal}
                  className="w-full py-2 px-3 bg-rose-600/10 hover:bg-rose-600 text-rose-700 hover:text-white dark:text-rose-400 dark:hover:text-white border border-rose-300 dark:border-rose-800/50 hover:border-rose-600 font-bold text-xs rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Delete All Seasons &amp; Reset to Season 1</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: START NEW SEASON FORM */}
          {activeSubTab === 'new_season' && (
            <form onSubmit={handleStartNewSeason} className="p-3.5 sm:p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="space-y-1 sm:col-span-1">
                  <label className="gbx-label">
                    Season # *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={newSeasonNumber}
                    onChange={e => {
                      const num = Math.max(1, Number(e.target.value) || 1);
                      setNewSeasonNumber(num);
                      setNewTitle(`Season #${num} — School Dome`);
                    }}
                    className="gbx-input font-bold tabular-nums"
                  />
                </div>

                <div className="space-y-1 sm:col-span-3">
                  <label className="gbx-label">
                    Season Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={e => setNewTitle(e.target.value)}
                    placeholder="e.g. Season #1 — School Dome"
                    className="gbx-input font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="gbx-label">
                    Prize Pool Amount *
                  </label>
                  <input
                    type="number"
                    required
                    min="1000"
                    step="500"
                    value={newPrizePool}
                    onChange={e => setNewPrizePool(e.target.value)}
                    className="gbx-input font-bold tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="gbx-label">
                    Currency *
                  </label>
                  <select
                    value={newCurrency}
                    onChange={e => setNewCurrency(e.target.value as any)}
                    className="gbx-input"
                  >
                    <option value="GP">GP (Grobaax Points)</option>
                    <option value="NGN">NGN (₦ Nigerian Naira Cash)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="gbx-label">
                  Season Description / Theme
                </label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={e => setNewDescription(e.target.value)}
                  placeholder="Optional description of this season's theme, participating institutions, etc."
                  className="gbx-input"
                />
              </div>

              <div className="space-y-1">
                <label className="gbx-label">
                  Season Rules (One rule per line) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={newRules}
                  onChange={e => setNewRules(e.target.value)}
                  placeholder="Enter rules, one per line"
                  className="gbx-input text-[11px]"
                />
              </div>

              <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/40 rounded-xl text-[11px] sm:text-xs text-[#0F2761] dark:text-blue-300">
                <span className="font-bold">Note:</span> Starting a new season opens registration for all scholars until Question #1 launches.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('manage')}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer transition"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-4 py-2 bg-[#0F2761] hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-bold text-xs rounded-xl cursor-pointer transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 text-[#F5B71A]" />
                  <span>Start &amp; Open Registration</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

