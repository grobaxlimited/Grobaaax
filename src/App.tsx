import React, { useState, useEffect, useLayoutEffect } from 'react';
import { GraduationCap } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { SWRConfig, GROBAX_SWR_CONFIG } from './lib/swrCache';
import { Header } from './components/Navigation/Header';
import { Navbar } from './components/Navigation/Navbar';
import { HomeTab } from './components/Home/HomeTab';
import { SchoolDomeView } from './components/SchoolDome/SchoolDomeView';
import { CommunityTab } from './components/Community/CommunityTab';
import { HintsView } from './components/Hints/HintsView';
import { SchoolBlogPortal } from './components/Community/Campus/Blog/SchoolBlogPortal';
import { InstitutionCategory } from './types';
import { WalletModal } from './components/Wallet/WalletModal';
import { AuthModal } from './components/Auth/AuthModal';
import { AuthLandingScreen } from './components/Auth/AuthLandingScreen';
import { AcademicProfileCompletionScreen } from './components/Auth/AcademicProfileCompletionScreen';
import { AdminPanelLayout } from './components/Admin/AdminPanelLayout';
import { UpgradePromoPopup } from './components/Subscription/UpgradePromoPopup';
import { InAppPushToast } from './components/Navigation/InAppPushToast';
import { PushPermissionPrompt } from './components/Navigation/PushPermissionPrompt';
import { PWASplashScreen } from './components/PWA/PWASplashScreen';
import { PWAInstallBanner } from './components/PWA/PWAInstallBanner';
import { OfflineIndicator } from './components/PWA/OfflineIndicator';
import { MobilePackagingModal } from './components/PWA/MobilePackagingModal';
import { AuthCallbackReturn } from './components/Auth/AuthCallbackReturn';
import { CorporateAdvertisingPortal } from './components/Corporate/CorporateAdvertisingPortal';
import { useDevicePlatform } from './hooks/useDevicePlatform';
import { isCorporateAdvertisingDomain } from './utils/domainPortal';
import {
  capturePendingPushDestinationFromUrl,
  consumePendingPushDestination,
  setPendingPushDestination,
  subscribeForegroundFcmMessages,
  syncPushDeviceSilentlyIfGranted,
} from './lib/pushNotifications';
import { navigateToPushDestination } from './lib/notificationRouting';

// Capture any notification click deep-link immediately before auth redirects alter URL state
if (typeof window !== 'undefined' && !isCorporateAdvertisingDomain()) {
  capturePendingPushDestinationFromUrl();
}

function resetViewportToTop(blurFocused = false) {
  if (typeof window === 'undefined') return;
  if (blurFocused && document.activeElement instanceof HTMLElement) {
    try {
      document.activeElement.blur();
    } catch (_) {}
  }
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

class TabContentErrorBoundary extends React.Component<
  { activeTab: string; onResetHome: () => void; children: React.ReactNode },
  { hasError: boolean; errorTab: string }
> {
  constructor(props: { activeTab: string; onResetHome: () => void; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorTab: props.activeTab };
  }

  static getDerivedStateFromError(_error: Error) {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[App] Tab render error:', error, info);
  }

  componentDidUpdate(prevProps: { activeTab: string }) {
    if (this.state.hasError && prevProps.activeTab !== this.props.activeTab) {
      this.setState({ hasError: false, errorTab: this.props.activeTab });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-md mx-auto my-10 p-5 rounded-2xl bg-white dark:bg-[#0B1324] border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-3">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Something went wrong loading this view
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Please return home or refresh this section to continue.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onResetHome();
              }}
              className="px-4 py-2 rounded-xl bg-[#0F2761] hover:bg-blue-900 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function MainLayout() {
  const {
    activeTab,
    setActiveTab,
    firebaseUser,
    currentUser,
    isAuthModalOpen,
    setIsAuthModalOpen,
    authModalMode,
    login,
    viewMode,
    setViewMode,
    openWalletModal,
    setCommunitySubTab,
    navigateToCommunitySubTab,
    navigateToAdminTab,
  } = useApp();

  const [pushNavSignal, setPushNavSignal] = useState(0);

  const { isIOS } = useDevicePlatform();

  const isAuthenticated = Boolean(firebaseUser);
  const isProfileLoaded = Boolean(
    firebaseUser &&
      currentUser &&
      (currentUser.id === firebaseUser.uid || currentUser.uid === firebaseUser.uid)
  );

  // Check if academic profile was marked complete in localStorage or Firestore
  const isLocallyCompleted = Boolean(
    firebaseUser &&
    typeof window !== 'undefined' &&
    localStorage.getItem(`grobax_academic_completed_${firebaseUser.uid}`) === 'true'
  );

  // If user has not completed academic profile, prompt Academic Profile Completion
  const isAcademicProfileComplete = Boolean(
    currentUser?.role === 'admin' ||
    currentUser?.role === 'super_admin' ||
    (currentUser?.role as string) === 'staff' ||
    currentUser?.role === 'community_manager' ||
    isLocallyCompleted ||
    currentUser?.academicProfileCompleted === true
  );

  const isAdminUser = Boolean(
    currentUser?.role === 'admin' ||
      currentUser?.role === 'super_admin' ||
      (currentUser as any)?.isAdmin ||
      currentUser?.isSuperAdmin
  );

  // Listen for Service Worker notification clicks while the app is open (or preserve for post-login navigation)
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const payload = event?.data;
      if (!payload || payload.type !== 'GROBAAX_PUSH_NAVIGATE') return;
      let dest = String(payload.destination || '').trim();
      if (!dest && payload.url) {
        try {
          const parsed = new URL(payload.url, window.location.origin);
          dest = parsed.searchParams.get('push_dest') || '/home';
        } catch {
          dest = '/home';
        }
      }
      if (dest) {
        setPendingPushDestination(dest);
        setPushNavSignal((n) => n + 1);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, []);

  // Resolve pending push notification click destination ONLY after login & profile completion
  useEffect(() => {
    if (!isAuthenticated || !isProfileLoaded || !isAcademicProfileComplete) return;
    const pendingDest = consumePendingPushDestination();
    if (!pendingDest) return;
    navigateToPushDestination(pendingDest, {
      setActiveTab,
      setViewMode,
      openWalletModal,
      setCommunitySubTab,
      navigateToCommunitySubTab,
      navigateToAdminTab,
      isAdmin: isAdminUser,
    });
  }, [
    isAuthenticated,
    isProfileLoaded,
    isAcademicProfileComplete,
    pushNavSignal,
    isAdminUser,
    setActiveTab,
    setViewMode,
    openWalletModal,
    setCommunitySubTab,
    navigateToCommunitySubTab,
    navigateToAdminTab,
  ]);

  // Silently sync refreshed FCM token if permission was already granted + listen for foreground FCM messages
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid || !isAuthenticated || !isProfileLoaded) return;

    void syncPushDeviceSilentlyIfGranted(uid);

    let unsubscribeForeground: (() => void) | null = null;
    let cancelled = false;

    void subscribeForegroundFcmMessages((payload) => {
      const n = payload?.notification || {};
      const d = (payload?.data || {}) as Record<string, string>;
      window.dispatchEvent(
        new CustomEvent('grobaax_foreground_push', {
          detail: {
            notificationId: d.notificationId || payload?.messageId || '',
            title: n.title || d.title || 'Grobaax Alert',
            body: n.body || d.body || '',
            category: d.category || '',
            destination: d.destination || d.url || '/home',
          },
        })
      );
    }).then((unsub) => {
      if (cancelled) {
        unsub();
      } else {
        unsubscribeForeground = unsub;
      }
    });

    return () => {
      cancelled = true;
      if (unsubscribeForeground) unsubscribeForeground();
    };
  }, [firebaseUser?.uid, isAuthenticated, isProfileLoaded]);

  // Always start fresh at the very top of the page when entering after auth/registration,
  // completing academic profile, toggling admin/app mode, or switching top-level tabs.
  useLayoutEffect(() => {
    resetViewportToTop(true);
    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | undefined;
    rafId = window.requestAnimationFrame(() => {
      resetViewportToTop(false);
      timerId = setTimeout(() => resetViewportToTop(false), 80);
    });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId) clearTimeout(timerId);
    };
  }, [isAuthenticated, isProfileLoaded, isAcademicProfileComplete, viewMode, activeTab]);

  // If this window is the OAuth callback path, render the clean return screen that closes this tab
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/auth/callback')) {
    return <AuthCallbackReturn />;
  }

  // If user is not authenticated with Firebase, show Auth Landing Screen (Login/Register)
  if (!firebaseUser) {
    return <AuthLandingScreen />;
  }

  // If user is authenticated, but their profile document has not yet loaded for this uid,
  // show an authentic Scholar loading state instead of prematurely flashing AcademicProfileCompletionScreen
  if (!isProfileLoaded) {
    return (
      <div className="min-h-screen bg-[#050B18] text-white flex flex-col items-center justify-center p-6 space-y-4 font-sans">
        <div className="w-12 h-12 rounded-2xl bg-[#0F2761] border border-blue-500/30 flex items-center justify-center shadow-lg">
          <GraduationCap className="w-6 h-6 text-[#F5B71A]" />
        </div>
        <div className="text-center space-y-1">
          <p className="text-sm font-semibold text-white tracking-tight">
            Connecting Scholar Profile
          </p>
          <p className="text-xs text-slate-400">
            Preparing your Grobaax workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!isAcademicProfileComplete) {
    return <AcademicProfileCompletionScreen />;
  }

  // Render Admin Panel when viewMode === 'admin'
  if (viewMode === 'admin') {
    return (
      <div className="w-full min-h-screen bg-slate-50 dark:bg-[#050B18] text-slate-900 dark:text-slate-100">
        <AdminPanelLayout onReturnToUserApp={() => setViewMode('app')} />
        {/* Real-Time In-App Push Notification Toast Alerts for Admin */}
        <InAppPushToast />
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-slate-50 dark:bg-[#050B18] text-slate-900 dark:text-slate-100 selection:bg-blue-600 selection:text-white transition-colors duration-200">
      {/* Top Sticky Navigation & Header */}
      <Header onOpenAdminPanel={() => setViewMode('admin')} />

      {/* Main Tab Content View */}
      <main
        className="w-full"
        style={
          isIOS
            ? {
                paddingBottom: 'calc(4.75rem + env(safe-area-inset-bottom, 0px))',
              }
            : undefined
        }
      >
        <TabContentErrorBoundary
          activeTab={activeTab}
          onResetHome={() => setActiveTab('home', { bypassDomeConfirm: true })}
        >
          {activeTab === 'home' && <HomeTab />}
          {activeTab === 'school_dome' && (
            <div className="max-w-7xl mx-auto px-2 sm:px-5 lg:px-8 pt-2 sm:pt-3 pb-2 sm:pb-4">
              <SchoolDomeView initialTab="arena" />
            </div>
          )}
          {activeTab === 'school_dome_results' && (
            <div className="max-w-7xl mx-auto px-2 sm:px-5 lg:px-8 pt-2 sm:pt-3 pb-2 sm:pb-4">
              <SchoolDomeView initialTab="results" />
            </div>
          )}
          {activeTab === 'hints' && (
            <div className="max-w-7xl mx-auto px-2.5 sm:px-5 lg:px-8 pt-2.5 sm:pt-4 pb-6 sm:pb-8">
              <HintsView />
            </div>
          )}
          {activeTab === 'school_blog' && (() => {
            const homeInstitution =
              currentUser.institution ||
              currentUser.institutionName ||
              currentUser.academicProfile?.institutionName ||
              'Ekiti State University, Ado-Ekiti';
            const homeCategory: InstitutionCategory =
              (currentUser.institutionCategory as InstitutionCategory) ||
              (currentUser.academicProfile?.institutionCategory as InstitutionCategory) ||
              'University';
            return (
              <div className="max-w-7xl mx-auto px-2.5 sm:px-5 lg:px-8 pt-2.5 sm:pt-4 pb-8 sm:pb-10">
                <SchoolBlogPortal
                  institutionKey={homeInstitution}
                  institutionName={homeInstitution}
                  institutionCategory={homeCategory}
                  homeInstitutionName={homeInstitution}
                  backButtonLabel="Back to Home"
                  onBackToCampus={() => setActiveTab('home')}
                />
              </div>
            );
          })()}
          {activeTab === 'community' && <CommunityTab />}
        </TabContentErrorBoundary>
      </main>

      {/* Bottom Main User Navigation (Hidden, replaced by TopNavigation) */}
      <Navbar />

      {/* Wallet & Profile Modal */}
      <WalletModal />

      {/* Free User Upgrade Promo Pop-up (10-Minute Recurrence) */}
      <UpgradePromoPopup />

      {/* Real-Time In-App Push Notification Toast Alerts */}
      <InAppPushToast />

      {/* One-time non-intrusive browser notification permission prompt */}
      <PushPermissionPrompt
        userId={firebaseUser?.uid}
        enabled={Boolean(
          isAuthenticated &&
            isProfileLoaded &&
            isAcademicProfileComplete &&
            viewMode === 'app'
        )}
      />

      {/* Firebase Authentication Modal */}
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
}

function StudentAppRoot() {
  const [isMobileModalOpen, setIsMobileModalOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      try {
        window.history.scrollRestoration = 'manual';
      } catch (_) {}
    }
    resetViewportToTop(false);

    const handleOpenMobileModal = () => setIsMobileModalOpen(true);
    window.addEventListener('open_mobile_packaging_modal', handleOpenMobileModal);
    return () => window.removeEventListener('open_mobile_packaging_modal', handleOpenMobileModal);
  }, []);

  return (
    <AppProvider>
      <PWASplashScreen />
      <MainLayout />
      <PWAInstallBanner />
      <OfflineIndicator />
      <MobilePackagingModal
        isOpen={isMobileModalOpen}
        onClose={() => setIsMobileModalOpen(false)}
      />
    </AppProvider>
  );
}

export default function App() {
  if (typeof window !== 'undefined' && isCorporateAdvertisingDomain()) {
    return (
      <SWRConfig value={GROBAX_SWR_CONFIG}>
        <CorporateAdvertisingPortal />
      </SWRConfig>
    );
  }

  return (
    <SWRConfig value={GROBAX_SWR_CONFIG}>
      <StudentAppRoot />
    </SWRConfig>
  );
}
