import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  getDocs 
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../lib/firebase';
import { getApiUrl } from '../lib/api';
import { 
  ModerationRecord, 
  ReportItem, 
  BlockedUserItem, 
  AppealItem 
} from '../types';

/**
 * Subscribes to real stored moderation records for a specific user.
 * Returns only genuine database records. Never fabricates records.
 */
export const subscribeModerationRecords = (
  userId: string, 
  callback: (records: ModerationRecord[]) => void
) => {
  const path = 'moderationRecords';
  const q = query(
    collection(db, path), 
    where('userId', '==', userId)
  );

  return onSnapshot(q, (snapshot) => {
    const records: ModerationRecord[] = [];
    snapshot.forEach((docSnap) => {
      records.push({ id: docSnap.id, ...docSnap.data() } as ModerationRecord);
    });
    // Sort client-side by createdAt descending to avoid composite index requirement
    records.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    callback(records);
  }, (error) => {
    console.warn('[moderationService] subscribeModerationRecords notice:', error?.message);
    // Return empty list if collection doesn't exist yet or on read error
    callback([]);
  });
};

/**
 * Submits a report against a user, post, or reel.
 * Stored securely in Firebase Firestore `reports` collection.
 */
export const submitReport = async (reportData: {
  reporterId: string;
  reporterName?: string;
  targetType: 'user' | 'post' | 'reel';
  targetId: string;
  targetAuthorId?: string;
  targetAuthorName?: string;
  targetContentPreview?: string;
  category: ReportItem['category'];
  details?: string;
}): Promise<string> => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required to submit a report.');
  }

  const reportId = 'rep_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  const path = `reports/${reportId}`;

  const rawReport: Record<string, any> = {
    id: reportId,
    reporterId: currentUser.uid,
    reporterName: reportData.reporterName || currentUser.displayName || 'FACELOOK User',
    targetType: reportData.targetType,
    targetId: reportData.targetId,
    category: reportData.category,
    details: reportData.details ? reportData.details.trim().substring(0, 1000) : '',
    status: 'submitted',
    createdAt: new Date().toISOString()
  };

  if (reportData.targetAuthorId) rawReport.targetAuthorId = reportData.targetAuthorId;
  if (reportData.targetAuthorName) rawReport.targetAuthorName = reportData.targetAuthorName;
  if (reportData.targetContentPreview) rawReport.targetContentPreview = reportData.targetContentPreview.substring(0, 300);

  const newReport = removeUndefinedFields(rawReport) as ReportItem;

  try {
    await setDoc(doc(db, 'reports', reportId), newReport);
    console.log('[moderationService] Report securely submitted to Firestore:', reportId);
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, true);
    throw error;
  }
};

/**
 * Subscribes to reports submitted by the current user.
 */
export const subscribeUserReports = (
  userId: string,
  callback: (reports: ReportItem[]) => void
) => {
  const q = query(
    collection(db, 'reports'),
    where('reporterId', '==', userId)
  );

  return onSnapshot(q, (snapshot) => {
    const list: ReportItem[] = [];
    snapshot.forEach(docSnap => {
      list.push({ id: docSnap.id, ...docSnap.data() } as ReportItem);
    });
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    callback(list);
  }, (err) => {
    console.warn('[moderationService] subscribeUserReports notice:', err);
    callback([]);
  });
};

/**
 * Blocks a user. Stored in users/{currentUserId}/blockedUsers/{targetUserId}.
 */
export const blockUser = async (
  currentUserId: string,
  targetUser: { id: string; name: string; avatarUrl?: string }
): Promise<void> => {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== currentUserId) {
    throw new Error('Must be authenticated as the blocking user.');
  }

  const path = `users/${currentUserId}/blockedUsers/${targetUser.id}`;
  const blockData: BlockedUserItem = {
    id: targetUser.id,
    name: targetUser.name,
    avatarUrl: targetUser.avatarUrl || '',
    blockedAt: new Date().toISOString()
  };

  try {
    await setDoc(doc(db, 'users', currentUserId, 'blockedUsers', targetUser.id), removeUndefinedFields(blockData));
    console.log(`[moderationService] Blocked user ${targetUser.id}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, true);
    throw error;
  }
};

/**
 * Unblocks a user.
 */
export const unblockUser = async (
  currentUserId: string,
  targetUserId: string
): Promise<void> => {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== currentUserId) {
    throw new Error('Must be authenticated as the blocking user.');
  }

  const path = `users/${currentUserId}/blockedUsers/${targetUserId}`;
  try {
    await deleteDoc(doc(db, 'users', currentUserId, 'blockedUsers', targetUserId));
    console.log(`[moderationService] Unblocked user ${targetUserId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, true);
    throw error;
  }
};

/**
 * Subscribes to real-time blocked users list for the current user.
 */
export const subscribeBlockedUsers = (
  currentUserId: string,
  callback: (blockedUsers: BlockedUserItem[]) => void
) => {
  const path = `users/${currentUserId}/blockedUsers`;
  const q = collection(db, 'users', currentUserId, 'blockedUsers');

  return onSnapshot(q, (snapshot) => {
    const list: BlockedUserItem[] = [];
    snapshot.forEach((docSnap) => {
      list.push({ id: docSnap.id, ...docSnap.data() } as BlockedUserItem);
    });
    list.sort((a, b) => new Date(b.blockedAt).getTime() - new Date(a.blockedAt).getTime());
    callback(list);
  }, (error) => {
    console.warn('[moderationService] subscribeBlockedUsers notice:', error?.message);
    callback([]);
  });
};

/**
 * Submits an appeal for an eligible moderation record.
 */
export const submitAppeal = async (appealData: {
  userId: string;
  recordId: string;
  reason: string;
  explanation: string;
}): Promise<string> => {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== appealData.userId) {
    throw new Error('Authentication required to submit an appeal.');
  }

  const appealId = 'app_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  const path = `appeals/${appealId}`;

  const newAppeal: AppealItem = {
    id: appealId,
    userId: currentUser.uid,
    recordId: appealData.recordId,
    reason: appealData.reason,
    explanation: appealData.explanation.trim(),
    status: 'pending',
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(doc(db, 'appeals', appealId), removeUndefinedFields(newAppeal));
    console.log('[moderationService] Appeal submitted to Firestore:', appealId);
    return appealId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, true);
    throw error;
  }
};

/**
 * Subscribes to real-time appeals for the current user.
 */
export const subscribeUserAppeals = (
  userId: string,
  callback: (appeals: AppealItem[]) => void
) => {
  const q = query(
    collection(db, 'appeals'),
    where('userId', '==', userId)
  );

  return onSnapshot(q, (snapshot) => {
    const list: AppealItem[] = [];
    snapshot.forEach(docSnap => {
      list.push({ id: docSnap.id, ...docSnap.data() } as AppealItem);
    });
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    callback(list);
  }, (err) => {
    console.warn('[moderationService] subscribeUserAppeals notice:', err);
    callback([]);
  });
};

/**
 * Subscribes to all reports across the platform for Admin Moderation.
 */
export const subscribeAllReports = (
  callback: (reports: ReportItem[]) => void
) => {
  const q = collection(db, 'reports');
  return onSnapshot(q, (snapshot) => {
    const list: ReportItem[] = [];
    snapshot.forEach(docSnap => {
      list.push({ id: docSnap.id, ...docSnap.data() } as ReportItem);
    });
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    callback(list);
  }, (err) => {
    console.warn('[moderationService] subscribeAllReports notice:', err);
    callback([]);
  });
};

/**
 * Reviews and resolves a user report by Admin via server endpoint.
 */
export const reviewReport = async (
  reportId: string,
  status: 'resolved' | 'dismissed' | 'action_taken',
  resolutionNotes?: string
): Promise<void> => {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Admin authentication required.');

  const idToken = await currentUser.getIdToken();
  const res = await fetch(getApiUrl('/api/admin/moderation/review-report'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ reportId, status, resolutionNotes: resolutionNotes || '' }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to review report.');
  }
};

/**
 * Subscribes to all appeals across the platform for Admin Moderation.
 */
export const subscribeAllAppeals = (
  callback: (appeals: AppealItem[]) => void
) => {
  const q = collection(db, 'appeals');
  return onSnapshot(q, (snapshot) => {
    const list: AppealItem[] = [];
    snapshot.forEach(docSnap => {
      list.push({ id: docSnap.id, ...docSnap.data() } as AppealItem);
    });
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    callback(list);
  }, (err) => {
    console.warn('[moderationService] subscribeAllAppeals notice:', err);
    callback([]);
  });
};

/**
 * Reviews an appeal by Admin via server endpoint.
 */
export const reviewAppeal = async (
  appealId: string,
  status: 'approved' | 'rejected',
  notes?: string
): Promise<void> => {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Admin authentication required.');

  const idToken = await currentUser.getIdToken();
  const res = await fetch(getApiUrl('/api/admin/moderation/review-appeal'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ appealId, status, notes: notes || '' }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to review appeal.');
  }
};
