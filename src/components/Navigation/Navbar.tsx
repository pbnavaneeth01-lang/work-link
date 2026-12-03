import React from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage } from '../../context/LanguageContext';
import { LanguageSelector } from './LanguageSelector';
import { PWAInstallButton } from '../UI/PWAOfflineControls';
import { DEFAULT_AVATAR_URL } from '../../lib/avatarUtils';
import {
  MapPin,
  Briefcase,
  UserCheck,
  Plus,
  Sun,
  Moon,
  Clock,
  ShieldCheck,
  User,
  LogOut,
  Box,
  Sparkles,
  Bell,
} from 'lucide-react';

export const Navbar: React.FC<{
  onOpenPostJobModal: () => void;
  onOpenShiftsDrawer: () => void;
  onOpenAuthModal: () => void;
  onOpenEditProfileModal: () => void;
  onOpen3DExplorer?: () => void;
  onOpenAIHub?: () => void;
  onOpenNotifications?: () => void;
  onOpenAdminPanel?: () => void;
}> = ({
  onOpenPostJobModal,
  onOpenShiftsDrawer,
  onOpenAuthModal,
  onOpenEditProfileModal,
  onOpen3DExplorer,
  onOpenAIHub,
  onOpenNotifications,
  onOpenAdminPanel,
}) => {
  const {
    portalMode,
    setPortalMode,
    darkMode,
    toggleDarkMode,
    applications,
    currentUser,
    isAdmin,
    unreadNotificationCount,
    isDemoMode,
    logoutUser,
  } = useWorkLink();

  const { t } = useLanguage();

  const isWorker = portalMode === 'worker';
  const activeShiftsCount = applications.filter(
    (a) => a.status === 'approved' || a.status === 'shift_started'
  ).length;

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-stone-200 dark:border-slate-800 transition-colors shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        
        {/* Zone 1: Wordmark Logo */}
        <button
          onClick={() => setPortalMode(portalMode)}
          className="text-lg font-bold font-display tracking-tight text-emerald-950 dark:text-white whitespace-nowrap shrink-0 flex items-center gap-2 hover:opacity-90 transition-opacity focus:outline-none"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white font-black shadow-xs">
            <MapPin className="w-4 h-4 fill-current text-white" />
          </div>
          <span className="flex items-center gap-1.5">
            WorkLink
            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono font-bold border border-emerald-200/60 dark:border-emerald-800/40">
              {isDemoMode ? t('demoBadge') : t('brandSubtitle')}
            </span>
          </span>
        </button>

        {/* Zone 2: Portal Switcher (Desktop) */}
        <div
          role="group"
          aria-label={t('switchPortalAria')}
          className="hidden sm:flex items-center p-1 bg-stone-100 dark:bg-slate-800/80 rounded-xl text-xs font-semibold border border-stone-200/60 dark:border-slate-800"
        >
          <button
            type="button"
            onClick={() => setPortalMode('worker')}
            aria-pressed={isWorker}
            title={t('switchToWorkerTitle')}
            className={`px-3.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              isWorker
                ? 'bg-white dark:bg-slate-700 text-emerald-950 dark:text-white shadow-xs font-bold'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t('workerPortal')}</span>
          </button>

          <button
            type="button"
            onClick={() => setPortalMode('employer')}
            aria-pressed={!isWorker}
            title={t('switchToEmployerTitle')}
            className={`px-3.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              !isWorker
                ? 'bg-white dark:bg-slate-700 text-teal-950 dark:text-white shadow-xs font-bold'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-teal-700 dark:text-indigo-400" />
            <span>{t('employerPortal')}</span>
          </button>
        </div>

        {/* Zone 3: 3D Hub, AI Studio, Admin, Notifications, Profile & Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <PWAInstallButton />
          {onOpen3DExplorer && (
            <button
              type="button"
              onClick={onOpen3DExplorer}
              className="px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:text-slate-200 bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 border border-stone-200 dark:border-slate-700 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap"
              title={t('open3DTitle')}
            >
              <Box className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden lg:inline">{t('threeDSite')}</span>
            </button>
          )}

          {onOpenAIHub && (
            <button
              type="button"
              onClick={onOpenAIHub}
              className="px-2.5 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap"
              title={t('openAIHubTitle')}
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden lg:inline">{t('aiHub')}</span>
            </button>
          )}

          {isAdmin && onOpenAdminPanel && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap"
              title={t('openAdminTitle')}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span className="hidden lg:inline">{t('adminLabel')}</span>
            </button>
          )}

          {currentUser && onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={t('notificationsTitle')}
              title={t('notificationsTitle')}
              className="relative p-2 text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white rounded-lg hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                  {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                </span>
              )}
            </button>
          )}
          
          {/* User Account / Login Button */}
          {currentUser ? (
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenEditProfileModal}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-800/60 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors text-left group"
                title={t('editProfileTitle')}
              >
                <img
                  src={currentUser.avatar || DEFAULT_AVATAR_URL}
                  alt={currentUser.name}
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_AVATAR_URL;
                  }}
                  className="w-7 h-7 rounded-full object-cover border border-emerald-600"
                />
                <div className="hidden md:block text-left">
                  <div className="text-xs font-bold text-stone-900 dark:text-white flex items-center gap-1 leading-none">
                    <span>{currentUser.name}</span>
                    {currentUser.aadhaarVerified && (
                      <span title={t('verifiedAccount')}>
                        <ShieldCheck className="w-3 h-3 text-emerald-600 fill-emerald-100 dark:fill-emerald-950" />
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-slate-400 font-mono mt-0.5 truncate max-w-[130px]">
                    {currentUser.upiId ||
                      currentUser.phone ||
                      currentUser.email ||
                      t(
                        currentUser.role === 'worker'
                          ? 'workerRoleTitle'
                          : 'employerRoleTitle'
                      )}
                  </div>
                </div>
              </button>

              <button
                onClick={() => void logoutUser()}
                className="p-1.5 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-stone-100 dark:hover:bg-slate-800"
                title={t('signOut')}
                aria-label={t('signOut')}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuthModal}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg shadow-xs transition-all flex items-center gap-1.5"
            >
              <User className="w-3.5 h-3.5" />
              <span>{t('loginPortal')}</span>
            </button>
          )}

          {/* Multi-Language Selector Dropdown */}
          <LanguageSelector />

          {/* Theme Toggle Button */}
          <button
            onClick={toggleDarkMode}
            className="p-2 text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-slate-100 rounded-lg hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors focus:outline-none"
            title={darkMode ? t('switchToLight') : t('switchToDark')}
            aria-label={t('toggleColorTheme')}
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-stone-700" />}
          </button>

          {/* Primary Action Button */}
          {isWorker ? (
            <button
              onClick={onOpenShiftsDrawer}
              className="px-3 py-2 text-xs font-semibold text-stone-900 dark:text-white bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 border border-stone-200 dark:border-slate-700 rounded-lg shadow-xs transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">{t('myShifts')}</span>
              <span className="sm:hidden">{t('shiftsShort')}</span>
              {activeShiftsCount > 0 && (
                <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-full bg-emerald-700 text-white font-bold animate-pulse">
                  {activeShiftsCount}
                </span>
              )}
            </button>
          ) : (
            <button
              onClick={onOpenPostJobModal}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-700 rounded-lg shadow-xs transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('postJob')}</span>
            </button>
          )}
        </div>

      </div>

      {/* Mobile Portal Switcher Strip */}
      <div className="sm:hidden border-t border-stone-200/80 dark:border-slate-800 px-4 py-1.5 bg-stone-50/90 dark:bg-slate-900/90">
        <div
          role="group"
          aria-label={t('switchPortalAria')}
          className="grid grid-cols-2 gap-1 p-1 bg-stone-200/70 dark:bg-slate-800 rounded-xl text-xs font-semibold"
        >
          <button
            type="button"
            onClick={() => setPortalMode('worker')}
            aria-pressed={isWorker}
            className={`py-1.5 px-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              isWorker
                ? 'bg-white dark:bg-slate-700 text-emerald-950 dark:text-white shadow-xs font-bold'
                : 'text-stone-600 dark:text-slate-400'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t('workerPortal')}</span>
          </button>

          <button
            type="button"
            onClick={() => setPortalMode('employer')}
            aria-pressed={!isWorker}
            className={`py-1.5 px-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              !isWorker
                ? 'bg-white dark:bg-slate-700 text-teal-950 dark:text-white shadow-xs font-bold'
                : 'text-stone-600 dark:text-slate-400'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-teal-700 dark:text-indigo-400" />
            <span>{t('employerPortal')}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
