import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  query, 
  where,
  orderBy, 
  limit, 
  onSnapshot, 
  getDocs, 
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  increment 
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../lib/firebase';
import { GroupCommunity, GroupPostItem, GroupJoinRequest } from '../types';

const INITIAL_GROUPS_SEEDS: Omit<GroupCommunity, 'id'>[] = [
  {
    name: 'Full Stack Web & Android Developers',
    description: 'A global community of React, Firebase, and Android developers building modern social, mobile, and web applications.',
    category: 'Technology & Code',
    privacy: 'Public',
    coverUrl: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800',
    creatorId: 'community_leader',
    creatorName: 'FaceLook Engineering',
    membersCount: 42100,
    memberIds: ['community_leader'],
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString()
  },
  {
    name: 'FACELOOK Creators & Video Editors',
    description: 'Share tips on editing short video Reels, stories, and engaging social posts. Connect with brand partners and grow your creator revenue.',
    category: 'Creativity & Media',
    privacy: 'Public',
    coverUrl: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=800',
    creatorId: 'creator_lead',
    creatorName: 'Creator Relations',
    membersCount: 18500,
    memberIds: ['creator_lead'],
    createdAt: new Date(Date.now() - 86400000 * 20).toISOString()
  },
  {
    name: 'Outdoor Adventures & Hiking Club',
    description: 'Weekend hikes, national park recommendations, scenic trails, and outdoor landscape photography.',
    category: 'Travel & Outdoors',
    privacy: 'Private',
    coverUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800',
    creatorId: 'nature_guide',
    creatorName: 'Mountain Explorers',
    membersCount: 8900,
    memberIds: ['nature_guide'],
    createdAt: new Date(Date.now() - 86400000 * 15).toISOString()
  },
  {
    name: 'Startup Founders & Builders Hub',
    description: 'Collaborate with fellow entrepreneurs, share product launches, discuss monetization, and get real feedback from makers.',
    category: 'Business & Startups',
    privacy: 'Private',
    coverUrl: 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=800',
    creatorId: 'founder_hq',
    creatorName: 'FaceLook Startups',
    membersCount: 12400,
    memberIds: ['founder_hq'],
    createdAt: new Date(Date.now() - 86400000 * 10).toISOString()
  }
];

export const subscribeGroups = (
  callback: (groups: GroupCommunity[]) => void,
  viewerUid?: string
) => {
  const path = 'groups';
  const uid = viewerUid || auth.currentUser?.uid;
  if (!uid) {
    callback([]);
    return () => {};
  }

  const buckets = new Map<string, Map<string, GroupCommunity>>();
  const emitMerged = () => {
    const merged = new Map<string, GroupCommunity>();
    buckets.forEach((bucket) => {
      bucket.forEach((grp, id) => {
        merged.set(id, grp);
      });
    });
    const sorted = Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    callback(sorted);
  };

  const unsubscribers: Array<() => void> = [];
  const attachBucket = (key: string, q: any, logErrors = false) => {
    buckets.set(key, new Map());
    const unsub = onSnapshot(
      q,
      (snapshot: any) => {
        const nextBucket = new Map<string, GroupCommunity>();
        snapshot.forEach((docSnap: any) => {
          nextBucket.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as GroupCommunity);
        });
        buckets.set(key, nextBucket);
        emitMerged();
      },
      (error: any) => {
        if (logErrors) {
          handleFirestoreError(error, OperationType.GET, path, false);
        } else {
          console.warn('[Groups Service] Scoped query notice:', error?.code || error?.message);
        }
      }
    );
    unsubscribers.push(unsub);
  };

  attachBucket('public', query(collection(db, path), where('privacy', 'in', ['Public', 'public']), limit(40)), true);
  attachBucket('member', query(collection(db, path), where('memberIds', 'array-contains', uid), limit(40)), false);
  attachBucket('creator', query(collection(db, path), where('creatorId', '==', uid), limit(40)), false);

  return () => {
    unsubscribers.forEach((u) => {
      try {
        u();
      } catch {}
    });
  };
};

export const createGroup = async (data: Omit<GroupCommunity, 'id' | 'createdAt' | 'membersCount'>): Promise<GroupCommunity> => {
  const path = 'groups';
  const groupId = 'grp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const groupRef = doc(db, path, groupId);

  const newGroup: GroupCommunity = {
    ...data,
    id: groupId,
    membersCount: 1,
    memberIds: [data.creatorId],
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(groupRef, removeUndefinedFields(newGroup));
    return newGroup;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${groupId}`, true);
    throw error;
  }
};

export const toggleGroupMembership = async (groupId: string, userId: string, isJoining: boolean) => {
  const path = 'groups';
  const groupRef = doc(db, path, groupId);

  try {
    await updateDoc(groupRef, {
      memberIds: isJoining ? arrayUnion(userId) : arrayRemove(userId),
      membersCount: increment(isJoining ? 1 : -1)
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${groupId}`, true);
    throw error;
  }
};

export const subscribeGroupPosts = (groupId: string, callback: (posts: GroupPostItem[]) => void) => {
  const path = `groups/${groupId}/posts`;
  const q = query(collection(db, 'groups', groupId, 'posts'), orderBy('createdAt', 'desc'), limit(30));

  return onSnapshot(q, (snapshot) => {
    const list: GroupPostItem[] = [];
    snapshot.forEach((docSnap) => {
      list.push({ id: docSnap.id, ...docSnap.data() } as GroupPostItem);
    });
    callback(list);
  }, (error) => {
    console.warn('[Groups Service] Group posts notice:', error?.message);
  });
};

export const createGroupPost = async (groupId: string, post: Omit<GroupPostItem, 'id' | 'createdAt' | 'likesCount' | 'commentsCount'>) => {
  const path = `groups/${groupId}/posts`;
  const postId = 'gp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const postRef = doc(db, 'groups', groupId, 'posts', postId);

  const newPost: GroupPostItem = {
    ...post,
    id: postId,
    groupId,
    likesCount: 0,
    commentsCount: 0,
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(postRef, removeUndefinedFields(newPost));
    return newPost;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${postId}`, true);
    throw error;
  }
};

export const requestGroupJoin = async (
  groupId: string,
  user: { uid: string; name: string; avatarUrl?: string }
): Promise<GroupJoinRequest> => {
  const path = `groups/${groupId}/joinRequests/${user.uid}`;
  const reqRef = doc(db, 'groups', groupId, 'joinRequests', user.uid);
  const requestData: GroupJoinRequest = {
    id: user.uid,
    groupId,
    userId: user.uid,
    userName: user.name,
    userAvatar: user.avatarUrl || '',
    status: 'pending',
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(reqRef, removeUndefinedFields(requestData));
    return requestData;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, true);
    throw error;
  }
};

export const subscribeGroupJoinRequests = (
  groupId: string,
  callback: (requests: GroupJoinRequest[]) => void
) => {
  const q = query(collection(db, 'groups', groupId, 'joinRequests'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: GroupJoinRequest[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as GroupJoinRequest;
        if (data.status === 'pending') {
          list.push({ ...data, id: docSnap.id });
        }
      });
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(list);
    },
    (error) => {
      console.warn('[Groups Service] Join requests notice:', error?.code || error?.message);
      callback([]);
    }
  );
};

export const reviewGroupJoinRequest = async (
  groupId: string,
  userId: string,
  approve: boolean
) => {
  const reqRef = doc(db, 'groups', groupId, 'joinRequests', userId);
  const groupRef = doc(db, 'groups', groupId);
  try {
    await updateDoc(reqRef, {
      status: approve ? 'approved' : 'rejected',
      updatedAt: new Date().toISOString()
    });
    if (approve) {
      await updateDoc(groupRef, {
        memberIds: arrayUnion(userId),
        membersCount: increment(1),
        updatedAt: new Date().toISOString()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/joinRequests/${userId}`, true);
    throw error;
  }
};

export const seedInitialGroupsIfEmpty = async () => {
  const path = 'groups';
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) return;
  try {
    const snap = await getDocs(query(collection(db, path), where('privacy', 'in', ['Public', 'public']), limit(1)));
    if (snap.empty) {
      for (const grp of INITIAL_GROUPS_SEEDS) {
        const id = 'grp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        await setDoc(doc(db, path, id), {
          id,
          ...grp,
          creatorId: currentUid,
          memberIds: [currentUid]
        });
      }
    }
  } catch (err) {
    console.warn('[Groups Service] Seed notice:', err);
  }
};
