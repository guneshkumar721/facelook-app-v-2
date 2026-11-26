import { 
  collection, 
  query, 
  where, 
  limit, 
  onSnapshot, 
  updateDoc, 
  doc,
  setDoc
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, removeUndefinedFields } from '../lib/firebase';
import { NotificationItem } from '../types';

export const subscribeUserNotifications = (
  userId: string, 
  callback: (notifications: NotificationItem[]) => void
) => {
  const path = 'notifications';
  const q = query(
    collection(db, path), 
    where('recipientId', '==', userId), 
    limit(30)
  );

  return onSnapshot(q, (snapshot) => {
    const list: NotificationItem[] = [];
    snapshot.forEach(docSnap => {
      list.push({ id: docSnap.id, ...docSnap.data() } as NotificationItem);
    });
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    callback(list);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};

export const markNotificationRead = async (notifId: string) => {
  try {
    await updateDoc(doc(db, 'notifications', notifId), {
      read: true
    });
  } catch (e) {
    console.error("Error marking notification read", e);
  }
};

export const sendNotification = async (payload: {
  recipientId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  type: 'like' | 'comment' | 'friend_request' | 'friend_accept' | 'share' | 'follow' | 'reply';
  title: string;
  link?: string;
}) => {
  // Do not notify self
  if (!payload.recipientId || payload.recipientId === payload.senderId) return;

  const notifId = 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const path = `notifications/${notifId}`;

  const item: NotificationItem = {
    id: notifId,
    recipientId: payload.recipientId,
    senderId: payload.senderId,
    senderName: payload.senderName,
    senderAvatar: payload.senderAvatar || '',
    type: payload.type as any,
    title: payload.title,
    link: payload.link,
    read: false,
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(doc(db, 'notifications', notifId), removeUndefinedFields(item));
  } catch (err) {
    console.warn('[notificationsService] sendNotification error:', err);
    handleFirestoreError(err, OperationType.CREATE, path, false);
  }
};
