import React, { useState, useLayoutEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { AuthModal } from './AuthModal';
import { signInWithGoogle, setSessionFromUrlOrHash, ensureUserInFirestore, formatAuthError } from '../../lib/firebase';
import {
  Sparkles,
  UserPlus,
  LogIn,
  GraduationCap,
  Loader2,
  AlertCircle,
  Link2,
  ArrowRight,
  Compass,
  Megaphone,
} from 'lucide-react';
import { OnboardingFlow } from '../Onboarding/OnboardingFlow';
import { getBrandPromotionPortalHref } from '../../utils/domainPortal';

export const AuthLandingScreen: React.FC = () => {
  const { openAuthModal, setIsAuthModalOpen, isAuthModalOpen, authModalMode, login } = useApp();
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.has('code') || window.location.hash.includes('access_token')) {
        return false;
      }
    }
    return true;
  });

  useLayoutEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [showOnboarding]);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [showPasteHelper, setShowPasteHelper] = useState(false);
  const [pastedUrl, setPastedUrl] = useState('');
  const [isPastingToken, setIsPastingToken] = useState(false);
  const [pasteError, setPasteError] = useState('');

  const handleDirectGoogleSignIn = async () => {
    if (isGoogleSigningIn) return;
    setIsGoogleSigningIn(true);
    setGoogleError('');

    try {
      const user = await signInWithGoogle();
      if (user) {
        const profile = await ensureUserInFirestore(user);
        login(profile);
      }
    } catch (err: any) {
      const isCancelledOrClosed =
        err?.code === 'auth/cancelled-popup-request' ||
        err?.code === 'auth/popup-closed-by-user' ||
        err?.code === 'auth/timeout' ||
        err?.message?.includes('cancelled-popup-request') ||
        err?.message?.includes('Pending promise was never set') ||
        err?.message?.includes('popup-closed-by-user') ||
        err?.message?.includes('closed or cancelled') ||
        err?.message?.includes('cancelled') ||
        err?.message?.includes('closed') ||
        err?.message?.includes('timed out');

      if (isCancelledOrClosed) {
        console.log('Google sign-in completed or cancelled.');
      } else {
        console.error('Google Direct Sign In Error:', err);
        setGoogleError(formatAuthError(err.code || err.message || ''));
      }
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handlePasteConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pastedUrl.trim() || isPastingToken) return;
    setIsPastingToken(true);
    setPasteError('');

    try {
      const user = await setSessionFromUrlOrHash(pastedUrl.trim());
      const profile = await ensureUserInFirestore(user);
      login(profile);
    } catch (err: any) {
      setPasteError(err.message || 'Could not parse authentication from the provided link.');
    } finally {
      setIsPastingToken(false);
    }
  };

  // If user is viewing multi-step onboarding, render full-screen onboarding experience
  if (showOnboarding) {
    return (
      <OnboardingFlow
        onComplete={() => setShowOnboarding(false)}
        onGoToLogin={() => {
          setShowOnboarding(false);
          openAuthModal('LOGIN');
        }}
        onGoToRegister={() => {
          setShowOnboarding(false);
          openAuthModal('REGISTER');
        }}
      />
    );
  }

  // Final Screen: EXACT, UNTOUCHED existing signup/login screen
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#050B18] text-slate-900 dark:text-slate-100 flex flex-col justify-between selection:bg-[#0F2761] selection:text-white relative overflow-x-hidden font-sans transition-colors duration-200">
      {/* Top Header Bar */}
      <header className="max-w-7xl w-full mx-auto px-3 sm:px-8 py-3 sm:py-5 flex items-center justify-between gap-2 relative z-20">
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-[#0F2761] flex items-center justify-center text-[#F5B71A] shrink-0">
            <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <span className="text-sm sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            GROBAAX
          </span>
        </div>

        {/* Action Header Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            onClick={() => setShowOnboarding(true)}
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-xl transition-colors cursor-pointer"
            title="View Onboarding Tour"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Tour</span>
          </button>

          <button
            onClick={() => openAuthModal('LOGIN')}
            className="px-2.5 py-1.5 sm:px-4 sm:py-2 bg-white dark:bg-[#0B1324] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 font-semibold text-[11px] sm:text-sm rounded-xl transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
            <span>Login</span>
          </button>

          <button
            onClick={() => openAuthModal('REGISTER')}
            className="px-2.5 py-1.5 sm:px-4 sm:py-2 bg-[#0F2761] hover:bg-[#163A8A] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-semibold text-[11px] sm:text-sm rounded-xl transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span className="hidden min-[360px]:inline">Create Account</span>
            <span className="min-[360px]:hidden">Register</span>
          </button>
        </div>
      </header>

      {/* Main Content: Focused, Clean Scholar Sign-in & Authentication */}
      <main className="w-full flex-1 flex flex-col items-center justify-center px-3 sm:px-8 py-6 sm:py-14 relative z-10">
        {/* Hero Copy & Action Elements */}
        <div className="relative z-10 max-w-xl w-full mx-auto flex flex-col items-center text-center space-y-4 sm:space-y-6">
          {/* Eyebrow Tag */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 text-[11px] font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-[#F5B71A]" />
            <span>Grobaax &bull; Academic Network</span>
          </div>

          {/* Branding Title & Descriptions */}
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-5xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
              Grow Big &amp; Excel
            </h2>

            <p className="text-amber-600 dark:text-[#F5B71A] text-xs sm:text-base font-bold tracking-wide uppercase">
              Represent Your School
            </p>

            <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm font-normal leading-relaxed max-w-lg mx-auto">
              Discover verified academic knowledge, participate in live scholastic challenges, access student mini mart exchanges, and connect with fellow scholars across institutions.
            </p>
          </div>

          {/* Error message if Google Sign In fails */}
          {googleError && (
            <div className="p-3 max-w-md w-full rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{googleError}</span>
            </div>
          )}

          {/* Google Quick Sign-In & Main CTA Buttons */}
          <div className="flex flex-col items-center justify-center gap-2.5 sm:gap-3 pt-1 w-full max-w-md">
            {/* Quick Google Sign In */}
            <button
              type="button"
              onClick={handleDirectGoogleSignIn}
              disabled={isGoogleSigningIn}
              className="w-full py-2.5 sm:py-3 px-4 bg-white dark:bg-[#0B1324] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-center gap-2.5 cursor-pointer"
            >
              {isGoogleSigningIn ? (
                <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
              ) : (
                <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
              )}
              <span>Continue with Google</span>
            </button>

            {/* Optional Manual Paste Link Helper (only shown if explicitly opened by user) */}
            {showPasteHelper ? (
              <div className="w-full gbx-card p-3.5 text-left space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    Having trouble connecting?
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPasteHelper(false)}
                    className="text-[11px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <form onSubmit={handlePasteConnect} className="space-y-2 pt-1">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    If redirected to a callback URL or token, paste it here to complete sign-in:
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={pastedUrl}
                      onChange={(e) => setPastedUrl(e.target.value)}
                      placeholder="Paste callback URL or token"
                      className="gbx-input flex-1"
                    />
                    <button
                      type="submit"
                      disabled={isPastingToken || !pastedUrl.trim()}
                      className="px-3.5 py-2 bg-[#0F2761] hover:bg-[#163A8A] disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {isPastingToken ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowRight className="w-3.5 h-3.5" />}
                      <span>Connect</span>
                    </button>
                  </div>
                  {pasteError && (
                    <p className="text-[11px] text-rose-500 font-medium">{pasteError}</p>
                  )}
                </form>
              </div>
            ) : null}

            <div className="relative w-full text-center my-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-800"></div>
              </div>
              <span className="relative px-3 bg-slate-50 dark:bg-[#050B18] text-[11px] uppercase font-semibold text-slate-400 tracking-wider">
                Or with email
              </span>
            </div>

            <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2.5 w-full">
              <button
                onClick={() => openAuthModal('REGISTER')}
                className="py-2.5 sm:py-3 px-3 sm:px-4 bg-[#F5B71A] hover:bg-[#eab308] text-[#0F172A] font-bold text-xs sm:text-sm rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create Account</span>
              </button>

              <button
                onClick={() => openAuthModal('LOGIN')}
                className="py-2.5 sm:py-3 px-3 sm:px-4 bg-white dark:bg-[#0B1324] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span>Login</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Company Promotion CTA positioned cleanly above footer copyright & links */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-3 flex items-center justify-center relative z-10">
        <a
          id="landing-company-promotion-link"
          href={getBrandPromotionPortalHref()}
          className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 font-semibold transition-colors cursor-pointer"
        >
          <span className="w-6 h-6 rounded-lg bg-[#0F2761] text-[#F5B71A] flex items-center justify-center shrink-0">
            <Megaphone className="w-3.5 h-3.5" />
          </span>
          <span>Company Promotion</span>
        </a>
      </div>

      {/* Footer info */}
      <footer className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5 border-t border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center gap-1.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 relative z-10">
        <div>&copy;2023 Grobaaxylimited &bull; Inter-Institutional Arena</div>
        <div className="flex items-center justify-center flex-wrap gap-3">
          <button onClick={() => openAuthModal('LOGIN')} className="hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer">
            Login
          </button>
          <span>&bull;</span>
          <button onClick={() => openAuthModal('REGISTER')} className="hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer">
            Create Account
          </button>
          <span>&bull;</span>
          <button onClick={() => setShowOnboarding(true)} className="hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer">
            View Tour
          </button>
        </div>
      </footer>

      {/* Auth Modal overlay */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
        onAuthSuccess={(profile) => {
          login(profile);
          setIsAuthModalOpen(false);
        }}
      />
    </div>
  );
};
