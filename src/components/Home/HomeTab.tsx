import React, { useState, useEffect, useLayoutEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { EventDetailsModal } from './EventDetailsModal';
import { WelcomeVideoModal } from './WelcomeVideoModal';
import {
  PlatformEventItem,
  PLATFORM_EVENT_CATEGORIES,
  OFFICIAL_EVENT_HOST,
} from '../../types';
import { resolveEventChannel } from '../../utils/eventNavigation';
import { prefetchSchoolBlogHomepage } from '../../lib/schoolBlogService';
import {
  Trophy,
  ShieldCheck,
  Calendar,
  ArrowRight,
  ShoppingBag,
  GraduationCap,
  Lightbulb,
  Play,
  Wallet,
  Newspaper,
  Clock,
} from 'lucide-react';

export const HomeTab: React.FC = () => {
  const {
    currentUser,
    setActiveTab,
    events: contextEvents,
    markSectionAsRead,
    navigateToCommunitySubTab,
    navigateToEventChannel,
    openWalletModal,
    systemSettings,
  } = useApp();

  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [selectedEventForDetails, setSelectedEventForDetails] = useState<PlatformEventItem | null>(null);
  const [eventCategoryFilter, setEventCategoryFilter] = useState<string>('All');
  const EVENTS_PER_PAGE = 5;
  const [visibleEventsCount, setVisibleEventsCount] = useState<number>(EVENTS_PER_PAGE);
  const [heroImageError, setHeroImageError] = useState(false);
  const [failedEventImages, setFailedEventImages] = useState<Record<string, boolean>>({});

  // Always land fresh at the very top of HomeTab so the Welcome to Grobaax banner is visible first
  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const scrollTopNow = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    scrollTopNow();
    const rafId = window.requestAnimationFrame(scrollTopNow);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Clear home notification badge when user views Home tab
  useEffect(() => {
    if (markSectionAsRead) {
      markSectionAsRead('home');
    }
  }, [markSectionAsRead]);

  const platformEvents = (contextEvents as any as PlatformEventItem[]) || [];
  const sourceEvents = platformEvents.length > 0 ? platformEvents : (contextEvents as any) || [];
  const publishedEvents = sourceEvents.filter((ev: PlatformEventItem) => {
    if (!ev.status) return true;
    const s = String(ev.status).toLowerCase();
    return s === 'published' || s === 'active';
  });

  const filteredEvents = publishedEvents.filter((ev: PlatformEventItem) => {
    if (eventCategoryFilter === 'All') return true;
    return ev.category === eventCategoryFilter;
  });

  // Default featured event displayed when no published event matches
  const fallbackEvent: PlatformEventItem = {
    id: 'school-dome-s1-featured',
    title: 'School Dome Season 1',
    category: 'school_dome',
    host: 'Global Academic Directorate',
    startDate: '2026-11-07',
    endDate: '2026-12-06',
    date: '2026-11-07 to 2026-12-06',
    time: '5:00PM',
    eventTime: '5:00PM',
    prizeReward: '50,000 GP Prize Pool',
    status: 'Published',
    imageUrl: '/images/campus_stadium_banner.jpg',
    description:
      'Survive rapid elimination rounds to earn academic glory and your equal share of the grand GP prize pool.',
    audience: 'all_users',
  };

  const displayEvents =
    filteredEvents.length > 0
      ? filteredEvents
      : eventCategoryFilter === 'All' || eventCategoryFilter === 'school_dome'
        ? [fallbackEvent]
        : [];

  const triggerSchoolBlogPrefetch = () => {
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
  };

  return (
    <div
      id="grobax-home-tab"
      className="pb-24 pt-3 sm:pt-5 space-y-5 sm:space-y-7 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 font-sans antialiased"
    >
      {/* ======================================================== */}
      {/* 1. EDITORIAL COLLEGIATE HERO BANNER */}
      {/* ======================================================== */}
      <section
        id="home-welcome-hero-banner"
        className="relative overflow-hidden rounded-[24px] sm:rounded-[28px] bg-gradient-to-br from-[#09183B] via-[#0F2761] to-[#163A8A] text-white px-6 py-7 sm:px-9 sm:py-9 md:px-11 md:py-10 border border-[#24489B]/55 shadow-[0_24px_60px_-18px_rgba(9,24,59,0.45)]"
      >
        {/* Subtle radial architectural lighting */}
        <div
          aria-hidden="true"
          className="absolute -top-28 -right-20 w-[26rem] h-[26rem] rounded-full bg-[radial-gradient(circle,rgba(245,183,26,0.16)_0%,rgba(245,183,26,0)_70%)] pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 left-1/4 w-[24rem] h-[24rem] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.14)_0%,rgba(56,189,248,0)_70%)] pointer-events-none"
        />

        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-7 sm:gap-10">
          {/* Left Editorial Copy & Single Decisive CTA */}
          <div className="flex-1 w-full text-left space-y-3 sm:space-y-3.5">
            <div className="space-y-1">
              <p className="text-sm sm:text-base font-medium text-blue-200/90 tracking-wide">
                Welcome to
              </p>
              <h1 className="text-[2.75rem] sm:text-5xl md:text-[3.5rem] font-extrabold tracking-[-0.03em] text-white leading-[1.02]">
                Groba<span className="text-[#F5B71A]">ax</span>
              </h1>
            </div>

            <p className="font-editorial-serif italic text-base sm:text-lg text-amber-200/95 tracking-wide">
              Learn • Compete • Win
            </p>

            <p className="text-sm sm:text-[15px] text-blue-100/85 max-w-lg leading-relaxed font-normal">
              Represent your school, showcase your knowledge and earn GP rewards!
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('school_dome')}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-[#F5B71A] hover:bg-[#FFC93C] active:scale-[0.98] text-[#09183B] font-bold text-sm shadow-[0_10px_28px_-8px_rgba(245,183,26,0.55)] transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>Explore Competitions</span>
                <ArrowRight className="w-4 h-4 stroke-[2.25] shrink-0" />
              </button>
            </div>
          </div>

          {/* Right Framed Trophy Visual */}
          <div className="relative w-48 sm:w-56 md:w-64 lg:w-[272px] aspect-square shrink-0">
            <div className="w-full h-full rounded-2xl overflow-hidden bg-[#071330] border border-white/15 shadow-[0_24px_48px_-14px_rgba(2,8,28,0.7)] ring-1 ring-inset ring-white/10 flex items-center justify-center">
              {!heroImageError ? (
                <img
                  src="/images/home_hero_trophy.jpg"
                  alt="Grobaax Academic Championship Trophy"
                  decoding="async"
                  className="w-full h-full object-cover"
                  onError={() => setHeroImageError(true)}
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2.5 p-6 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-[#F5B71A]/15 border border-[#F5B71A]/35 flex items-center justify-center text-[#F5B71A]">
                    <Trophy className="w-8 h-8" />
                  </div>
                  <span className="text-xs font-semibold text-blue-100/80">
                    Grobaax Championship
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 2. THREE QUICK ACTION CARDS */}
      {/* ======================================================== */}
      <section id="home-quick-action-cards" className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {/* Card 1: School Dome Season 1 */}
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200/85 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-[0_12px_30px_-14px_rgba(15,23,42,0.12)] dark:hover:shadow-black/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-4 group">
          <div className="flex flex-row sm:flex-col items-center sm:items-start gap-3.5 sm:gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                School Dome Season 1
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                Watch this Guide
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsVideoModalOpen(true)}
            className="sm:w-full px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-blue-50/90 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/70 border border-blue-200/80 dark:border-blue-800/70 text-blue-800 dark:text-blue-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <Play className="w-3 h-3 fill-current shrink-0" />
            <span>Watch Video</span>
          </button>
        </div>

        {/* Card 2: Championship */}
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200/85 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-[0_12px_30px_-14px_rgba(15,23,42,0.12)] dark:hover:shadow-black/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-4 group">
          <div className="flex flex-row sm:flex-col items-center sm:items-start gap-3.5 sm:gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                Championship
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed tabular-nums">
                Saturday &amp; Sunday • 5:00 PM
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('school_dome')}
            className="sm:w-full px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#0F2761] hover:bg-[#163A8A] dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <span>Enter School Dome</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>

        {/* Card 3: 24/7 Redemption */}
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200/85 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-[0_12px_30px_-14px_rgba(15,23,42,0.12)] dark:hover:shadow-black/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-4 group">
          <div className="flex flex-row sm:flex-col items-center sm:items-start gap-3.5 sm:gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                24/7 Redemption
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                Instant top-up &amp; more...
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openWalletModal('airtime_data')}
            className="sm:w-full px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-emerald-50/90 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <span>Redeem Now</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 3. CAMPUS ECOSYSTEM FEATURE GRID */}
      {/* ======================================================== */}
      <section id="home-feature-cards" className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
        {/* Card A: Mini Mart & Skills */}
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-[0_14px_34px_-14px_rgba(15,23,42,0.12)] dark:hover:shadow-black/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 flex flex-col justify-between gap-5 group">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/75 dark:border-amber-800/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-700 dark:text-amber-400">
                Market
              </p>
              <h3 className="text-base sm:text-[17px] font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
                Mini Mart &amp; Skills
              </h3>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Buy, sell campus essentials, textbooks, gadgets, and list student freelance services safely in your institution.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigateToCommunitySubTab('minimart')}
              className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-semibold text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Explore Mini Mart</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Card B: Campus */}
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-[0_14px_34px_-14px_rgba(15,23,42,0.12)] dark:hover:shadow-black/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 flex flex-col justify-between gap-5 group">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-violet-50 dark:bg-violet-950/50 border border-violet-200/75 dark:border-violet-800/60 text-violet-700 dark:text-violet-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-violet-700 dark:text-violet-400">
                Scholars
              </p>
              <h3 className="text-base sm:text-[17px] font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
                Campus
              </h3>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Connect with verified students across institutions on WhatsApp, discover skilled scholars, and follow official School Blogs.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigateToCommunitySubTab('campus')}
              className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-semibold text-violet-800 dark:text-violet-300 hover:text-violet-950 dark:hover:text-violet-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Explore Campus</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Card C: Hints */}
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-[0_14px_34px_-14px_rgba(15,23,42,0.12)] dark:hover:shadow-black/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 flex flex-col justify-between gap-5 group">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200/75 dark:border-teal-800/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <Lightbulb className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-700 dark:text-teal-400">
                Strategy
              </p>
              <h3 className="text-base sm:text-[17px] font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
                Hints
              </h3>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Access official competition hints, syllabus breakdowns, and tactical question clues for School Dome Arena.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveTab('hints')}
              className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-semibold text-teal-800 dark:text-teal-300 hover:text-teal-950 dark:hover:text-teal-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Explore Hints</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Card D: School Blog */}
        <div
          id="home-school-blog-card"
          className="bg-white dark:bg-slate-900/90 border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-[0_14px_34px_-14px_rgba(15,23,42,0.12)] dark:hover:shadow-black/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 flex flex-col justify-between gap-5 group"
        >
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200/75 dark:border-sky-800/60 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <Newspaper className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-sky-700 dark:text-sky-400">
                Newsroom
              </p>
              <h3 className="text-base sm:text-[17px] font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
                School Blog
              </h3>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Read verified campus news, academic updates, and student journalism from your institution—or publish articles and earn GP rewards.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveTab('school_blog')}
              onMouseEnter={triggerSchoolBlogPrefetch}
              onTouchStart={triggerSchoolBlogPrefetch}
              className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-semibold text-sky-800 dark:text-sky-300 hover:text-sky-950 dark:hover:text-sky-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Read School Blog</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 shrink-0" />
            </button>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 4. OFFICIAL CAMPUS EVENTS SECTION */}
      {/* ======================================================== */}
      <section
        id="admin-created-events-section"
        className="bg-slate-50/85 dark:bg-slate-900/55 border border-slate-200/90 dark:border-slate-800/90 rounded-[24px] sm:rounded-[28px] p-4 sm:p-6 md:p-7 space-y-5"
      >
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#0F2761] dark:bg-[#F5B71A] text-white dark:text-[#09183B] flex items-center justify-center shrink-0 shadow-xs">
              <Calendar className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Official Campus Events
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 mt-0.5">
                Official tournaments, academic olympiads &amp; verified campus competitions
              </p>
            </div>
          </div>

          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
            Live Schedule · {displayEvents.length} {displayEvents.length === 1 ? 'Event' : 'Events'}
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-950/80 border border-slate-200/85 dark:border-slate-800 overflow-x-auto max-w-full no-scrollbar">
            <button
              type="button"
              onClick={() => {
                setEventCategoryFilter('All');
                setVisibleEventsCount(EVENTS_PER_PAGE);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                eventCategoryFilter === 'All'
                  ? 'bg-[#0F2761] text-white dark:bg-[#F5B71A] dark:text-[#09183B] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
              }`}
            >
              All Events
            </button>
            {PLATFORM_EVENT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setEventCategoryFilter(cat.id);
                  setVisibleEventsCount(EVENTS_PER_PAGE);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  eventCategoryFilter === cat.id
                    ? 'bg-[#0F2761] text-white dark:bg-[#F5B71A] dark:text-[#09183B] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Events List */}
        <div className="space-y-4">
          {displayEvents.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
              No campus events found under this category right now.
            </div>
          ) : (
            displayEvents.slice(0, visibleEventsCount).map((ev: PlatformEventItem) => {
              const catObj = PLATFORM_EVENT_CATEGORIES.find((c) => c.id === ev.category);
              const catLabel = catObj?.shortLabel || catObj?.label || ev.category || 'School Dome';
              const hasPrize = Boolean(
                ev.prizeReward && ev.prizeReward.trim() !== '' && ev.prizeReward.trim() !== '0'
              );
              const channelInfo = resolveEventChannel(ev);
              const imgFailed = Boolean(failedEventImages[ev.id]);
              const resolvedImageSrc =
                !imgFailed && (ev.imageUrl || ev.image)
                  ? ev.imageUrl || ev.image
                  : '/images/campus_stadium_banner.jpg';

              return (
                <div
                  key={ev.id}
                  id={`home-event-card-${ev.id}`}
                  onClick={() => {
                    if (navigateToEventChannel) {
                      navigateToEventChannel(ev);
                    }
                  }}
                  className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_34px_-12px_rgba(15,23,42,0.12)] dark:hover:shadow-black/50 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 cursor-pointer flex flex-col md:flex-row group"
                >
                  {/* Left: Stadium Image Banner */}
                  <div className="relative md:w-5/12 lg:w-[38%] h-48 md:h-auto md:min-h-[220px] bg-[#09183B] overflow-hidden shrink-0">
                    {!imgFailed ? (
                      <img
                        src={resolvedImageSrc}
                        alt={ev.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        onError={() => {
                          setFailedEventImages((prev) =>
                            prev[ev.id] ? prev : { ...prev, [ev.id]: true }
                          );
                        }}
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#09183B] to-[#163A8A] flex items-center justify-center p-6">
                        <Trophy className="w-10 h-10 text-[#F5B71A]/75" />
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-slate-950/20 pointer-events-none"
                    />
                  </div>

                  {/* Right: Event Details */}
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-blue-700 dark:text-blue-400">
                          {catLabel} · Official Event
                        </p>
                        <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                          {ev.title}
                        </h3>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                        {/* Hosted by */}
                        <div className="flex items-start gap-2">
                          <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <span className="text-slate-500 dark:text-slate-400">Hosted by </span>
                            <strong className="font-semibold text-slate-900 dark:text-white">
                              {ev.host || OFFICIAL_EVENT_HOST}
                            </strong>
                          </div>
                        </div>

                        {/* Date Window */}
                        <div className="flex items-start gap-2">
                          <Calendar className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 tabular-nums">
                            <span className="text-slate-500 dark:text-slate-400">Date Window: </span>
                            <strong className="font-semibold text-slate-900 dark:text-slate-100">
                              {ev.startDate && ev.endDate
                                ? `${ev.startDate} to ${ev.endDate}`
                                : ev.date || '2026-11-07 to 2026-12-06'}
                            </strong>
                          </div>
                        </div>

                        {/* Time & Audience */}
                        <div className="flex items-start gap-2">
                          <Clock className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 tabular-nums">
                            <span className="text-slate-500 dark:text-slate-400">Time &amp; Audience: </span>
                            <strong className="font-semibold text-slate-900 dark:text-slate-100">
                              {ev.eventTime || ev.time || '5:00PM'} • {ev.audience || 'All Users'}
                            </strong>
                          </div>
                        </div>

                        {/* Reward */}
                        {hasPrize && (
                          <div className="flex items-start gap-2">
                            <Trophy className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <div className="min-w-0 tabular-nums">
                              <span className="text-slate-500 dark:text-slate-400">Reward: </span>
                              <strong className="text-amber-700 dark:text-amber-400 font-bold">
                                {ev.prizeReward}
                              </strong>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
                      <span className="text-xs sm:text-[13px] font-semibold text-blue-700 dark:text-blue-400 inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
                        <span>{channelInfo.actionText || 'Enter School Dome Arena'}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEventForDetails(ev);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {displayEvents.length > visibleEventsCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleEventsCount((prev) => prev + EVENTS_PER_PAGE)}
                className="px-5 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                Show More Events ({displayEvents.length - visibleEventsCount} remaining)
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Pop-up Video Lightbox Modal */}
      <WelcomeVideoModal
        isOpen={isVideoModalOpen}
        onClose={() => setIsVideoModalOpen(false)}
        videoUrl={systemSettings?.welcomeVideoUrl}
        title={systemSettings?.welcomeVideoTitle || 'School Dome Season 1 Guide'}
        description={
          systemSettings?.welcomeVideoDescription ||
          'Watch this quick video walkthrough to learn every platform function, compete in School Dome Arena, and earn GP.'
        }
      />

      {/* Event Details Modal */}
      {selectedEventForDetails && (
        <EventDetailsModal
          event={selectedEventForDetails}
          onClose={() => setSelectedEventForDetails(null)}
        />
      )}
    </div>
  );
};
