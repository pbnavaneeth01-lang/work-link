/**
 * @file NotificationsModal.tsx
 * @description Owner-scoped Notifications center backed by Firestore `notifications`
 * records with per-item read tracking and bulk Mark All Read controls.
 */

import React from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useWorkLink } from '../../context/WorkLinkContext';
import { useLanguage, TranslatedText } from '../../context/LanguageContext';
import type { NotificationType } from '../../types';

function renderNotifIcon(type: NotificationType) {
  switch (type) {
    case 'application_update':
      return <UserCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
    case 'shift_checkin':
      return <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    case 'shift_completed':
      return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    case 'review_approved':
      return <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    case 'review_rejected':
      return <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
    case 'review_submitted':
      return <Sparkles className="w-4 h-4 text-amber-500" />;
    default:
      return <Bell className="w-4 h-4 text-slate-500" />;
  }
}

export const NotificationsModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const {
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useWorkLink();
  const { t } = useLanguage();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 max-w-md w-full h-full p-6 shadow-2xl overflow-y-auto flex flex-col justify-between space-y-5">
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{t('notificationsTitle')}</span>
                {unreadNotificationCount > 0 && (
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                    {unreadNotificationCount}
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('notificationsSub')}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('closeLabel')}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {unreadNotificationCount > 0 && (
            <div className="flex justify-end pt-3">
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg flex items-center gap-1.5"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{t('markAllRead')}</span>
              </button>
            </div>
          )}

          <div className="space-y-3 mt-4">
            {notifications.length === 0 ? (
              <div className="text-center py-12 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                {t('notificationsEmpty')}
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => {
                    if (!notif.read) void markNotificationRead(notif.id);
                  }}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                    notif.read
                      ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/30 opacity-80'
                      : 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/50 dark:bg-emerald-950/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                      {renderNotifIcon(notif.type)}
                      <span><TranslatedText text={notif.title} /></span>
                    </div>
                    {!notif.read && (
                      <span
                        aria-label={t('tapToMarkRead')}
                        className="w-2 h-2 rounded-full bg-emerald-600 shrink-0 mt-1.5"
                      />
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <TranslatedText text={notif.body} />
                  </p>

                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1">
                    <span>{new Date(notif.createdAt).toLocaleString()}</span>
                    {!notif.read && (
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        {t('tapToMarkRead')}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
