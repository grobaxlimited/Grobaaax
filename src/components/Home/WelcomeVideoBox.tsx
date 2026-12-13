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
        className="group relative cursor-pointer overflow-hidden gbx-card p-3 sm:p-5 hover:border-blue-300 dark:hover:border-blue-700 transition-all duration-200 w-full max-w-md shrink-0"
      >
        <div className="relative z-10 flex items-center gap-3 sm:gap-4">
          {/* Play / Thumbnail Box */}
          <div className="relative w-16 h-16 sm:w-22 sm:h-22 rounded-xl overflow-hidden bg-[#0F2761] border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt="Video Thumbnail"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover opacity-80 group-hover:opacity-95 group-hover:scale-105 transition-all duration-300"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : null}

            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent" />

            <div className="relative z-10 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#F5B71A] group-hover:bg-[#eab308] text-[#0F172A] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current translate-x-0.5" />
            </div>
          </div>

          {/* Details */}
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-400 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap">
                <Youtube className="w-3 h-3" />
                <span>Video Guide</span>
              </span>
              <span className="text-[11px] font-semibold text-amber-700 dark:text-[#F5B71A] flex items-center gap-1 whitespace-nowrap">
                <Sparkles className="w-3 h-3" />
                Quick Tour
              </span>
            </div>

            <h3 className="text-xs sm:text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
              {title}
            </h3>

            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
              {description || 'Click to watch platform guide & all features'}
            </p>
          </div>
        </div>

        {/* Bottom Interactive Bar */}
        <div className="relative z-10 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-blue-700 dark:text-blue-400">
          <span className="flex items-center gap-1.5">
            <Play className="w-3 h-3 fill-current" />
            <span>Watch Video Guide</span>
          </span>
          <span className="text-slate-500 dark:text-slate-400 group-hover:translate-x-0.5 transition-transform">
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
