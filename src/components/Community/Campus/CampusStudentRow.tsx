import React, { useState } from 'react';
import { CampusStudentCard } from '../../../types';
import {
  MessageSquare,
  Clock,
  Check,
  X,
  ExternalLink,
  Crown,
  Gem,
  Loader2,
  User,
  BadgeCheck,
  UserPlus,
  UserCheck,
} from 'lucide-react';

interface CampusStudentRowProps {
  student: CampusStudentCard;
  onSendRequest: (student: CampusStudentCard) => Promise<void>;
  onAcceptRequest: (requestId: string, student: CampusStudentCard) => Promise<void>;
  onRejectRequest: (requestId: string, student: CampusStudentCard) => Promise<void>;
  onOpenWhatsApp: (student: CampusStudentCard) => Promise<void>;
  onToggleFollow?: (student: CampusStudentCard) => Promise<void>;
  onViewProfile?: (student: CampusStudentCard) => void;
}

export const CampusStudentRow: React.FC<CampusStudentRowProps> = ({
  student,
  onSendRequest,
  onAcceptRequest,
  onRejectRequest,
  onOpenWhatsApp,
  onToggleFollow,
  onViewProfile,
}) => {
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [isFollowLoading, setIsFollowLoading] = useState(false);

  // 1. Profile Picture helper
  const avatarUrl =
    student.avatar ||
    `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(student.name || student.id)}`;

  // Determine if scholar qualifies for Blue Verified Check Badge
  const showBlueBadge =
    student.hasBlueBadge ||
    student.isVerified ||
    student.tier === 'premium' ||
    student.tier === 'vip';

  const handleSend = async () => {
    setIsActionLoading(true);
    try {
      await onSendRequest(student);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleAccept = async () => {
    if (!student.requestId) return;
    setIsActionLoading(true);
    try {
      await onAcceptRequest(student.requestId, student);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!student.requestId) return;
    setIsActionLoading(true);
    try {
      await onRejectRequest(student.requestId, student);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleChat = async () => {
    setIsActionLoading(true);
    try {
      await onOpenWhatsApp(student);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!onToggleFollow || student.connectionStatus === 'self') return;
    setIsFollowLoading(true);
    try {
      await onToggleFollow(student);
    } finally {
      setIsFollowLoading(false);
    }
  };

  return (
    <div
      id={`campus-student-row-${student.id}`}
      className="gbx-card flex flex-col sm:flex-row sm:items-center justify-between p-3 sm:p-4 hover:border-blue-500/35 transition-all gap-2.5 sm:gap-4"
    >
      {/* LEFT BLOCK */}
      <div
        className={`flex items-start sm:items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 ${
          onViewProfile ? 'cursor-pointer' : ''
        }`}
        onClick={() => onViewProfile && onViewProfile(student)}
        title={onViewProfile ? 'View student profile & skills' : undefined}
      >
        <div className="relative shrink-0">
          <img
            src={avatarUrl}
            alt={student.name}
            loading="lazy"
            decoding="async"
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(student.id)}`;
            }}
          />
          <span
            className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900"
            title="Active Scholar"
            aria-label="Presence indicator"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center flex-wrap gap-1.5 min-w-0">
            <span className="font-bold text-[13px] sm:text-sm text-slate-900 dark:text-slate-100 truncate max-w-[165px] sm:max-w-[240px]">
              {student.name}
            </span>
            {showBlueBadge && (
              <span title="Verified Scholar (Blue Badge)" className="inline-flex shrink-0">
                <BadgeCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-500 fill-blue-500/20 shrink-0" />
              </span>
            )}

            {student.tier === 'vip' && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[9.5px] font-bold uppercase tracking-wide bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 shrink-0">
                <Crown className="w-2.5 h-2.5 text-amber-500" />
                <span>VIP</span>
              </span>
            )}

            {student.tier === 'premium' && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[9.5px] font-bold uppercase tracking-wide bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 shrink-0">
                <Gem className="w-2.5 h-2.5 text-blue-500" />
                <span>Pro</span>
              </span>
            )}

            {(student as any).equippedBadge && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded text-[9.5px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 shrink-0"
                title={`Equipped Honour: ${typeof (student as any).equippedBadge === 'string' ? (student as any).equippedBadge : (((student as any).equippedBadge as any).title || ((student as any).equippedBadge as any).name)}`}
              >
                <span>{typeof (student as any).equippedBadge === 'string' ? (student as any).equippedBadge.split(' ')[0] : (((student as any).equippedBadge as any).icon || '⭐')}</span>
                <span className="max-w-[90px] truncate">{typeof (student as any).equippedBadge === 'string' ? (student as any).equippedBadge.replace(/^\S+\s*/, '') : (((student as any).equippedBadge as any).title || ((student as any).equippedBadge as any).name)}</span>
              </span>
            )}
          </div>

          {/* Follower Count & Skills */}
          <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-semibold">
              {Number(student.followersCount || 0).toLocaleString()}{' '}
              {Number(student.followersCount || 0) === 1 ? 'Follower' : 'Followers'}
            </span>
            {Array.isArray(student.skills) && student.skills.length > 0 && (
              <span className="font-medium text-blue-600 dark:text-blue-400 truncate">
                · {student.skills.slice(0, 3).join(' · ')}
                {student.skills.length > 3 ? ` (+${student.skills.length - 3})` : ''}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT BLOCK: [FOLLOW TOGGLE + CHAT ACTION BUTTON] */}
      <div className="shrink-0 flex items-center gap-1.5 flex-wrap justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800/70">
        {student.connectionStatus !== 'self' && onToggleFollow && (
          <button
            id={`campus-follow-btn-${student.id}`}
            type="button"
            onClick={handleFollowToggle}
            disabled={isFollowLoading}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
              student.isFollowing
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300'
                : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90'
            }`}
          >
            {isFollowLoading ? (
              <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin" />
            ) : student.isFollowing ? (
              <UserCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            ) : (
              <UserPlus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            )}
            <span>{student.isFollowing ? 'Following' : 'Follow'}</span>
          </button>
        )}

        {student.connectionStatus === 'self' && (
          <span className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px] sm:text-xs font-semibold border border-slate-200 dark:border-slate-700 flex items-center gap-1">
            <User className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>You</span>
          </span>
        )}

        {student.connectionStatus === 'none' && (
          <button
            id={`campus-chat-req-btn-${student.id}`}
            type="button"
            onClick={handleSend}
            disabled={isActionLoading}
            className="gbx-btn-primary px-3 py-1.5 text-[11px] sm:text-xs cursor-pointer disabled:opacity-50"
          >
            {isActionLoading ? (
              <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin" />
            ) : (
              <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            )}
            <span>Chat Request</span>
          </button>
        )}

        {student.connectionStatus === 'pending_sent' && (
          <button
            disabled
            className="px-3 py-1.5 rounded-lg bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/25 text-[11px] sm:text-xs font-semibold flex items-center gap-1 cursor-not-allowed opacity-90"
          >
            <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>Pending</span>
          </button>
        )}

        {student.connectionStatus === 'pending_received' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleAccept}
              disabled={isActionLoading}
              title="Accept Request"
              className="gbx-btn-primary px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs cursor-pointer disabled:opacity-50"
            >
              {isActionLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>Accept</span>
            </button>
            <button
              type="button"
              onClick={handleReject}
              disabled={isActionLoading}
              title="Decline Request"
              className="gbx-btn-secondary px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs cursor-pointer disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5" />
              <span>Decline</span>
            </button>
          </div>
        )}

        {student.connectionStatus === 'accepted' && (
          <button
            id={`campus-chat-whatsapp-btn-${student.id}`}
            type="button"
            onClick={handleChat}
            disabled={isActionLoading}
            className="gbx-btn-primary px-3 py-1.5 text-[11px] sm:text-xs cursor-pointer disabled:opacity-50"
          >
            {isActionLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ExternalLink className="w-3.5 h-3.5" />
            )}
            <span>Chat</span>
          </button>
        )}

        {student.connectionStatus === 'rejected' && (
          <button
            type="button"
            onClick={handleSend}
            disabled={isActionLoading}
            className="gbx-btn-secondary px-3 py-1.5 text-[11px] sm:text-xs cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chat Request</span>
          </button>
        )}
      </div>
    </div>
  );
};
