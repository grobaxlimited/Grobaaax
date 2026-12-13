import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { NotificationItem } from '../../types';
import { useApp, formatNotificationTime } from '../../context/AppContext';
import { resolveNotificationKind } from '../../lib/notificationRouting';
import {
  Bell,
  X,
  CheckCheck,
  Check,
  GraduationCap,
  Building2,
  Wallet,
  Gift,
  Trophy,
  Swords,
  BookOpen,
  ShoppingBag,
  Megaphone,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  Smartphone,
  Newspaper,
} from 'lucide-react';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onSelectNotification: (notification: NotificationItem) => void;
  onMarkAllRead: () => void;
  onMarkAsRead: (id: string) => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  onSelectNotification,
  onMarkAllRead,
  onMarkAsRead,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  // Prevent background scrolling while modal is open
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.isRead).length;
  }, [notifications]);

  const displayedNotifications = useMemo(() => {
    if (filter === 'unread') {
      return notifications.filter((n) => !n.isRead);
    }
    return notifications;
  }, [notifications, filter]);

  if (!isOpen) return null;

  const getNotifIcon = (notif: NotificationItem) => {
    const kind = resolveNotificationKind(notif);
    switch (kind) {
      case 'school_blog':
        return <Newspaper className="w-4 h-4 text-blue-500 dark:text-blue-400" />;
      case 'campus':
        return <GraduationCap className="w-4 h-4 text-blue-500 dark:text-blue-400" />;
      case 'league':
        return <Building2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />;
      case 'wallet':
        return <Wallet className="w-4 h-4 text-amber-500 dark:text-amber-400" />;
      case 'reward':
        return <Gift className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />;
      case 'gus':
        return <Trophy className="w-4 h-4 text-amber-500 dark:text-amber-400" />;
      case 'dome':
        return <Swords className="w-4 h-4 text-blue-500 dark:text-blue-400" />;
      case 'academic_library':
        return <BookOpen className="w-4 h-4 text-teal-500 dark:text-teal-400" />;
      case 'vtu':
        return <Smartphone className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />;
      case 'minimart':
        return <ShoppingBag className="w-4 h-4 text-purple-500 dark:text-purple-400" />;
      case 'announcement':
        return <Megaphone className="w-4 h-4 text-blue-500 dark:text-blue-400" />;
      case 'hints':
        return <Lightbulb className="w-4 h-4 text-amber-500 dark:text-amber-400" />;
      case 'system':
        return <ShieldCheck className="w-4 h-4 text-blue-500 dark:text-blue-400" />;
      default:
        return <Sparkles className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />;
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-4 gbx-modal-backdrop animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-modal-title"
    >
      <div
        className="relative w-full max-w-lg bg-white dark:bg-[#0B1324] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] sm:max-h-[84vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2.5 shrink-0 bg-slate-50/70 dark:bg-[#081020]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-600/10 dark:bg-blue-500/15 border border-blue-600/20 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3
                  id="notifications-modal-title"
                  className="font-bold text-sm sm:text-base text-slate-900 dark:text-white tracking-tight"
                >
                  Notifications
                </h3>
                {unreadCount > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[10px] font-bold border border-rose-500/20 tabular-nums whitespace-nowrap">
                    {unreadCount} new
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold border border-emerald-500/20 whitespace-nowrap">
                    All read
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Rewards, School Dome rounds & community alerts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-2.5 py-1.5 text-xs text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 font-semibold rounded-lg flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                title="Mark all notifications as read"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span className="hidden min-[360px]:inline">Read all</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              aria-label="Close notifications pop-up"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="px-4 py-2 bg-slate-50/50 dark:bg-[#081020]/60 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
          <div className="gbx-tab-rail">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold text-center transition cursor-pointer tabular-nums ${
                filter === 'all'
                  ? 'bg-white dark:bg-[#0F2761] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold text-center transition cursor-pointer flex items-center justify-center gap-1.5 ${
                filter === 'unread'
                  ? 'bg-white dark:bg-[#0F2761] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                    filter === 'unread'
                      ? 'bg-rose-600 text-white'
                      : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Notifications Scroll List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
          {displayedNotifications && displayedNotifications.length > 0 ? (
            displayedNotifications.map((notif) => {
              const isRead = Boolean(notif.isRead);
              return (
                <div
                  key={notif.id}
                  onClick={() => {
                    onMarkAsRead(notif.id);
                    onSelectNotification(notif);
                  }}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 active:scale-[0.99] ${
                    !isRead
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/70 hover:border-blue-400 dark:hover:border-blue-600'
                      : 'bg-white dark:bg-[#111C33]/50 border-slate-200/80 dark:border-slate-800 opacity-85 hover:opacity-100 hover:bg-slate-50 dark:hover:bg-[#111C33]'
                  }`}
                >
                  <div
                    className={`p-2 rounded-xl shrink-0 border ${
                      !isRead
                        ? 'bg-blue-100/80 dark:bg-blue-900/40 border-blue-200 dark:border-blue-700/50'
                        : 'bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/60'
                    }`}
                  >
                    {getNotifIcon(notif)}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {!isRead && (
                          <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
                        )}
                        <h4
                          className={`text-xs sm:text-[13px] truncate ${
                            !isRead
                              ? 'font-bold text-slate-900 dark:text-white'
                              : 'font-semibold text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {notif.title}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!isRead ? (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#0F2761] dark:bg-blue-600 text-white">
                            New
                          </span>
                        ) : (
                          <span className="flex items-center gap-0.5 text-[10.5px] text-slate-400 dark:text-slate-500 font-medium">
                            <Check className="w-3 h-3 text-emerald-500" /> Read
                          </span>
                        )}
                      </div>
                    </div>

                    <p
                      className={`text-xs leading-relaxed line-clamp-2 ${
                        !isRead
                          ? 'text-slate-700 dark:text-slate-200'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {notif.message}
                    </p>

                    <div className="flex items-center justify-between pt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                      <span className="font-medium tabular-nums">
                        {formatNotificationTime(notif)}
                      </span>

                      <div className="flex items-center gap-1.5 min-w-0">
                        {(notif.senderInstitution || notif.senderDepartment) && (
                          <div className="flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 font-medium truncate max-w-[150px] sm:max-w-[190px]">
                            <GraduationCap className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {[
                                notif.senderInstitution,
                                notif.senderFaculty,
                                notif.senderDepartment,
                              ]
                                .filter(Boolean)
                                .join(' • ')}
                            </span>
                          </div>
                        )}
                        <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          ) : filter === 'unread' ? (
            <div className="p-8 text-center text-xs text-slate-400 space-y-2">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center border border-emerald-500/20">
                <CheckCheck className="w-5 h-5" />
              </div>
              <p className="font-bold text-sm text-slate-700 dark:text-slate-200">
                All caught up!
              </p>
              <p className="text-xs text-slate-500">
                You have no unread notifications at this time.
              </p>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400 space-y-2">
              <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center border border-slate-200 dark:border-slate-700">
                <Bell className="w-5 h-5" />
              </div>
              <p className="font-bold text-sm text-slate-700 dark:text-slate-200">
                No notifications yet
              </p>
              <p className="text-xs text-slate-500">
                System updates, School Dome alerts, and match notifications will appear here.
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-2.5 sm:px-5 sm:py-3 bg-slate-50 dark:bg-[#081020] border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
            {displayedNotifications.length} notification{displayedNotifications.length === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition cursor-pointer"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs rounded-lg transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
