import React from 'react';
import { BadgeStoreItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { X, CheckCircle, AlertTriangle, ShieldCheck } from 'lucide-react';

interface BadgePurchaseModalProps {
  badge: BadgeStoreItem | null;
  onClose: () => void;
}

export const BadgePurchaseModal: React.FC<BadgePurchaseModalProps> = ({ badge, onClose }) => {
  const { currentUser, buyBadge, equipBadge } = useApp();

  if (!badge) return null;

  const hasEnoughGp = (typeof currentUser.gpBalance === 'number' ? currentUser.gpBalance : Number(currentUser.gpBalance || 0)) >= badge.gpPrice;
  const isAlreadyPurchased = currentUser.purchasedBadgeIds.includes(badge.id);

  const [errorMessage, setErrorMessage] = React.useState<string>('');
  const [isProcessing, setIsProcessing] = React.useState<boolean>(false);

  const handleBuy = async () => {
    setErrorMessage('');
    if (isAlreadyPurchased) {
      equipBadge(badge.id);
      onClose();
      return;
    }

    setIsProcessing(true);
    try {
      const success = await buyBadge(badge);
      if (success) {
        equipBadge(badge.id);
        onClose();
      } else {
        setErrorMessage('Insufficient GP balance to purchase this badge.');
      }
    } catch {
      setErrorMessage('An unexpected error occurred. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="gbx-modal-backdrop animate-in fade-in duration-200">
      <div className="gbx-modal-panel max-w-sm p-4 sm:p-5 text-center space-y-3.5 sm:space-y-4">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-3.5 sm:right-3.5 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          aria-label="Close badge modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-2xl sm:text-3xl">
          {badge.image}
        </div>

        <div className="space-y-1">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">{badge.name}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{badge.description}</p>
        </div>

        <div className="gbx-card-muted p-3 space-y-1.5 text-xs tabular-nums">
          <div className="flex justify-between text-slate-600 dark:text-slate-400">
            <span>Price</span>
            <span className="font-bold text-amber-600 dark:text-amber-400">{badge.gpPrice} GP</span>
          </div>
          <div className="flex justify-between text-slate-600 dark:text-slate-400">
            <span>Your GP Balance</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">{currentUser.gpBalance} GP</span>
          </div>
        </div>

        {!hasEnoughGp && !isAlreadyPurchased && (
          <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2 text-left">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>You need {badge.gpPrice - currentUser.gpBalance} more GP to acquire this badge.</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2 text-left">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="pt-1 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="gbx-btn-secondary flex-1"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleBuy}
            disabled={(!hasEnoughGp && !isAlreadyPurchased) || isProcessing}
            className="gbx-btn-gold flex-1 disabled:opacity-50"
          >
            {isProcessing ? 'Processing...' : isAlreadyPurchased ? 'Equip Badge' : 'Confirm Purchase'}
          </button>
        </div>
      </div>
    </div>
  );
};
