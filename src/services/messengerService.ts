import { 
  collection, 
  doc, 
  setDoc, 
  getDoc,
  query, 
  where, 
  orderBy, 
  onSnapshot,
  updateDoc
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ConversationItem, MessageItem } from '../types';

export const getOrCreateConversation = async (
  currentUser: { id: string; name: string; avatarUrl?: string },
  targetUser: { id: string; name: string; avatarUrl?: string }
): Promise<string> => {
  const sortedIds = [currentUser.id, targetUser.id].sort();
  const convId = `conv_${sortedIds[0]}_${sortedIds[1]}`;
  const convRef = doc(db, 'conversations', convId);

  try {
    const snap = await getDoc(convRef);
    if (!snap.exists()) {
      const newConv: ConversationItem = {
        id: convId,
        participantIds: [currentUser.id, targetUser.id],
        participantDetails: {
          [currentUser.id]: { name: currentUser.name, avatarUrl: currentUser.avatarUrl || '' },
          [targetUser.id]: { name: targetUser.name, avatarUrl: targetUser.avatarUrl || '' }
        },
        lastMessage: 'Started conversation',
        lastSenderId: currentUser.id,
        updatedAt: new Date().toISOString()
      };
      await setDoc(convRef, newConv);
    }
    return convId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${convId}`, true);
    return convId;
  }
};

export const subscribeUserConversations = (
  userId: string, 
  callback: (conversations: ConversationItem[]) => void
) => {
  const path = 'conversations';
  const q = query(
    collection(db, path), 
    where('participantIds', 'array-contains', userId)
  );

  return onSnapshot(q, (snapshot) => {
    const list: ConversationItem[] = [];
    snapshot.forEach(docSnap => {
      list.push({ id: docSnap.id, ...docSnap.data() } as ConversationItem);
    });
    list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    callback(list);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};

export const subscribeConversationMessages = (
  convId: string, 
  callback: (messages: MessageItem[]) => void
) => {
  const path = `conversations/${convId}/messages`;
  const q = query(collection(db, 'conversations', convId, 'messages'), orderBy('createdAt', 'asc'));

  return onSnapshot(q, (snapshot) => {
    const list: MessageItem[] = [];
    snapshot.forEach(docSnap => {
      list.push({ id: docSnap.id, ...docSnap.data() } as MessageItem);
    });
    callback(list);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};

export const sendMessage = async (params: {
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  mediaUrl?: string;
}) => {
  const msgId = 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const msgRef = doc(db, 'conversations', params.conversationId, 'messages', msgId);
  const convRef = doc(db, 'conversations', params.conversationId);

  const newMsg: MessageItem = {
    id: msgId,
    conversationId: params.conversationId,
    senderId: params.senderId,
    senderName: params.senderName,
    senderAvatar: params.senderAvatar || '',
    text: params.text,
    mediaUrl: params.mediaUrl || '',
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(msgRef, newMsg);
    await updateDoc(convRef, {
      lastMessage: params.text || (params.mediaUrl ? 'Sent a photo' : 'Sent an attachment'),
      lastSenderId: params.senderId,
      updatedAt: new Date().toISOString()
    });
    return newMsg;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `conversations/${params.conversationId}/messages/${msgId}`, true);
  }
};
