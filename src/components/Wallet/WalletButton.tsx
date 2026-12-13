import React from 'react';
import { useApp } from '../../context/AppContext';
import { Wallet, Sparkles, Eye, EyeOff } from 'lucide-react';

interface WalletButtonProps {
  className?: string;
  showIcon?: boolean;
}

export const WalletButton: React.FC<WalletButtonProps> = ({ className = '', showIcon = true }) => {
  const { currentUser, setIsWalletModalOpen, isBalanceHidden, toggleBalanceHidden } = useApp();

  const formattedBalance = (
    typeof currentUser.gpBalance === 'number' ? currentUser.gpBalance : Number(currentUser.gpBalance || 0)
  ).toLocaleString();

  return (
    <div className={`inline-flex items-center h-8 sm:h-9 rounded-xl bg-slate-100/90 dark:bg-[#111C33] hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 transition-colors ${className}`}>
      <button
        type="button"
        onClick={() => setIsWalletModalOpen(true)}
        className="inline-flex items-center gap-1 sm:gap-1.5 pl-2 pr-1.5 sm:px-2.5 h-full font-semibold text-xs cursor-pointer group"
        title="View Account, Wallet & GP Balance"
      >
        {showIcon && (
          <Wallet className="w-3.5 h-3.5 text-[#0F2761] dark:text-blue-400 shrink-0" />
        )}
        <span className="font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
          {isBalanceHidden ? '••••' : formattedBalance}
        </span>
        <span className="text-[10px] text-blue-700 dark:text-blue-400 uppercase font-bold tracking-wider inline-flex items-center gap-0.5">
          GP
          <Sparkles className="hidden min-[360px]:inline w-2.5 h-2.5 text-[#F5B71A]" />
        </span>
      </button>

      {/* Quick Privacy Eye Toggle */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleBalanceHidden();
        }}
        className="px-1.5 sm:px-2 h-full border-l border-slate-200/80 dark:border-slate-700/60 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer flex items-center"
        title={isBalanceHidden ? 'Reveal GP Balance' : 'Hide GP Balance (Private Mode)'}
        aria-label="Toggle balance privacy"
      >
        {isBalanceHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
};

