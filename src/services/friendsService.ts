import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  getDocs, 
  getDoc,
  query, 
  limit, 
  onSnapshot,
  increment,
  updateDoc
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { FriendItem, UserProfile } from '../types';

export const subscribeFriends = (userId: string, callback: (friends: FriendItem[]) => void) => {
  const path = `users/${userId}/friends`;
  const q = collection(db, 'users', userId, 'friends');

  return onSnapshot(q, (snapshot) => {
    const list: FriendItem[] = [];
    snapshot.forEach(docSnap => {
      const data = docSnap.data();
      list.push({
        id: docSnap.id,
        name: data.friendName || 'Friend',
        avatarUrl: data.friendAvatar,
        isFriend: true,
        isCloseFriend: Boolean(data.isCloseFriend)
      });
    });
    callback(list);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};

export const toggleCloseFriend = async (
  currentUserId: string,
  friendId: string,
  isCloseFriend: boolean
) => {
  const path = `users/${currentUserId}/friends/${friendId}`;
  try {
    await updateDoc(doc(db, 'users', currentUserId, 'friends', friendId), {
      isCloseFriend
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, true);
    throw error;
  }
};

export const subscribeFriendRequests = (userId: string, callback: (requests: any[]) => void) => {
  const path = `users/${userId}/friendRequests`;
  const q = collection(db, 'users', userId, 'friendRequests');

  return onSnapshot(q, (snapshot) => {
    const list: any[] = [];
    snapshot.forEach(docSnap => {
      list.push({ id: docSnap.id, ...docSnap.data() });
    });
    callback(list);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};

export const getAllUsersDirectory = async (currentUserId: string): Promise<UserProfile[]> => {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const users: UserProfile[] = [];
    snap.forEach(docSnap => {
      if (docSnap.id !== currentUserId) {
        users.push({ id: docSnap.id, ...docSnap.data() } as UserProfile);
      }
    });
    return users;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path, false);
    return [];
  }
};

export const checkFriendStatus = async (currentUserId: string, targetUserId: string): Promise<{
  isFriend: boolean;
  hasSentRequest: boolean;
  hasReceivedRequest: boolean;
}> => {
  try {
    const friendSnap = await getDoc(doc(db, 'users', currentUserId, 'friends', targetUserId));
    if (friendSnap.exists()) {
      return { isFriend: true, hasSentRequest: false, hasReceivedRequest: false };
    }

    const sentReqSnap = await getDoc(doc(db, 'users', targetUserId, 'friendRequests', currentUserId));
    if (sentReqSnap.exists()) {
      return { isFriend: false, hasSentRequest: true, hasReceivedRequest: false };
    }

    const receivedReqSnap = await getDoc(doc(db, 'users', currentUserId, 'friendRequests', targetUserId));
    if (receivedReqSnap.exists()) {
      return { isFriend: false, hasSentRequest: false, hasReceivedRequest: true };
    }

    return { isFriend: false, hasSentRequest: false, hasReceivedRequest: false };
  } catch {
    return { isFriend: false, hasSentRequest: false, hasReceivedRequest: false };
  }
};

export const sendFriendRequest = async (params: {
  currentUserId: string;
  currentUserName: string;
  currentUserAvatar?: string;
  targetUserId: string;
}) => {
  const path = `users/${params.targetUserId}/friendRequests/${params.currentUserId}`;
  try {
    const ref = doc(db, 'users', params.targetUserId, 'friendRequests', params.currentUserId);
    await setDoc(ref, {
      senderId: params.currentUserId,
      senderName: params.currentUserName,
      senderAvatar: params.currentUserAvatar || '',
      status: 'pending',
      createdAt: new Date().toISOString()
    });

    // Also trigger notification
    const notifRef = doc(db, 'notifications', 'notif_' + Date.now());
    await setDoc(notifRef, {
      id: notifRef.id,
      recipientId: params.targetUserId,
      senderId: params.currentUserId,
      senderName: params.currentUserName,
      senderAvatar: params.currentUserAvatar || '',
      type: 'friend_request',
      title: `${params.currentUserName} sent you a friend request.`,
      read: false,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, true);
  }
};

/**
 * Cancel an outgoing friend request sent by current user to target user
 */
export const cancelFriendRequest = async (currentUserId: string, targetUserId: string) => {
  const path = `users/${targetUserId}/friendRequests/${currentUserId}`;
  try {
    const ref = doc(db, 'users', targetUserId, 'friendRequests', currentUserId);
    await deleteDoc(ref);
  } catch (error) {
    console.error('Error cancelling friend request:', error);
    handleFirestoreError(error, OperationType.DELETE, path, false);
  }
};

/**
 * Reject / Decline an incoming friend request
 */
export const rejectFriendRequest = async (currentUserId: string, senderId: string) => {
  const path = `users/${currentUserId}/friendRequests/${senderId}`;
  try {
    const ref = doc(db, 'users', currentUserId, 'friendRequests', senderId);
    await deleteDoc(ref);
  } catch (error) {
    console.error('Error rejecting friend request:', error);
    handleFirestoreError(error, OperationType.DELETE, path, false);
  }
};

/**
 * Calculates mutual friends between current user and a target user
 */
export const getMutualFriends = async (currentUserId: string, targetUserId: string): Promise<FriendItem[]> => {
  try {
    if (!currentUserId || !targetUserId || currentUserId === targetUserId) return [];
    const myFriendsSnap = await getDocs(collection(db, 'users', currentUserId, 'friends'));
    const theirFriendsSnap = await getDocs(collection(db, 'users', targetUserId, 'friends'));

    const myFriendIds = new Set(myFriendsSnap.docs.map(d => d.id));
    const mutual: FriendItem[] = [];

    theirFriendsSnap.forEach(docSnap => {
      if (myFriendIds.has(docSnap.id) && docSnap.id !== currentUserId) {
        const data = docSnap.data();
        mutual.push({
          id: docSnap.id,
          name: data.friendName || 'Friend',
          avatarUrl: data.friendAvatar,
          isFriend: true
        });
      }
    });

    return mutual;
  } catch (e) {
    console.warn('Error fetching mutual friends:', e);
    return [];
  }
};

export const acceptFriendRequest = async (params: {
  currentUserId: string;
  currentUserName: string;
  currentUserAvatar?: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
}) => {
  try {
    // 1. Add friend to current user's friends
    await setDoc(doc(db, 'users', params.currentUserId, 'friends', params.senderId), {
      friendId: params.senderId,
      friendName: params.senderName,
      friendAvatar: params.senderAvatar || '',
      since: new Date().toISOString()
    });

    // 2. Add friend to sender's friends
    await setDoc(doc(db, 'users', params.senderId, 'friends', params.currentUserId), {
      friendId: params.currentUserId,
      friendName: params.currentUserName,
      friendAvatar: params.currentUserAvatar || '',
      since: new Date().toISOString()
    });

    // 3. Delete friend request
    await deleteDoc(doc(db, 'users', params.currentUserId, 'friendRequests', params.senderId));

    // 4. Increment counts safely
    try {
      await updateDoc(doc(db, 'users', params.currentUserId), {
        friendsCount: increment(1)
      });
      await updateDoc(doc(db, 'users', params.senderId), {
        friendsCount: increment(1)
      });
    } catch {}

    // 5. Notify sender
    const notifRef = doc(db, 'notifications', 'notif_' + Date.now());
    await setDoc(notifRef, {
      id: notifRef.id,
      recipientId: params.senderId,
      senderId: params.currentUserId,
      senderName: params.currentUserName,
      senderAvatar: params.currentUserAvatar || '',
      type: 'friend_accept',
      title: `${params.currentUserName} accepted your friend request.`,
      read: false,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error accepting friend request:', error);
  }
};

export const removeFriend = async (currentUserId: string, friendId: string) => {
  try {
    await deleteDoc(doc(db, 'users', currentUserId, 'friends', friendId));
    await deleteDoc(doc(db, 'users', friendId, 'friends', currentUserId));
    try {
      await updateDoc(doc(db, 'users', currentUserId), {
        friendsCount: increment(-1)
      });
      await updateDoc(doc(db, 'users', friendId), {
        friendsCount: increment(-1)
      });
    } catch {}
  } catch (error) {
    console.error('Error removing friend:', error);
  }
};

export const followUser = async (
  currentUserId: string, 
  targetUserId: string,
  currentUserName?: string,
  currentUserAvatar?: string
) => {
  try {
    await setDoc(doc(db, 'users', currentUserId, 'following', targetUserId), {
      followedAt: new Date().toISOString()
    });
    await setDoc(doc(db, 'users', targetUserId, 'followers', currentUserId), {
      followedAt: new Date().toISOString()
    });
    try {
      await updateDoc(doc(db, 'users', currentUserId), { followingCount: increment(1) });
      await updateDoc(doc(db, 'users', targetUserId), { followersCount: increment(1) });
    } catch {}

    // Send notification to the followed creator
    if (currentUserId !== targetUserId) {
      const notifRef = doc(db, 'notifications', 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5));
      await setDoc(notifRef, {
        id: notifRef.id,
        recipientId: targetUserId,
        senderId: currentUserId,
        senderName: currentUserName || 'A user',
        senderAvatar: currentUserAvatar || '',
        type: 'follow',
        title: `${currentUserName || 'Someone'} started following you.`,
        read: false,
        createdAt: new Date().toISOString()
      });
    }
  } catch (e) {
    console.error('Error following user:', e);
  }
};

export const unfollowUser = async (currentUserId: string, targetUserId: string) => {
  try {
    await deleteDoc(doc(db, 'users', currentUserId, 'following', targetUserId));
    await deleteDoc(doc(db, 'users', targetUserId, 'followers', currentUserId));
    try {
      await updateDoc(doc(db, 'users', currentUserId), { followingCount: increment(-1) });
      await updateDoc(doc(db, 'users', targetUserId), { followersCount: increment(-1) });
    } catch {}
  } catch (e) {
    console.error('Error unfollowing user:', e);
  }
};

export const checkFollowStatus = async (currentUserId: string, targetUserId: string): Promise<boolean> => {
  try {
    const snap = await getDoc(doc(db, 'users', currentUserId, 'following', targetUserId));
    return snap.exists();
  } catch {
    return false;
  }
};
