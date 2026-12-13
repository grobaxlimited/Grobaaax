import React from 'react';
import { UserEquippedBadge } from '../../types';
import { Sparkles, Shield, Crown, Award, User } from 'lucide-react';

interface UserBadgeItemProps {
  name: string;
  verified?: boolean;
  isPremium?: boolean;
  isVip?: boolean;
  isExpired?: boolean;
  membershipTier?: string;
  subscriptionExpiry?: string;
  institution?: string;
  department?: string;
  showInstitution?: boolean;
  equippedBadge?: UserEquippedBadge;
  role?: string;
  isStaffOrAdmin?: boolean;
  isCommunityManager?: boolean;
  className?: string;
  badgeClassName?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

/**
 * Twitter / X - style verified blue checkmark icon
 */
export const TwitterVerifiedBadge: React.FC<{ className?: string; title?: string }> = ({
  className = 'w-4 h-4',
  title = 'Verified Grobaax Scholar',
}) => (
  <span className="inline-flex items-center shrink-0" title={title}>
    <svg
      viewBox="0 0 24 24"
      aria-label="Verified account"
      className={`${className} text-[#1d9bf0] fill-[#1d9bf0] drop-shadow-xs`}
    >
      <g>
        <path d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.79-4-4-4-.495 0-.965.084-1.4.238C14.55 2.475 13.18 1.6 11.6 1.6c-1.58 0-2.95.875-3.6 2.148-.435-.154-.905-.238-1.4-.238-2.21 0-4 1.79-4 4 0 .495.084.965.238 1.4C1.575 9.55.7 10.92.7 12.5c0 1.58.875 2.95 2.148 3.6-.154.435-.238.905-.238 1.4 0 2.21 1.79 4 4 4 .495 0 .965-.084 1.4-.238.65 1.273 2.02 2.148 3.6 2.148 1.58 0 2.95-.875 3.6-2.148.435.154.905.238 1.4.238 2.21 0 4-1.79 4-4 0-.495-.084-.965-.238-1.4 1.273-.65 2.148-2.02 2.148-3.6zm-12.83 4.29l-4.22-4.22 1.41-1.41 2.81 2.81 6.54-6.54 1.41 1.41-7.95 7.95z" />
      </g>
    </svg>
  </span>
);

/**
 * Package Badge with sleek VIP / Premium / Free styling
 */
export const PremiumPackageBadge: React.FC<{
  tier?: string;
  isVip?: boolean;
  className?: string;
}> = ({ tier = 'PREMIUM', isVip: explicitVip, className = '' }) => {
  const upper = (tier || '').toUpperCase();
  const isArbiter = upper.includes('ARBITER');
  const isVip = !isArbiter && (explicitVip || upper.includes('VIP') || upper.includes('TITAN') || upper.includes('ANNUAL'));
  const isFree = !isArbiter && !isVip && (upper.includes('FREE') || upper === 'BASIC');
  const isStarter = upper.includes('STARTER');
  const isPro = upper.includes('PRO') || upper.includes('CHAMPION');

  if (isArbiter) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded text-[9.5px] font-bold uppercase tracking-wide bg-[#0F2761] text-[#F5B71A] border border-amber-400/50 whitespace-nowrap leading-tight ${className}`}
        title="Official School Dome Arbiter"
      >
        <Shield className="w-2.5 h-2.5 text-[#F5B71A] shrink-0" />
        <span>Arbiter</span>
      </span>
    );
  }

  if (isVip) {
    return (
      <span
        className={`inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[9.5px] font-bold uppercase tracking-wide bg-amber-400/20 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300 border border-amber-500/30 whitespace-nowrap leading-tight ${className}`}
        title={`Active VIP Scholar Package: ${tier}`}
      >
        <Crown className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400 shrink-0" />
        <span>VIP</span>
      </span>
    );
  }

  if (isFree) {
    return (
      <span
        className={`inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[9.5px] font-semibold uppercase tracking-wide bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap leading-tight ${className}`}
        title="Free Scholar Account"
      >
        <User className="w-2.5 h-2.5 text-slate-500 dark:text-slate-400 shrink-0" />
        <span>Free</span>
      </span>
    );
  }

  const label = isStarter
    ? 'Starter'
    : isPro
    ? 'Pro'
    : 'Premium';

  return (
    <span
      className={`inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[9.5px] font-bold uppercase tracking-wide bg-blue-600/10 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-600/25 whitespace-nowrap leading-tight ${className}`}
      title={`Active Premium Package: ${tier}`}
    >
      <Sparkles className="w-2.5 h-2.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};

/**
 * Universal Scholar Tier Badge identifying Free, Premium, and VIP users
 */
export const ScholarTierBadge = PremiumPackageBadge;

export const UserBadgeItem: React.FC<UserBadgeItemProps> = ({
  name,
  verified = false,
  isPremium = false,
  isVip = false,
  isExpired: isExpiredProp = false,
  membershipTier,
  subscriptionExpiry,
  institution,
  department,
  showInstitution = false,
  equippedBadge,
  role,
  isStaffOrAdmin = false,
  isCommunityManager = false,
  className = '',
  badgeClassName = '',
  size = 'md',
}) => {
  const isCm =
    isCommunityManager ||
    role === 'community_manager' ||
    name.toLowerCase().includes('community manager');

  const isStaff =
    isStaffOrAdmin ||
    role === 'admin' ||
    role === 'super_admin' ||
    name.toLowerCase().includes('admin') ||
    name.toLowerCase().includes('staff');

  const isExpired = Boolean(
    !isStaff &&
    !isCm &&
    (isExpiredProp ||
      (subscriptionExpiry && new Date(subscriptionExpiry).getTime() <= Date.now()))
  );

  const rawTierUpper = (membershipTier || '').toUpperCase();
  const isVipUser =
    !isExpired &&
    !rawTierUpper.includes('FREE') &&
    (Boolean(isVip) ||
      rawTierUpper.includes('VIP') ||
      rawTierUpper.includes('TITAN') ||
      rawTierUpper.includes('ANNUAL'));

  const hasPremium =
    !isExpired &&
    !rawTierUpper.includes('FREE') &&
    (isVipUser ||
      Boolean(isPremium) ||
      Boolean(
        membershipTier &&
        !membershipTier.toLowerCase().includes('free') &&
        membershipTier.trim().length > 0
      ) ||
      isCm ||
      isStaff);

  const textSizeClass =
    size === 'xs'
      ? 'text-[11px] sm:text-xs'
      : size === 'sm'
      ? 'text-xs sm:text-[13px]'
      : size === 'lg'
      ? 'text-sm sm:text-base'
      : 'text-xs sm:text-sm';

  const badgeIconSize = size === 'xs' ? 'w-3 h-3 sm:w-3.5 sm:h-3.5' : size === 'lg' ? 'w-4 h-4 sm:w-[18px] sm:h-[18px]' : 'w-3.5 h-3.5 sm:w-4 sm:h-4';

  // Parse equipped badge robustly whether it is an object or string
  const parsedBadge = React.useMemo(() => {
    if (!equippedBadge) return null;
    if (typeof equippedBadge === 'string') {
      const match = equippedBadge.match(/^(\p{Emoji}|\S+)\s*(.*)$/u);
      if (match && match[2]) {
        return {
          title: match[2].trim(),
          icon: match[1].trim(),
          color: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        };
      }
      return {
        title: equippedBadge,
        icon: '⭐',
        color: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      };
    }
    const title = (equippedBadge as any).title || (equippedBadge as any).name || '';
    const icon = (equippedBadge as any).icon || (equippedBadge as any).image || '⭐';
    const color = (equippedBadge as any).color || 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    if (!title && !icon) return null;
    return { title, icon, color };
  }, [equippedBadge]);

  // If user has not upgraded their plan and is not staff/CM, show name, Free badge, and equipped badge
  if (!hasPremium) {
    return (
      <div className={`inline-flex flex-col min-w-0 ${className}`}>
        <div className="inline-flex items-center gap-1 flex-wrap min-w-0">
          <span className={`font-semibold text-slate-900 dark:text-slate-100 truncate ${textSizeClass}`}>
            {name}
          </span>

          <PremiumPackageBadge tier="FREE SCHOLAR" isVip={false} />

          {parsedBadge && (
            <span
              className={`inline-flex items-center justify-center px-1 py-[1px] text-[10px] leading-tight rounded border shrink-0 ${
                parsedBadge.color
              } ${badgeClassName}`}
              title={`Equipped Honour: ${parsedBadge.title}`}
            >
              <span className="shrink-0">{parsedBadge.icon}</span>
            </span>
          )}
        </div>

        {showInstitution && (institution || department) && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
            {institution || 'Grobaax Scholar'}
            {department ? ` • ${department}` : ''}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`inline-flex flex-col min-w-0 ${className}`}>
      <div className="inline-flex items-center gap-1 flex-wrap min-w-0">
        <span
          className={`font-bold truncate ${
            isCm
              ? 'text-amber-600 dark:text-amber-400'
              : isStaff
              ? 'text-[#0F2761] dark:text-blue-400'
              : isVipUser || hasPremium
              ? 'text-slate-900 dark:text-white'
              : 'text-slate-900 dark:text-slate-100'
          } ${textSizeClass}`}
        >
          {name}
        </span>

        {(verified || hasPremium || isVipUser) && (
          <TwitterVerifiedBadge
            className={badgeIconSize}
            title={isVipUser ? 'VIP Verified Grobaax Scholar' : 'Verified Grobaax Scholar'}
          />
        )}

        <PremiumPackageBadge
          tier={membershipTier || (isVipUser ? 'VIP SCHOLAR' : isStaff || isCm ? 'VIP SCHOLAR' : 'PREMIUM')}
          isVip={isVipUser}
        />

        {parsedBadge && (
          <span
            className={`inline-flex items-center justify-center px-1 py-[1px] text-[10px] leading-tight rounded border shrink-0 ${
              parsedBadge.color
            } ${badgeClassName}`}
            title={`Equipped Honour: ${parsedBadge.title}`}
          >
            <span className="shrink-0">{parsedBadge.icon}</span>
          </span>
        )}

        {isCm ? (
          <span className="px-1.5 py-[1px] rounded text-[9.5px] font-semibold leading-tight bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 inline-flex items-center gap-0.5 whitespace-nowrap">
            <Shield className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
            <span>CM</span>
          </span>
        ) : isStaff ? (
          <span className="px-1.5 py-[1px] rounded text-[9.5px] font-semibold leading-tight bg-[#0F2761] dark:bg-slate-800 text-white border border-blue-800/30 dark:border-slate-700 inline-flex items-center gap-0.5 whitespace-nowrap">
            <span>Staff</span>
          </span>
        ) : null}
      </div>

      {showInstitution && (institution || department) && (
        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
          {institution || 'Grobaax Scholar'}
          {department ? ` • ${department}` : ''}
        </span>
      )}
    </div>
  );
};

