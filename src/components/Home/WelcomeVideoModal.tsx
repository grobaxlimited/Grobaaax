import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Youtube, ExternalLink, Play, Sparkles } from 'lucide-react';
import { getYouTubeEmbedUrl, extractYouTubeVideoId } from '../../lib/youtubeUtils';

interface WelcomeVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoUrl?: string;
  title?: string;
  description?: string;
}

export const WelcomeVideoModal: React.FC<WelcomeVideoModalProps> = ({
  isOpen,
  onClose,
  videoUrl,
  title = 'Grobaax Platform Guide & Walkthrough',
  description = 'Learn how to navigate Grobaax, participate in academic competitions, earn GP, and use all campus services.',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const embedUrl = getYouTubeEmbedUrl(videoUrl, true);
  const videoId = extractYouTubeVideoId(videoUrl);
  const directWatchUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : videoUrl;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      className="gbx-modal-backdrop animate-fadeIn"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="gbx-modal-panel max-w-3xl overflow-hidden flex flex-col max-h-[92vh] animate-scaleUp"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1324]">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 flex items-center justify-center text-blue-700 dark:text-blue-400 shrink-0">
              <Youtube className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/70 text-blue-700 dark:text-blue-400 text-[10px] font-bold tracking-wider uppercase">
                <Play className="w-2.5 h-2.5 fill-current" />
                Official Video Guide
              </span>
              <h2 className="text-xs sm:text-base font-bold text-slate-900 dark:text-white truncate mt-0.5">
                {title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close video dialog"
            className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition cursor-pointer shrink-0 ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Video Player Container */}
        <div className="relative w-full bg-slate-950 aspect-video flex items-center justify-center overflow-hidden">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="w-full h-full border-0"
            />
          ) : (
            <div className="p-6 sm:p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-blue-500/15 border border-blue-400/30 text-blue-400 flex items-center justify-center mx-auto">
                <Youtube className="w-6 h-6" />
              </div>
              <p className="text-xs sm:text-sm text-slate-300 font-medium">
                Video link configured by admin will appear here.
              </p>
              {videoUrl && (
                <a
                  href={videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2761] hover:bg-[#163A8A] text-white text-xs font-semibold transition"
                >
                  <span>Open Video in New Tab</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Footer with Description & Actions */}
        <div className="p-4 sm:p-5 space-y-3 bg-white dark:bg-[#0B1324] border-t border-slate-200 dark:border-slate-800 text-xs">
          {description && (
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-[#F5B71A]" />
                About This Guide
              </span>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-xs sm:text-sm">
                {description}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {directWatchUrl && (
              <a
                href={directWatchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 hover:underline font-semibold transition"
              >
                <Youtube className="w-4 h-4" />
                <span>Watch on YouTube</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              className="ml-auto px-4 py-2 rounded-xl bg-[#0F2761] hover:bg-[#163A8A] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-semibold text-xs transition cursor-pointer"
            >
              Done Watching
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
