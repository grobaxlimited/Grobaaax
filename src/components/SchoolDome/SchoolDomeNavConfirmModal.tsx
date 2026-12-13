import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, Swords, X } from 'lucide-react';

export interface SchoolDomeNavConfirmModalProps {
  isOpen: boolean;
  mode: 'enter' | 'exit';
  targetTab?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const SchoolDomeNavConfirmModal: React.FC<SchoolDomeNavConfirmModalProps> = ({
  isOpen,
  mode,
  targetTab,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const isEnter = mode === 'enter';
  const isResultsDestination = isEnter && targetTab === 'school_dome_results';

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999999] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="school-dome-confirm-title"
      aria-describedby="school-dome-confirm-desc"
      style={{ isolation: 'isolate' }}
    >
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs transition-opacity"
        onClick={onCancel}
      />

      <div
        id="school-dome-nav-confirm-modal"
        className="gbx-modal-panel relative z-10 w-full max-w-[330px] sm:max-w-sm p-4 sm:p-5 space-y-3.5 animate-in zoom-in-95 duration-150"
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label={isEnter ? 'Cancel' : 'Stay'}
          className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3 pr-6">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isEnter
                ? 'bg-[#0F2761]/10 dark:bg-blue-500/15 border-blue-500/25 text-[#0F2761] dark:text-[#F5B71A]'
                : 'bg-amber-500/12 border-amber-500/25 text-amber-600 dark:text-[#F5B71A]'
            }`}
          >
            {isEnter ? (
              <Swords className="w-5 h-5" />
            ) : (
              <LogOut className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-blue-700 dark:text-blue-400">
              School Dome
            </p>
            <h3
              id="school-dome-confirm-title"
              className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug"
            >
              {isEnter
                ? 'Do you want to enter School Dome?'
                : 'Are you sure you want to leave School Dome?'}
            </h3>
          </div>
        </div>

        <p
          id="school-dome-confirm-desc"
          className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
        >
          {isEnter
            ? isResultsDestination
              ? 'You are about to open the School Dome Champions & Results arena.'
              : 'You are about to enter the live School Dome arena and competition space.'
            : 'You are about to leave the live School Dome arena. You can return anytime.'}
        </p>

        <div className="flex items-center gap-2 pt-1">
          <button
            id="btn-school-dome-confirm-cancel"
            type="button"
            onClick={onCancel}
            className={`flex-1 ${
              isEnter ? 'gbx-btn-secondary' : 'gbx-btn-primary'
            } text-xs py-2`}
          >
            {isEnter ? 'Cancel' : 'Stay'}
          </button>

          <button
            id="btn-school-dome-confirm-proceed"
            type="button"
            onClick={onConfirm}
            className={`flex-1 ${
              isEnter
                ? 'gbx-btn-gold'
                : 'gbx-btn-secondary !text-rose-600 dark:!text-rose-400 hover:!bg-rose-50 dark:hover:!bg-rose-950/30 hover:!border-rose-300 dark:hover:!border-rose-800/60'
            } text-xs py-2`}
          >
            {isEnter ? 'Enter' : 'Leave'}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};
