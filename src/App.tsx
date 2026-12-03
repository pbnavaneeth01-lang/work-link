/**
 * @file App.tsx
 * @description Root application shell with:
 *  - React.lazy + Suspense code splitting across portals, 3D Worksite Explorer, and AI Hub
 *  - Google Maps Demo Key quota-exceeded alert banner (listening to `gmp-quota-exceeded`)
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { WorkLinkProvider, useWorkLink } from './context/WorkLinkContext';
import { LanguageProvider } from './context/LanguageContext';
import { VoiceAgentProvider, useOptionalVoiceAgent } from './context/VoiceAgentContext';
import { Navbar } from './components/Navigation/Navbar';
import { AppLoadingScreen } from './components/UI/AppLoadingScreen';
import { NotificationToast } from './components/UI/NotificationToast';
import { OfflineIndicatorBanner } from './components/UI/PWAOfflineControls';
import type { JobListing } from './types';
import { AlertTriangle, X } from 'lucide-react';

// Lazy-load portals and modals to minimize the initial JavaScript bundle
const WorkerDashboard = lazy(() =>
  import('./components/Worker/WorkerDashboard').then((m) => ({ default: m.WorkerDashboard }))
);
const EmployerDashboard = lazy(() =>
  import('./components/Employer/EmployerDashboard').then((m) => ({ default: m.EmployerDashboard }))
);
const PostJobModal = lazy(() =>
  import('./components/Employer/PostJobModal').then((m) => ({ default: m.PostJobModal }))
);
const ApplicantManagerModal = lazy(() =>
  import('./components/Employer/ApplicantManagerModal').then((m) => ({
    default: m.ApplicantManagerModal,
  }))
);
const WorkerShiftsTracker = lazy(() =>
  import('./components/Worker/WorkerShiftsTracker').then((m) => ({
    default: m.WorkerShiftsTracker,
  }))
);
const AuthPortalModal = lazy(() =>
  import('./components/Auth/AuthPortalModal').then((m) => ({ default: m.AuthPortalModal }))
);
const EditProfileModal = lazy(() =>
  import('./components/Profile/EditProfileModal').then((m) => ({ default: m.EditProfileModal }))
);
const LoginPage = lazy(() =>
  import('./components/Auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const VoiceAssistant = lazy(() =>
  import('./components/UI/VoiceAssistant').then((m) => ({ default: m.VoiceAssistant }))
);

const WorkSite3DExplorer = lazy(() =>
  import('./components/Three/WorkSite3DExplorer').then((m) => ({ default: m.WorkSite3DExplorer }))
);
const WorkLinkAIStudioModal = lazy(() =>
  import('./components/AI/WorkLinkAIStudioModal').then((m) => ({
    default: m.WorkLinkAIStudioModal,
  }))
);
const NotificationsModal = lazy(() =>
  import('./components/Notifications/NotificationsModal').then((m) => ({
    default: m.NotificationsModal,
  }))
);
const AdminVerificationPanel = lazy(() =>
  import('./components/Admin/AdminVerificationPanel').then((m) => ({
    default: m.AdminVerificationPanel,
  }))
);

const WorkLinkMainContent: React.FC = () => {
  const {
    isAppLoading,
    portalMode,
    setPortalMode,
    currentUser,
    isAdmin,
    jobs,
    updateEmployerJob,
    deleteEmployerJob,
    showToast,
  } = useWorkLink();

  const [isPostJobOpen, setIsPostJobOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobListing | null>(null);
  const [isApplicantManagerOpen, setIsApplicantManagerOpen] = useState(false);
  const [isShiftsDrawerOpen, setIsShiftsDrawerOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [is3DExplorerOpen, setIs3DExplorerOpen] = useState(false);
  const [isAIHubOpen, setIsAIHubOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const voiceAgent = useOptionalVoiceAgent();

  useEffect(() => {
    if (!voiceAgent) return;
    if (isPostJobOpen) voiceAgent.setOpenModal('post_job');
    else if (isEditProfileOpen) voiceAgent.setOpenModal('edit_profile');
    else if (isApplicantManagerOpen) voiceAgent.setOpenModal('applicants');
    else if (isShiftsDrawerOpen) voiceAgent.setOpenModal('shifts');
    else if (isNotificationsOpen) voiceAgent.setOpenModal('notifications');
    else if (isAdminPanelOpen) voiceAgent.setOpenModal('admin');
    else if (is3DExplorerOpen) voiceAgent.setOpenModal('3d_explorer');
    else if (isAIHubOpen) voiceAgent.setOpenModal('ai_hub');
    else if (isAuthModalOpen) voiceAgent.setOpenModal('auth');
    else voiceAgent.setOpenModal(null);
  }, [
    voiceAgent,
    isPostJobOpen,
    isEditProfileOpen,
    isApplicantManagerOpen,
    isShiftsDrawerOpen,
    isNotificationsOpen,
    isAdminPanelOpen,
    is3DExplorerOpen,
    isAIHubOpen,
    isAuthModalOpen,
  ]);

  const closeAllModals = () => {
    setIsPostJobOpen(false);
    setEditingJob(null);
    setIsApplicantManagerOpen(false);
    setIsShiftsDrawerOpen(false);
    setIsAuthModalOpen(false);
    setIsEditProfileOpen(false);
    setIs3DExplorerOpen(false);
    setIsAIHubOpen(false);
    setIsNotificationsOpen(false);
    setIsAdminPanelOpen(false);
    voiceAgent?.endFormSession();
  };

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  if (isAppLoading) {
    return <AppLoadingScreen />;
  }

  if (!currentUser) {
    return (
      <Suspense fallback={<AppLoadingScreen />}>
        <LoginPage />
        <NotificationToast />
      </Suspense>
    );
  }

  const ownedJobs = jobs.filter((j) => j.employerId === currentUser.uid);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200 selection:bg-emerald-500 selection:text-slate-950">
      {/* Google Maps Demo Key Quota Warning Banner */}
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="bg-amber-500/15 border-b border-amber-500/40 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              <strong>Google Maps Demo API Key Quota Reached:</strong> Live map tiles or routes may fall back to offline preview until quota resets or your own Google Cloud Maps key is configured.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMapsQuotaExceeded(false)}
            aria-label="Dismiss Google Maps quota banner"
            className="p-1 rounded hover:bg-amber-500/20"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Persistent Top Navigation Bar */}
      <Navbar
        onOpenPostJobModal={() => {
          setEditingJob(null);
          setIsPostJobOpen(true);
        }}
        onOpenShiftsDrawer={() => setIsShiftsDrawerOpen(true)}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onOpenEditProfileModal={() => setIsEditProfileOpen(true)}
        onOpen3DExplorer={() => setIs3DExplorerOpen(true)}
        onOpenAIHub={() => setIsAIHubOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenAdminPanel={() => setIsAdminPanelOpen(true)}
      />

      {/* Offline & Pending Sync Indicator */}
      <OfflineIndicatorBanner onOpenSavedShifts={() => setIsShiftsDrawerOpen(true)} />

      {/* Active Role Portal (Worker or Employer) */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 min-w-0">
        <Suspense
          fallback={
            <div className="flex-1 h-full flex items-center justify-center">
              <AppLoadingScreen />
            </div>
          }
        >
          {portalMode === 'worker' ? (
            <WorkerDashboard onOpenEditProfileModal={() => setIsEditProfileOpen(true)} />
          ) : (
            <EmployerDashboard
              onOpenPostJob={() => {
                setEditingJob(null);
                setIsPostJobOpen(true);
              }}
              onOpenApplicantManager={() => setIsApplicantManagerOpen(true)}
              onEditJob={(job) => {
                setEditingJob(job);
                setIsPostJobOpen(true);
              }}
            />
          )}
        </Suspense>
      </main>

      {/* On-Demand Modals, Drawers, 3D Explorer, AI Studio Hub, Notifications, Admin & Voice Assistant */}
      <Suspense fallback={null}>
        <EditProfileModal
          isOpen={isEditProfileOpen}
          onClose={() => setIsEditProfileOpen(false)}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
        />
        <AuthPortalModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
        />
        <PostJobModal
          isOpen={isPostJobOpen}
          editingJob={editingJob}
          onClose={() => {
            setIsPostJobOpen(false);
            setEditingJob(null);
          }}
        />
        <ApplicantManagerModal
          isOpen={isApplicantManagerOpen}
          onClose={() => setIsApplicantManagerOpen(false)}
        />
        <WorkerShiftsTracker
          isOpen={isShiftsDrawerOpen}
          onClose={() => setIsShiftsDrawerOpen(false)}
        />
        <WorkSite3DExplorer
          isOpen={is3DExplorerOpen}
          onClose={() => setIs3DExplorerOpen(false)}
        />
        <WorkLinkAIStudioModal
          isOpen={isAIHubOpen}
          onClose={() => setIsAIHubOpen(false)}
        />
        <NotificationsModal
          isOpen={isNotificationsOpen}
          onClose={() => setIsNotificationsOpen(false)}
        />
        <AdminVerificationPanel
          isOpen={isAdminPanelOpen}
          onClose={() => setIsAdminPanelOpen(false)}
        />
        <VoiceAssistant
          onOpenEditProfile={() => setIsEditProfileOpen(true)}
          onOpenShifts={() => setIsShiftsDrawerOpen(true)}
          onOpenPostJob={() => {
            setPortalMode('employer');
            setEditingJob(null);
            setIsPostJobOpen(true);
          }}
          onOpenApplicants={() => {
            setPortalMode('employer');
            setIsApplicantManagerOpen(true);
          }}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onOpenAdmin={() => {
            if (isAdmin) {
              setIsAdminPanelOpen(true);
            }
          }}
          onOpenReviews={() => {
            if (portalMode === 'employer') {
              setIsApplicantManagerOpen(true);
            } else {
              setIsShiftsDrawerOpen(true);
            }
          }}
          onOpen3DExplorer={() => setIs3DExplorerOpen(true)}
          onOpenAIHub={() => setIsAIHubOpen(true)}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onCloseAllModals={closeAllModals}
          onEditLatestJob={() => {
            const firstOwned = ownedJobs[0];
            if (!firstOwned) {
              showToast('You do not have any posted jobs to edit yet.', 'info');
              return;
            }
            setPortalMode('employer');
            setEditingJob(firstOwned);
            setIsPostJobOpen(true);
          }}
          onToggleLatestJobStatus={async (requestedStatus) => {
            const target = ownedJobs[0] || (isAdmin ? jobs[0] : undefined);
            if (!target) {
              showToast('You do not have any posted shifts to update.', 'info');
              return;
            }
            const nextStatus =
              requestedStatus || (target.status === 'open' ? 'cancelled' : 'open');
            await updateEmployerJob(target.id, { status: nextStatus });
          }}
          onDeleteLatestJob={async () => {
            const target =
              ownedJobs.find((j) => j.spotsFilled === 0) ||
              ownedJobs[0] ||
              (isAdmin ? jobs[0] : undefined);
            if (!target) {
              showToast('No removable shift found.', 'info');
              return;
            }
            await deleteEmployerJob(target.id);
          }}
        />
      </Suspense>

      <NotificationToast />
    </div>
  );
};

export default function App() {
  return (
    <LanguageProvider>
      <WorkLinkProvider>
        <VoiceAgentProvider>
          <WorkLinkMainContent />
        </VoiceAgentProvider>
      </WorkLinkProvider>
    </LanguageProvider>
  );
}
