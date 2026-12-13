import React, { useState, useMemo } from 'react';
import { useApp, sortNotificationsNewestFirst } from '../../context/AppContext';
import { useDevicePlatform } from '../../hooks/useDevicePlatform';
import { WalletButton } from '../Wallet/WalletButton';
import { NotificationBadge } from '../ui/NotificationBadge';
import { NotificationDetailModal } from './NotificationDetailModal';
import { NotificationsModal } from './NotificationsModal';
import { AdvertisementTicker } from '../ui/AdvertisementTicker';
import { PRIMARY_SUPER_ADMIN_UID, NotificationItem } from '../../types';
import { isPrimarySuperAdmin } from '../../lib/adminPermissions';
import { prefetchSchoolBlogHomepage } from '../../lib/schoolBlogService';
import {
  Home,
  Building2,
  Trophy,
  Users,
  ShieldCheck,
  Bell,
  BookOpen,
  Wallet,
  Search,
  Swords,
  Shield,
  Lightbulb,
  Newspaper,
} from 'lucide-react';

interface TopNavigationProps {

  onOpenAdminPanel?: () => void;
}

export const TopNavigation: React.FC<TopNavigationProps> = ({ onOpenAdminPanel }) => {
  const {
    activeTab,
    setActiveTab,
    sectionNotifications,
    adminSectionNotifications,
    clearSectionNotification,
    currentUser,
    firebaseUser,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    openWalletModal,
  } = useApp();

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(null);

  const { isIOS } = useDevicePlatform();

  const isSuperOrAdmin =
    isPrimarySuperAdmin(firebaseUser?.uid, firebaseUser?.email) ||
    isPrimarySuperAdmin(currentUser?.id, currentUser?.email) ||
    firebaseUser?.uid === PRIMARY_SUPER_ADMIN_UID ||
    firebaseUser?.email === 'grobaxycompany@gmail.com' ||
    currentUser?.email === 'grobaxycompany@gmail.com' ||
    firebaseUser?.email === 'grobaxlimited@gmail.com' ||
    currentUser?.email === 'grobaxlimited@gmail.com' ||
    firebaseUser?.email === 'basmock@gmail.com' ||
    currentUser?.email === 'basmock@gmail.com' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'super_admin' ||
    Boolean((currentUser as any)?.managerRole);

  const sortedNotifs = useMemo(() => {
    return sortNotificationsNewestFirst(notifications || []);
  }, [notifications]);

  const unreadCount = sortedNotifs.filter((n) => !n.isRead).length;

  const adminTotalUnread: number = Object.values(adminSectionNotifications || {}).reduce<number>(
    (a, b) => a + Number(b || 0),
    0
  );

  const navItems = [
    { id: 'home', label: 'Home', icon: Home, badgeKey: 'home' },
    { id: 'school_dome', label: 'School Dome', icon: Swords, badgeKey: 'school_dome' },
    { id: 'hints', label: 'Hints', icon: Lightbulb, badgeKey: 'hints' },
    { id: 'school_blog', label: 'School Blog', icon: Newspaper, badgeKey: 'school_blog' },
    { id: 'community', label: 'Community', icon: Users, badgeKey: 'community' },
  ];

  const handleTabClick = (tabId: string) => {
    setActiveTab(tabId as any);
    if (clearSectionNotification) {
      clearSectionNotification(tabId);
      if (tabId === 'school_dome') {
        clearSectionNotification('school_dome');
        clearSectionNotification('school_dome_results');
      }
      if (tabId === 'hints') {
        clearSectionNotification('hints');
      }
      if (tabId === 'school_blog') {
        clearSectionNotification('school_blog');
      }
    }
  };

  const handleMarkAllRead = () => {
    if (markAllNotificationsRead) {
      markAllNotificationsRead();
    } else if (notifications && markNotificationRead) {
      notifications.forEach((n) => {
        if (!n.isRead) markNotificationRead(n.id);
      });
    }
  };

  return (
    <>
      <header
        className="sticky top-0 z-50 w-full bg-white/95 dark:bg-[#050B18]/95 border-b border-slate-200/90 dark:border-slate-800/90 backdrop-blur-xl transition-colors"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-5 lg:px-8">
          {/* Top Header Row */}
          <div className="h-12 sm:h-14 flex items-center justify-between gap-1 sm:gap-3">
            {/* Left Section: On iPhone/iOS, shows Brand Mark. On Android/Desktop, keeps Top Navigation */}
            {isIOS ? (
              <div className="flex items-center gap-2 select-none">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#0F2761] border border-blue-700/40 flex items-center justify-center text-white font-extrabold text-xs sm:text-sm shadow-xs">
                  G
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                    Grobaax
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-600/10 text-blue-700 dark:text-blue-400 border border-blue-600/20 uppercase tracking-wider">
                    Arena
                  </span>
                </div>
              </div>
            ) : (
              <nav className="flex items-center gap-0.5 sm:gap-1 min-w-0">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const badgeCount = (sectionNotifications && sectionNotifications[item.badgeKey]) || 0;

                  return (
                    <button
                      key={item.id}
                      id={`nav-tab-${item.id}`}
                      type="button"
                      onClick={() => handleTabClick(item.id)}
                      onMouseEnter={() => {
                        if (item.id === 'school_blog') {
                          const inst =
                            currentUser?.institution ||
                            currentUser?.institutionName ||
                            currentUser?.academicProfile?.institutionName ||
                            'Ekiti State University, Ado-Ekiti';
                          const cat =
                            currentUser?.institutionCategory ||
                            currentUser?.academicProfile?.institutionCategory ||
                            'University';
                          prefetchSchoolBlogHomepage({
                            institutionKey: inst,
                            institutionCategory: cat,
                            userId: currentUser?.id,
                          });
                        }
                      }}
                      onTouchStart={() => {
                        if (item.id === 'school_blog') {
                          const inst =
                            currentUser?.institution ||
                            currentUser?.institutionName ||
                            currentUser?.academicProfile?.institutionName ||
                            'Ekiti State University, Ado-Ekiti';
                          const cat =
                            currentUser?.institutionCategory ||
                            currentUser?.academicProfile?.institutionCategory ||
                            'University';
                          prefetchSchoolBlogHomepage({
                            institutionKey: inst,
                            institutionCategory: cat,
                            userId: currentUser?.id,
                          });
                        }
                      }}
                      title={item.label}
                      className={`relative w-8 h-8 min-[360px]:w-9 min-[360px]:h-9 md:w-auto md:h-9 md:px-3 rounded-xl transition-all flex items-center gap-1.5 justify-center cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="hidden md:inline text-xs font-semibold">
                        {item.label}
                      </span>

                      {badgeCount > 0 && (
                        <NotificationBadge
                          count={badgeCount}
                          size="xs"
                          className="absolute -top-1 -right-1"
                        />
                      )}

                      {isActive && (
                        <span className="absolute bottom-0.5 left-2 right-2 h-0.5 bg-[#F5B71A] rounded-full" />
                      )}
                    </button>
                  );
                })}
              </nav>
            )}

            {/* Right Controls */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {isSuperOrAdmin && onOpenAdminPanel && (
                <button
                  id="header-open-admin-btn"
                  type="button"
                  onClick={onOpenAdminPanel}
                  title="Open Admin Dashboard"
                  aria-label="Open Admin Dashboard"
                  className="relative h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl bg-[#0F2761] hover:bg-[#163685] text-white font-semibold text-xs flex items-center gap-1 border border-blue-800/40 transition cursor-pointer shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F5B71A]" />
                  {adminTotalUnread > 0 && (
                    <NotificationBadge
                      count={adminTotalUnread}
                      size="xs"
                    />
                  )}
                </button>
              )}

              {/* Notification Bell Button */}
              <button
                type="button"
                id="btn-open-notifications-pop-card"
                onClick={() => setIsNotificationsOpen(true)}
                title="View Notifications"
                aria-label="View Notifications"
                className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition cursor-pointer flex items-center justify-center shrink-0 ${
                  isNotificationsOpen ? 'bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400' : ''
                }`}
              >
                <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-600 text-[9px] font-bold text-white ring-2 ring-white dark:ring-[#050B18] tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <WalletButton className="shrink-0" />
            </div>
          </div>
        </div>

        {/* Integrated Sticky Sponsor Ticker (Excluded from School Dome and School Dome Results) */}
        {activeTab !== 'school_dome' && activeTab !== 'school_dome_results' && (
          <AdvertisementTicker />
        )}

        {/* Notifications Pop-up Modal for all phone screens and desktop */}
        <NotificationsModal
          isOpen={isNotificationsOpen}
          onClose={() => setIsNotificationsOpen(false)}
          notifications={sortedNotifs}
          onSelectNotification={(notif) => {
            setSelectedNotification(notif);
            setIsNotificationsOpen(false);
          }}
          onMarkAllRead={handleMarkAllRead}
          onMarkAsRead={(id) => {
            if (markNotificationRead) markNotificationRead(id);
          }}
        />

        {/* Full Notification Detail Modal */}
        {selectedNotification && (
          <NotificationDetailModal
            notification={selectedNotification}
            onClose={() => setSelectedNotification(null)}
            onMarkAsRead={(id) => markNotificationRead && markNotificationRead(id)}
          />
        )}
      </header>

      {/* iPhone/iOS Dedicated Bottom Navigation - Respects bottom safe-area / home indicator */}
      {isIOS && (
        <nav
          id="ios-bottom-navigation"
          aria-label="iOS Bottom Navigation"
          className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#050B18]/95 border-t border-slate-200/90 dark:border-slate-800/90 shadow-lg backdrop-blur-xl transition-colors select-none"
          style={{
            paddingBottom: 'max(0.4rem, env(safe-area-inset-bottom, 0px))',
            paddingTop: '0.35rem',
          }}
        >
          <div className="max-w-md mx-auto px-2 flex items-center justify-around">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badgeCount = (sectionNotifications && sectionNotifications[item.badgeKey]) || 0;

              return (
                <button
                  key={item.id}
                  id={`nav-tab-${item.id}-ios`}
                  type="button"
                  onClick={() => handleTabClick(item.id)}
                  title={item.label}
                  className={`relative min-w-[48px] py-1 px-1.5 rounded-xl transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer select-none ${
                    isActive
                      ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-semibold tracking-tight text-center leading-tight truncate max-w-[60px]">
                    {item.label}
                  </span>

                  {badgeCount > 0 && (
                    <NotificationBadge
                      count={badgeCount}
                      size="xs"
                      className="absolute -top-1 right-0.5"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
};
