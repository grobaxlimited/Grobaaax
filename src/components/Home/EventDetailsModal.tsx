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
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div
        id="event-details-modal"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl relative my-auto animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Cover Hero Banner */}
        <div className="relative h-36 sm:h-64 w-full bg-slate-950 overflow-hidden">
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
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

          {/* Close Button */}
          <button
            id="close-event-modal-btn"
            onClick={onClose}
            className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white backdrop-blur-md flex items-center justify-center transition border border-white/10 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Category & Status Badges */}
          <div className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 flex flex-wrap items-center gap-1.5 sm:gap-2 pr-9">
            <span className="px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-black uppercase tracking-wider bg-blue-900/90 text-white backdrop-blur-md border border-blue-400/30 shadow-md whitespace-nowrap">
              {categoryLabel}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[8.5px] sm:text-[10px] font-black uppercase tracking-wider backdrop-blur-md border whitespace-nowrap ${
                isPublished
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                  : 'bg-amber-500/20 text-amber-300 border-amber-400/30'
              }`}
            >
              {isPublished ? 'Live & Active' : event.status}
            </span>
          </div>

          {/* Title on Hero Bottom */}
          <div className="absolute bottom-2.5 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4">
            <h2 className="text-sm sm:text-2xl font-black text-white leading-tight drop-shadow-md">
              {event.title}
            </h2>
            <p className="text-[10px] sm:text-sm text-slate-300 font-medium flex items-center gap-1 sm:gap-1.5 mt-0.5 sm:mt-1 truncate">
              <ShieldCheck className="w-3 h-3 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
              <span className="truncate">Hosted by <strong className="text-white">{event.host || 'Global Academic Directorate'}</strong></span>
            </p>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-3 sm:p-6 space-y-3 sm:space-y-5 text-slate-900 dark:text-white max-h-[calc(88vh-11rem)] sm:max-h-[calc(85vh-16rem)] overflow-y-auto">
          {/* Key Facts / Highlights */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 sm:gap-2.5 text-[10.5px] sm:text-xs">
            <div className="p-2 sm:p-3 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-0.5 sm:space-y-1">
              <span className="text-[8.5px] sm:text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-900 dark:text-blue-400" /> Date Window
              </span>
              <p className="font-extrabold text-slate-900 dark:text-white text-[10.5px] sm:text-xs">{formatDateRange()}</p>
            </div>

            <div className="p-2 sm:p-3 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-0.5 sm:space-y-1">
              <span className="text-[8.5px] sm:text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-900 dark:text-blue-400" /> Time
              </span>
              <p className="font-extrabold text-slate-900 dark:text-white text-[10.5px] sm:text-xs tabular-nums">{event.eventTime || event.time || '18:00 UTC'}</p>
            </div>

            <div className="p-2 sm:p-3 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-0.5 sm:space-y-1 col-span-2 sm:col-span-1">
              <span className="text-[8.5px] sm:text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Users className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-600 dark:text-indigo-400" /> Audience
              </span>
              <p className="font-extrabold text-slate-900 dark:text-white text-[10.5px] sm:text-xs">All Registered Users</p>
            </div>

            {/* Target Channel Destination */}
            <div className="p-2 sm:p-3 rounded-xl sm:rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 space-y-0.5 sm:space-y-1 col-span-2 sm:col-span-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-blue-500/15 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                  <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[8.5px] sm:text-[10px] text-blue-600 dark:text-blue-400 font-bold uppercase tracking-wider block">
                    Target Channel Destination
                  </span>
                  <span className="font-extrabold text-slate-900 dark:text-white text-[10.5px] sm:text-xs truncate block">
                    {channelInfo.label}
                  </span>
                </div>
              </div>
              <span className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl text-[8.5px] sm:text-[10px] font-black uppercase tracking-wider border whitespace-nowrap shrink-0 ${channelInfo.badgeClass}`}>
                Direct Route
              </span>
            </div>
          </div>

          {/* Prize Pool Section - Completely omitted if empty */}
          {hasPrize && (
            <div className="p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/30 flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[8.5px] sm:text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Official Competition Reward
                  </span>
                  <h4 className="text-xs sm:text-base font-black text-amber-700 dark:text-amber-300 truncate">
                    {event.prizeReward}
                  </h4>
                </div>
              </div>
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 shrink-0" />
            </div>
          )}

          {/* Description / Event Details */}
          <div className="space-y-1 sm:space-y-2">
            <h4 className="text-[9.5px] sm:text-xs font-black uppercase tracking-wider text-slate-400">
              Event Details & Guidelines
            </h4>
            <div className="p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-[10.5px] sm:text-xs text-slate-700 dark:text-slate-300 leading-snug sm:leading-relaxed space-y-1.5 sm:space-y-2 whitespace-pre-line font-medium">
              {event.description ||
                'Official inter-institutional platform competition organized and monitored by the Global Academic Directorate. Check the corresponding arena for rules and match schedules.'}
            </div>
          </div>

          {/* Institutional Host Verification */}
          <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/40 flex items-center justify-between gap-2 text-[10.5px] sm:text-xs">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <div className="min-w-0">
                <strong className="block text-slate-900 dark:text-white font-bold truncate">{event.host || 'Global Academic Directorate'}</strong>
                <span className="text-[9.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate block">Official Directorate of Grobaax Academic Systems</span>
              </div>
            </div>
            <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[8.5px] sm:text-[10px] font-black uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
              Verified
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-3 sm:p-5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3">
          <button
            id="modal-dismiss-btn"
            onClick={onClose}
            className="px-3 sm:px-4 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Close
          </button>

          <button
            id="modal-enter-arena-btn"
            onClick={handleActionClick}
            className="px-3.5 sm:px-6 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-[11px] sm:text-xs flex items-center gap-1.5 sm:gap-2 shadow-lg shadow-blue-950/30 transition cursor-pointer"
          >
            <span>{getActionTitle()}</span>
            <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
