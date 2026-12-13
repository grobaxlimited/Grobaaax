import React, { useState } from 'react';
import { Play, Youtube, Sparkles } from 'lucide-react';
import { getYouTubeThumbnailUrl } from '../../lib/youtubeUtils';
import { WelcomeVideoModal } from './WelcomeVideoModal';

interface WelcomeVideoBoxProps {
  videoUrl?: string;
  title?: string;
  description?: string;
  isActive?: boolean;
}

export const WelcomeVideoBox: React.FC<WelcomeVideoBoxProps> = ({
  videoUrl,
  title = 'How Grobaax Works: Complete Guide & Walkthrough',
  description = 'Watch this quick video walkthrough to learn every platform function, battle in School Dome Arena, redeem Airtime & Data 24/7, and connect on Campus.',
  isActive = true,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // If explicitly disabled by admin, do not render
  if (isActive === false) return null;

  const effectiveUrl = videoUrl || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const thumbnailUrl = getYouTubeThumbnailUrl(effectiveUrl);

  return (
    <>
      <div
        id="home-welcome-youtube-box"
        onClick={() => setIsModalOpen(true)}
        className="group relative cursor-pointer overflow-hidden rounded-xl sm:rounded-3xl border border-red-500/30 dark:border-red-500/40 bg-transparent hover:bg-red-500/[0.03] dark:hover:bg-red-500/[0.06] p-2.5 sm:p-5 shadow-sm hover:shadow-md transition-all duration-300 transform hover:-translate-y-0.5 w-full max-w-md shrink-0"
      >
        {/* Soft Ambient Transparent Background Glow Accent */}
        <div className="absolute -top-12 -right-12 w-40 h-40 bg-red-500/10 dark:bg-red-500/15 rounded-full blur-3xl group-hover:bg-red-500/15 transition-all duration-500 pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-36 h-36 bg-amber-500/10 dark:bg-amber-500/15 rounded-full blur-3xl group-hover:bg-amber-500/15 transition-all duration-500 pointer-events-none" />

        <div className="relative z-10 flex items-center gap-2.5 sm:gap-4">
          {/* Animated Play / Thumbnail Box */}
          <div className="relative w-14 h-14 sm:w-24 sm:h-24 rounded-xl sm:rounded-2xl overflow-hidden bg-slate-900/90 dark:bg-slate-950 border border-red-500/40 shrink-0 shadow-md group-hover:scale-105 transition-transform duration-300 flex items-center justify-center">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt="Video Thumbnail"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover opacity-80 group-hover:opacity-95 group-hover:scale-110 transition-all duration-500"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : null}

            {/* Dark Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

            {/* Animated Pulsing Play Ring */}
            <span className="absolute w-7 h-7 sm:w-10 sm:h-10 rounded-full bg-red-600/40 animate-ping pointer-events-none" />
            <div className="relative z-10 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-red-600 group-hover:bg-red-500 text-white flex items-center justify-center shadow-lg shadow-red-600/50 group-hover:scale-110 transition-transform">
              <Play className="w-3.5 h-3.5 sm:w-5 sm:h-5 fill-current translate-x-0.5" />
            </div>
          </div>

          {/* Details */}
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-red-500/15 border border-red-500/30 text-red-600 dark:text-red-400 text-[8.5px] sm:text-[10px] font-black tracking-wider uppercase whitespace-nowrap">
                <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-red-500 animate-pulse" />
                <Youtube className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                <span>Video Guide</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-0.5 sm:gap-1 whitespace-nowrap">
                <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                Quick Tour
              </span>
            </div>

            <h3 className="text-xs sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
              {title}
            </h3>

            <p className="text-[10px] sm:text-xs text-slate-600 dark:text-slate-300 line-clamp-2 font-medium">
              {description || 'Click to watch platform guide & all features'}
            </p>
          </div>
        </div>

        {/* Bottom Interactive Bar */}
        <div className="relative z-10 mt-2 sm:mt-3 pt-1.5 sm:pt-2.5 border-t border-red-500/15 dark:border-slate-800/80 flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-red-600 dark:text-red-400 group-hover:text-red-700 dark:group-hover:text-red-300 transition-colors">
          <span className="flex items-center gap-1 sm:gap-1.5">
            <Play className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-current" />
            <span>Watch Pop-up Video</span>
          </span>
          <span className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 group-hover:translate-x-1 transition-transform">
            Watch Now &rarr;
          </span>
        </div>
      </div>

      {/* Pop-up Video Lightbox Modal */}
      <WelcomeVideoModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        videoUrl={effectiveUrl}
        title={title}
        description={description}
      />
    </>
  );
};
