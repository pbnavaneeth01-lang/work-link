/**
 * @file NotificationService.ts
 * @description Persisted owner-scoped Firestore notification helpers for shift updates,
 * proof-review submissions, and admin moderation alerts.
 */

import { doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { AppNotification, NotificationType } from '../types';
import { securityGuard } from './SecurityService';

export interface CreateNotificationInput {
  recipientUid: string;
  senderUid: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedId?: string;
}

export function buildNotificationRecord(input: CreateNotificationInput): AppNotification {
  const cleanTitle = securityGuard.sanitizeInput(input.title).trim().slice(0, 140);
  const cleanBody = securityGuard.sanitizeInput(input.body).trim().slice(0, 500);
  const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    recipientUid: input.recipientUid,
    senderUid: input.senderUid,
    type: input.type,
    title: cleanTitle || 'WorkLink Notification',
    body: cleanBody || 'You have a new update.',
    ...(input.relatedId ? { relatedId: input.relatedId.slice(0, 128) } : {}),
    read: false,
    createdAt: new Date().toISOString(),
  };
}

export async function persistNotificationToFirestore(
  input: CreateNotificationInput
): Promise<AppNotification | null> {
  if (!input.recipientUid || !input.senderUid) return null;
  const record = buildNotificationRecord(input);
  try {
    await setDoc(doc(db, 'notifications', record.id), record);
    return record;
  } catch (err) {
    console.warn('Notification persist skipped:', err);
    return null;
  }
}

export async function markNotificationReadInFirestore(notifId: string): Promise<void> {
  await updateDoc(doc(db, 'notifications', notifId), { read: true });
}

export async function markAllNotificationsReadInFirestore(
  unreadIds: string[]
): Promise<void> {
  if (unreadIds.length === 0) return;
  const batch = writeBatch(db);
  for (const id of unreadIds.slice(0, 100)) {
    batch.update(doc(db, 'notifications', id), { read: true });
  }
  await batch.commit();
}
