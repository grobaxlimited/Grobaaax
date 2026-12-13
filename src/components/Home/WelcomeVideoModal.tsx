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
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl bg-slate-900 border border-slate-700/80 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh] animate-scaleUp"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-3 sm:px-5 py-2.5 sm:py-4 border-b border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-500 shrink-0">
              <Youtube className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/30 text-red-400 text-[8.5px] sm:text-[10px] font-black tracking-wider uppercase flex items-center gap-1">
                  <Play className="w-2 h-2 sm:w-2.5 sm:h-2.5 fill-current" />
                  Official Video Guide
                </span>
              </div>
              <h2 className="text-xs sm:text-lg font-black text-white truncate mt-0.5">
                {title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close video dialog"
            className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0 ml-2"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Video Player Container */}
        <div className="relative w-full bg-black aspect-video flex items-center justify-center overflow-hidden">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="w-full h-full border-0"
            />
          ) : (
            <div className="p-6 sm:p-8 text-center space-y-2 sm:space-y-3">
              <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
                <Youtube className="w-5 h-5 sm:w-7 sm:h-7" />
              </div>
              <p className="text-xs sm:text-sm text-slate-300 font-medium">
                Video link configured by admin will appear here.
              </p>
              {videoUrl && (
                <a
                  href={videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] sm:text-xs font-bold transition"
                >
                  <span>Open Video in New Tab</span>
                  <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Footer with Description & Actions */}
        <div className="p-3 sm:p-5 space-y-2 sm:space-y-3 bg-slate-900 border-t border-slate-800 text-[11px] sm:text-xs">
          {description && (
            <div className="space-y-0.5 sm:space-y-1">
              <span className="text-[9.5px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 sm:gap-1.5">
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
                About This Guide
              </span>
              <p className="text-slate-300 leading-snug sm:leading-relaxed font-normal text-[10.5px] sm:text-sm">
                {description}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pt-1 sm:pt-2">
            {directWatchUrl && (
              <a
                href={directWatchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 sm:gap-1.5 text-red-400 hover:text-red-300 font-bold hover:underline transition"
              >
                <Youtube className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Watch on YouTube</span>
                <ExternalLink className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              className="ml-auto px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition cursor-pointer"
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
