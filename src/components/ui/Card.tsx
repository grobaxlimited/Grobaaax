import React from 'react';

interface CardProps {
  id?: string;
  children: React.ReactNode;
  className?: string;
  glow?: boolean;
  hoverEffect?: boolean;
  onClick?: (e?: any) => void;
}

export const Card: React.FC<CardProps> = ({
  id,
  children,
  className = '',
  glow = false,
  hoverEffect = false,
  onClick,
}) => {
  return (
    <div
      id={id}
      onClick={onClick}
      className={`relative rounded-2xl bg-white dark:bg-[#0B1324] border border-slate-200/90 dark:border-slate-800/90 text-slate-900 dark:text-slate-100 shadow-xs transition-all duration-200 ${
        glow ? 'border-blue-500/40 dark:border-blue-500/40 shadow-sm shadow-blue-900/5' : ''
      } ${
        hoverEffect
          ? 'hover:border-blue-400/70 dark:hover:border-blue-500/50 hover:shadow-md cursor-pointer hover:-translate-y-0.5'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};

