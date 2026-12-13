import React from 'react';
import { PlatformEventItem, PLATFORM_EVENT_CATEGORIES } from '../../types';
import {
  Calendar,
  Clock,
  Trophy,
  Users,
  Building2,
  X,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Compass,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { resolveEventChannel } from '../../utils/eventNavigation';

interface EventDetailsModalProps {
  event: PlatformEventItem;
  onClose: () => void;
}

export const EventDetailsModal: React.FC<EventDetailsModalProps> = ({ event, onClose }) => {
  const { navigateToEventChannel } = useApp();

  const categoryMeta = PLATFORM_EVENT_CATEGORIES.find((c) => c.id === event.category);
  const categoryLabel = categoryMeta?.label || event.categoryLabel || event.category;
  const channelInfo = resolveEventChannel(event);

  const handleActionClick = () => {
    onClose();
    if (navigateToEventChannel) {
      navigateToEventChannel(event);
    }
  };

  const getActionTitle = () => {
    return channelInfo.actionText;
  };

  const isPublished = event.status === 'Published';
  const hasPrize = Boolean(event.prizeReward && event.prizeReward.trim() !== '' && event.prizeReward.trim() !== '0');

  // Format date range nicely
  const formatDateRange = () => {
    if (event.startDate && event.endDate) {
      if (event.startDate === event.endDate) return event.startDate;
      return `${event.startDate} — ${event.endDate}`;
    }
    return event.date || 'Scheduled Platform Event';
  };

  return (
    <div className="gbx-modal-backdrop overflow-y-auto" onClick={onClose}>
      <div
        id="event-details-modal"
        onClick={(e) => e.stopPropagation()}
        className="gbx-modal-panel max-w-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Cover Hero Banner */}
        <div className="relative h-36 sm:h-56 w-full bg-[#0F2761] overflow-hidden">
          <img
            src={event.imageUrl || event.image || 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=600&auto=format&fit=crop&q=75'}
            alt={event.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover opacity-85"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=600&auto=format&fit=crop&q=75';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-transparent" />

          {/* Close Button */}
          <button
            id="close-event-modal-btn"
            onClick={onClose}
            className="absolute top-3 right-3 sm:top-4 sm:right-4 w-8 h-8 rounded-lg bg-slate-900/75 hover:bg-slate-900 text-white backdrop-blur-md flex items-center justify-center transition border border-white/15 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Category & Status Tags */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-wrap items-center gap-1.5 pr-10">
            <span className="px-2.5 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold uppercase tracking-wider bg-[#0F2761]/90 text-white border border-blue-400/30 whitespace-nowrap">
              {categoryLabel}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold uppercase tracking-wider border whitespace-nowrap ${
                isPublished
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                  : 'bg-amber-500/20 text-amber-200 border-amber-400/30'
              }`}
            >
              {isPublished ? 'Live & Active' : event.status}
            </span>
          </div>

          {/* Title on Hero Bottom */}
          <div className="absolute bottom-3 left-3.5 right-3.5 sm:bottom-4 sm:left-5 sm:right-5">
            <h2 className="text-base sm:text-xl font-bold text-white leading-snug">
              {event.title}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-200 font-medium flex items-center gap-1.5 mt-1 truncate">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">
                Hosted by <strong className="text-white">{event.host || 'Global Academic Directorate'}</strong>
              </span>
            </p>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-3.5 sm:p-6 space-y-3.5 sm:space-y-4 text-slate-900 dark:text-white max-h-[calc(88vh-11rem)] sm:max-h-[calc(85vh-14rem)] overflow-y-auto">
          {/* Key Facts / Highlights */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-0.5">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Calendar className="w-3 h-3 text-blue-700 dark:text-blue-400" /> Date Window
              </span>
              <p className="font-semibold text-slate-900 dark:text-white text-[11px] sm:text-xs tabular-nums">
                {formatDateRange()}
              </p>
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-0.5">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Clock className="w-3 h-3 text-blue-700 dark:text-blue-400" /> Time
              </span>
              <p className="font-semibold text-slate-900 dark:text-white text-[11px] sm:text-xs tabular-nums">
                {event.eventTime || event.time || '18:00 UTC'}
              </p>
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-0.5 col-span-2 sm:col-span-1">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Users className="w-3 h-3 text-blue-700 dark:text-blue-400" /> Audience
              </span>
              <p className="font-semibold text-slate-900 dark:text-white text-[11px] sm:text-xs">
                All Registered Users
              </p>
            </div>

            {/* Target Channel Destination */}
            <div className="p-2.5 sm:p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 col-span-2 sm:col-span-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-blue-600/15 flex items-center justify-center text-blue-700 dark:text-blue-400 shrink-0">
                  <Compass className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-blue-700 dark:text-blue-400 font-bold uppercase tracking-wider block">
                    Target Channel Destination
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white text-xs truncate block">
                    {channelInfo.label}
                  </span>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap shrink-0 ${channelInfo.badgeClass}`}>
                Direct Route
              </span>
            </div>
          </div>

          {/* Prize Pool Section - Completely omitted if empty */}
          {hasPrize && (
            <div className="p-3 sm:p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-300/70 dark:border-amber-700/50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-700 dark:text-[#F5B71A] flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-[#F5B71A]">
                    Official Competition Reward
                  </span>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {event.prizeReward}
                  </h4>
                </div>
              </div>
              <Sparkles className="w-4 h-4 text-amber-600 dark:text-[#F5B71A] shrink-0" />
            </div>
          )}

          {/* Description / Event Details */}
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Event Details &amp; Guidelines
            </h4>
            <div className="p-3 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {event.description ||
                'Official inter-institutional platform competition organized and monitored by the Global Academic Directorate. Check the corresponding arena for rules and match schedules.'}
            </div>
          </div>

          {/* Institutional Host Verification */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <strong className="block text-slate-900 dark:text-white font-semibold truncate">
                  {event.host || 'Global Academic Directorate'}
                </strong>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate block">
                  Official Directorate of Grobaax Academic Systems
                </span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
              Verified
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-3.5 sm:p-5 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            id="modal-dismiss-btn"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Close
          </button>

          <button
            id="modal-enter-arena-btn"
            onClick={handleActionClick}
            className="px-4 sm:px-5 py-2 rounded-xl bg-[#0F2761] hover:bg-[#163A8A] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <span>{getActionTitle()}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
