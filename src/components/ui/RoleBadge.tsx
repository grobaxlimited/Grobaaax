import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import { GraduationCap, ShieldCheck, Award, ChevronDown, Check } from 'lucide-react';

export const RoleBadge: React.FC = () => {
  const { role, setRole } = useApp();
  const [isOpen, setIsOpen] = useState(false);

  const roleConfig = {
    student: {
      label: 'Student Contender',
      icon: GraduationCap,
      color: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25',
      badgeBg: 'bg-blue-600',
    },
    representative: {
      label: 'Institutional Rep',
      icon: Award,
      color: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
      badgeBg: 'bg-amber-500',
    },
    admin: {
      label: 'Admin Overseer',
      icon: ShieldCheck,
      color: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25',
      badgeBg: 'bg-rose-600',
    },
  };

  const current = roleConfig[role];
  const IconComponent = current.icon;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${current.color} hover:opacity-90 transition-all cursor-pointer whitespace-nowrap`}
        title="Click to change preview role"
      >
        <IconComponent className="w-3.5 h-3.5" />
        <span>{current.label}</span>
        <ChevronDown className="w-3 h-3 opacity-60 ml-0.5" />
      </button>

      {/* Role Switcher Dropdown */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white dark:bg-[#0B1324] border border-slate-200 dark:border-slate-800 shadow-lg z-50 p-1.5 space-y-1">
            <div className="px-3 py-1.5 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
              Switch Account Role
            </div>

            {(['student', 'representative', 'admin'] as UserRole[]).map(r => {
              const cfg = roleConfig[r];
              const Icon = cfg.icon;
              const isSelected = role === r;

              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRole(r);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    <span className="capitalize">{r} Portal</span>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
