import React from 'react';

interface NotificationBadgeProps {
  count: number;
  className?: string;
  max?: number;
  variant?: 'badge' | 'dot';
  size?: 'xs' | 'sm' | 'md';
}

export const NotificationBadge: React.FC<NotificationBadgeProps> = ({
  count,
  className = '',
  max = 99,
  variant = 'badge',
  size = 'sm',
}) => {
  if (count <= 0) return null;

  if (variant === 'dot') {
    return (
      <span
        aria-label="New notifications"
        className={`inline-block w-2 h-2 rounded-full bg-rose-600 dark:bg-rose-500 ring-2 ring-white dark:ring-[#050B18] ${className}`}
      />
    );
  }

  const displayCount = count > max ? `${max}+` : count;

  const sizeClasses =
    size === 'xs'
      ? 'min-w-[15px] h-3.5 text-[9px] px-1'
      : size === 'md'
      ? 'min-w-[20px] h-5 text-[11px] px-1.5'
      : 'min-w-[17px] h-4 text-[10px] px-1';

  return (
    <span
      className={`inline-flex items-center justify-center font-bold tabular-nums rounded-full bg-rose-600 dark:bg-rose-500 text-white shadow-xs border border-white dark:border-[#050B18] leading-none shrink-0 select-none ${sizeClasses} ${className}`}
    >
      {displayCount}
    </span>
  );
};

