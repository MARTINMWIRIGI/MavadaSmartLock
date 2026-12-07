import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, CheckCheck, SlidersHorizontal } from 'lucide-react';
import {
  fetchInAppNotifications,
  fetchNotificationPreferences,
  markAllInAppNotificationsRead,
  markInAppNotificationRead,
  saveNotificationPreferences,
} from '../../services/commercialService';
import type { ServiceAuthContext } from '../../services/propertyService';
import type {
  InAppNotificationItem,
  NotificationCategory,
  NotificationPreferenceRecord,
  PortalSlug,
} from '../../types/portal';
import { Modal } from '../ui/Modal';

interface NotificationCenterControlProps {
  portalScope: PortalSlug;
  organisationId?: string;
  userEmail: string;
  authCtx: ServiceAuthContext;
  onNavigateTab?: (tabId: string) => void;
  onNotify: (payload: {
    tone: 'success' | 'info' | 'warning' | 'alert';
    title: string;
    message?: string;
  }) => void;
}

const CATEGORY_LABELS: { key: NotificationCategory; label: string }[] = [
  { key: 'security', label: 'Security & Tamper Alerts' },
  { key: 'device', label: 'SmartLock Connectivity & Battery' },
  { key: 'billing', label: 'Invoices & Payment Verification' },
  { key: 'access', label: 'Access & Remote Command Events' },
  { key: 'visitor', label: 'Visitor Passes & Arrivals' },
  { key: 'maintenance', label: 'Maintenance & Service Tickets' },
  { key: 'system', label: 'Platform & Account Notices' },
];

export const NotificationCenterControl: React.FC<NotificationCenterControlProps> = ({
  portalScope,
  organisationId,
  userEmail,
  authCtx,
  onNavigateTab,
  onNotify,
}) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'inbox' | 'preferences'>('inbox');
  const [items, setItems] = useState<InAppNotificationItem[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferenceRecord | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [notifs, prefRecord] = await Promise.all([
        fetchInAppNotifications(authCtx, portalScope, organisationId, userEmail),
        fetchNotificationPreferences(authCtx, portalScope, userEmail, organisationId),
      ]);
      setItems(notifs);
      setPrefs(prefRecord);
    } catch {
      // keep existing state cleanly
    }
  }, [authCtx, portalScope, organisationId, userEmail]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const unreadCount = useMemo(() => items.filter((i) => !i.isRead).length, [items]);

  const handleMarkRead = async (id: string) => {
    await markInAppNotificationRead(authCtx, id);
    await loadData();
  };

  const handleMarkAllRead = async () => {
    await markAllInAppNotificationsRead(authCtx, portalScope, organisationId);
    await loadData();
    onNotify({ tone: 'info', title: 'All In-App Notifications Marked Read' });
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefs) return;
    setSavingPrefs(true);
    try {
      const saved = await saveNotificationPreferences(authCtx, prefs);
      setPrefs(saved);
      onNotify({
        tone: 'success',
        title: 'Notification Preferences Saved',
        message: `Quiet hours ${saved.quietHoursStart} – ${saved.quietHoursEnd}`,
      });
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Unable to save preferences.',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void loadData();
        }}
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#111113] transition-colors hover:bg-slate-50 cursor-pointer shrink-0"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0E148B] px-1 text-[10px] font-semibold text-white tabular-nums">
            {unreadCount}
          </span>
        )}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Notification Center & Preferences"
        subtitle={`${unreadCount} unread alert(s) · ${userEmail}`}
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            {tab === 'inbox' ? (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                disabled={unreadCount === 0}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
                <span>Mark All Read</span>
              </button>
            ) : (
              <span className="text-xs text-slate-500">SMS gateway integration is planned for post-MVP.</span>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[38px] rounded-xl bg-[#07102E] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0C1A4B] cursor-pointer"
            >
              Close
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
            <button
              type="button"
              onClick={() => setTab('inbox')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'inbox' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Inbox ({items.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('preferences')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'preferences' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Preferences</span>
            </button>
          </div>

          {tab === 'inbox' && (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {items.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">No notifications in inbox.</p>
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    className={`py-3.5 flex items-start justify-between gap-3 ${
                      item.isRead ? 'opacity-70' : ''
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span
                          className={`font-semibold uppercase ${
                            item.severity === 'alert'
                              ? 'text-red-700'
                              : item.severity === 'warning'
                              ? 'text-amber-700'
                              : 'text-blue-700'
                          }`}
                        >
                          {item.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{item.createdAt}</span>
                        {!item.isRead && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-blue-700">Unread</span>
                          </>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-900">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-600">{item.message}</p>
                      {item.actionTab && onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigateTab(item.actionTab!);
                            setOpen(false);
                          }}
                          className="mt-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                        >
                          Open {item.actionTab} →
                        </button>
                      )}
                    </div>
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(item.id)}
                        className="shrink-0 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'preferences' && prefs && (
            <form onSubmit={handleSavePreferences} className="space-y-4">
              <div className="space-y-2 rounded-lg border border-slate-200 p-4">
                <p className="text-xs font-semibold text-slate-900">Delivery Channels</p>
                <label className="flex items-center justify-between text-xs text-slate-700 py-1 cursor-pointer">
                  <span>In-App Notification Center</span>
                  <input
                    type="checkbox"
                    checked={prefs.inAppEnabled}
                    onChange={(e) => setPrefs({ ...prefs, inAppEnabled: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-700 py-1 cursor-pointer">
                  <span>Email Summary Digest</span>
                  <input
                    type="checkbox"
                    checked={prefs.emailDigestEnabled}
                    onChange={(e) => setPrefs({ ...prefs, emailDigestEnabled: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-500 py-1 cursor-pointer">
                  <span>SMS Critical Alerts (Planned Post-MVP)</span>
                  <input
                    type="checkbox"
                    checked={prefs.smsAlertsFutureEnabled}
                    onChange={(e) =>
                      setPrefs({ ...prefs, smsAlertsFutureEnabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                </label>
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 p-4">
                <p className="text-xs font-semibold text-slate-900">Alert Categories</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CATEGORY_LABELS.filter(
                    (cat) => portalScope !== 'tenant' || cat.key !== 'billing'
                  ).map((cat) => (
                    <label
                      key={cat.key}
                      className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <span>{cat.label}</span>
                      <input
                        type="checkbox"
                        checked={prefs.categories[cat.key]}
                        onChange={(e) =>
                          setPrefs({
                            ...prefs,
                            categories: { ...prefs.categories, [cat.key]: e.target.checked },
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qh-start" className="block text-xs font-medium text-slate-700">
                    Quiet Hours Start
                  </label>
                  <input
                    id="qh-start"
                    type="time"
                    value={prefs.quietHoursStart}
                    onChange={(e) => setPrefs({ ...prefs, quietHoursStart: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="qh-end" className="block text-xs font-medium text-slate-700">
                    Quiet Hours End
                  </label>
                  <input
                    id="qh-end"
                    type="time"
                    value={prefs.quietHoursEnd}
                    onChange={(e) => setPrefs({ ...prefs, quietHoursEnd: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingPrefs}
                  className="min-h-[38px] rounded-xl bg-[#0E148B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A0F6E] cursor-pointer"
                >
                  {savingPrefs ? 'Saving...' : 'Save Notification Preferences'}
                </button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </>
  );
};
