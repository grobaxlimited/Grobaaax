import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Announcement } from '../../types';
import { NotificationBadge } from '../ui/NotificationBadge';
import { MinimartView } from './Minimart/MinimartView';
import { CampusView } from './Campus/CampusView';
import {
  ShoppingBag,
  Megaphone,
  Pin,
  GraduationCap,
} from 'lucide-react';

export const CommunityTab: React.FC = () => {
  const {
    announcements,
    sectionNotifications,
    markSectionAsRead,
    communitySubTab,
    setCommunitySubTab,
  } = useApp();

  // Community sub-tabs: 'minimart' | 'announcements' | 'campus'
  const currentTab = communitySubTab || 'minimart';

  // When sub-tab changes or loads, clear its notification state
  useEffect(() => {
    if (markSectionAsRead) {
      markSectionAsRead(currentTab);
    }
  }, [currentTab, markSectionAsRead]);

  const handleSubTabChange = (tab: 'minimart' | 'announcements' | 'campus') => {
    if (setCommunitySubTab) {
      setCommunitySubTab(tab);
    }
    if (markSectionAsRead) {
      markSectionAsRead(tab);
    }
  };

  const [annCategory, setAnnCategory] = useState<string>('All');
  const [visibleAnnouncementsCount, setVisibleAnnouncementsCount] = useState<number>(8);

  useEffect(() => {
    setVisibleAnnouncementsCount(8);
  }, [annCategory]);

  // Filtered Announcements
  const filteredAnnouncements = (announcements || []).filter(a => {
    if (annCategory !== 'All' && a.category !== annCategory) return false;
    return true;
  });

  return (
    <div className="gbx-page-container py-3 sm:py-5 space-y-3.5 sm:space-y-4">
      {/* Main Tabs Navigation Bar */}
      <div className="gbx-tab-rail">
        <button
          id="community-subtab-minimart"
          type="button"
          onClick={() => handleSubTabChange('minimart')}
          className={`px-3 sm:px-4 py-2 rounded-lg text-[11.5px] sm:text-[13px] font-semibold sm:font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
            currentTab === 'minimart'
              ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>Minimart</span>
          <NotificationBadge count={sectionNotifications?.minimart || 0} />
        </button>

        <button
          id="community-subtab-announcements"
          type="button"
          onClick={() => handleSubTabChange('announcements')}
          className={`px-3 sm:px-4 py-2 rounded-lg text-[11.5px] sm:text-[13px] font-semibold sm:font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
            currentTab === 'announcements'
              ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
          }`}
        >
          <Megaphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>Announcements</span>
          <NotificationBadge count={sectionNotifications?.announcements || 0} />
        </button>

        <button
          id="community-subtab-campus"
          type="button"
          onClick={() => handleSubTabChange('campus')}
          className={`px-3 sm:px-4 py-2 rounded-lg text-[11.5px] sm:text-[13px] font-semibold sm:font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
            currentTab === 'campus'
              ? 'bg-[#0F2761] dark:bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>Campus</span>
          <NotificationBadge count={sectionNotifications?.campus || 0} />
        </button>
      </div>

      {/* TAB: MINIMART */}
      {currentTab === 'minimart' && (
        <div className="animate-in fade-in duration-200">
          <MinimartView />
        </div>
      )}

      {/* TAB: ANNOUNCEMENTS */}
      {currentTab === 'announcements' && (
        <div className="space-y-3 sm:space-y-4 animate-in fade-in duration-200">
          {/* Category Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {(['All', 'Official', 'League Rule', 'Grant Opportunity', 'System Update'] as const).map(
              cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAnnCategory(cat)}
                  className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg border transition-all whitespace-nowrap cursor-pointer shrink-0 ${
                    annCategory === cat
                      ? 'bg-[#0F2761] dark:bg-blue-600 text-white border-[#0F2761] dark:border-blue-600 shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-500/40'
                  }`}
                >
                  {cat === 'All' ? 'All Notices' : cat}
                </button>
              )
            )}
          </div>

          {/* Announcements List */}
          <div className="space-y-2.5 sm:space-y-3.5">
            {filteredAnnouncements.slice(0, visibleAnnouncementsCount).map(ann => (
              <div
                key={ann.id}
                className={`gbx-card p-3.5 sm:p-5 space-y-2 sm:space-y-2.5 ${
                  ann.isPinned
                    ? 'border-[#F5B71A]/70 dark:border-[#F5B71A]/45 bg-amber-50/25 dark:bg-slate-900'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-semibold">
                    {ann.isPinned && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold text-[10px] uppercase tracking-wide">
                        <Pin className="w-2.5 h-2.5 fill-current" />
                        Pinned
                      </span>
                    )}
                    <span className="text-[#0F2761] dark:text-blue-400 font-bold uppercase tracking-wide text-[10.5px]">
                      {ann.category}
                    </span>
                    {ann.priority && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span
                          className={`text-[11px] font-semibold ${
                            ann.priority === 'Urgent' || ann.priority === 'High'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {ann.priority} Priority
                        </span>
                      </>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 tabular-nums">{ann.date}</span>
                </div>

                <h3 className="text-[14px] sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {ann.title}
                </h3>

                <p className="text-[12px] sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {ann.content}
                </p>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                  <img
                    src={ann.authorAvatar}
                    alt={ann.author}
                    loading="lazy"
                    decoding="async"
                    className="w-5 h-5 rounded-full object-cover shrink-0"
                  />
                  <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                    {ann.author} · {ann.authorRole}
                  </span>
                </div>
              </div>
            ))}
            {visibleAnnouncementsCount < filteredAnnouncements.length && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setVisibleAnnouncementsCount((prev) => prev + 8)}
                  className="gbx-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Load More Notices ({filteredAnnouncements.length - visibleAnnouncementsCount} remaining)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: CAMPUS */}
      {currentTab === 'campus' && (
        <div className="animate-in fade-in duration-200">
          <CampusView />
        </div>
      )}
    </div>
  );
};

