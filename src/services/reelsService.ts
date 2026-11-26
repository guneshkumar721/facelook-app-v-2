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
  increment,
  updateDoc
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../lib/firebase';
import { ReelItem, CommentItem } from '../types';

const mapReelDoc = (docSnap: any): ReelItem => {
  const data = docSnap.data();
  const rawUrl = data.videoUrl || data.mediaUrl || '';
  const cleanUrl = typeof rawUrl === 'string'
    ? rawUrl.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, '')
    : '';
  return {
    id: docSnap.id,
    ...data,
    privacy: data.privacy || 'public',
    videoUrl: cleanUrl || rawUrl || '/uploads/default_video.mp4'
  } as ReelItem;
};

export interface ReelsQueryOptions {
  viewerUid?: string;
  friendIds?: string[];
  authorId?: string;
}

export const subscribeReelsFeed = (
  callback: (reels: ReelItem[]) => void,
  options?: ReelsQueryOptions
) => {
  const path = 'reels';
  const viewerUid = options?.viewerUid || auth.currentUser?.uid;
  if (!viewerUid) {
    callback([]);
    return () => {};
  }

  const buckets = new Map<string, Map<string, ReelItem>>();
  const emitMerged = () => {
    const merged = new Map<string, ReelItem>();
    buckets.forEach((bucket) => {
      bucket.forEach((reel, id) => {
        merged.set(id, reel);
      });
    });
    const sorted = Array.from(merged.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 50);
    callback(sorted);
  };

  const unsubscribers: Array<() => void> = [];
  const attachBucket = (key: string, q: any, logErrors = false) => {
    buckets.set(key, new Map());
    const unsub = onSnapshot(
      q,
      (snapshot: any) => {
        const nextBucket = new Map<string, ReelItem>();
        snapshot.forEach((docSnap: any) => {
          nextBucket.set(docSnap.id, mapReelDoc(docSnap));
        });
        buckets.set(key, nextBucket);
        emitMerged();
      },
      (error: any) => {
        if (logErrors) {
          handleFirestoreError(error, OperationType.GET, path, false);
        } else {
          console.warn(`[Reels Service] Scoped query notice (${key}):`, error?.code || error?.message);
        }
      }
    );
    unsubscribers.push(unsub);
  };

  if (options?.authorId) {
    if (options.authorId === viewerUid) {
      attachBucket('author_self', query(collection(db, path), where('authorId', '==', options.authorId), limit(50)), true);
    } else {
      attachBucket('author_public', query(collection(db, path), where('authorId', '==', options.authorId), where('privacy', '==', 'public'), limit(50)), true);
    }
  } else {
    attachBucket('public', query(collection(db, path), where('privacy', '==', 'public'), limit(40)), true);
    attachBucket('own', query(collection(db, path), where('authorId', '==', viewerUid), limit(30)), false);
    attachBucket('close_friends', query(collection(db, path), where('allowedViewerIds', 'array-contains', viewerUid), limit(30)), false);

    const uniqueFriends = Array.from(new Set((options?.friendIds || []).filter((id) => id && id !== viewerUid))).slice(0, 15);
    uniqueFriends.forEach((fid) => {
      attachBucket(
        `friend_${fid}`,
        query(collection(db, path), where('authorId', '==', fid), where('privacy', '==', 'friends'), limit(10)),
        false
      );
    });
  }

  return () => {
    unsubscribers.forEach((u) => {
      try {
        u();
      } catch {}
    });
  };
};

export const fetchReelsFeed = async (options?: ReelsQueryOptions): Promise<ReelItem[]> => {
  const path = 'reels';
  const viewerUid = options?.viewerUid || auth.currentUser?.uid;
  if (!viewerUid) return [];

  const merged = new Map<string, ReelItem>();
  const queries: Promise<any>[] = [
    getDocs(query(collection(db, path), where('privacy', '==', 'public'), limit(40))),
    getDocs(query(collection(db, path), where('authorId', '==', viewerUid), limit(30))),
    getDocs(query(collection(db, path), where('allowedViewerIds', 'array-contains', viewerUid), limit(30)))
  ];

  const uniqueFriends = Array.from(new Set((options?.friendIds || []).filter((id) => id && id !== viewerUid))).slice(0, 15);
  uniqueFriends.forEach((fid) => {
    queries.push(
      getDocs(query(collection(db, path), where('authorId', '==', fid), where('privacy', '==', 'friends'), limit(10)))
    );
  });

  const results = await Promise.allSettled(queries);
  results.forEach((res) => {
    if (res.status === 'fulfilled') {
      res.value.forEach((docSnap: any) => {
        merged.set(docSnap.id, mapReelDoc(docSnap));
      });
    }
  });

  const reels = Array.from(merged.values())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 50);
  console.log('[Reels Service] Explicit fetchReelsFeed count:', reels.length);
  return reels;
};

export const deleteReel = async (reelId: string) => {
  const path = `reels/${reelId}`;
  try {
    await deleteDoc(doc(db, 'reels', reelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, true);
    throw error;
  }
};

export const createNewReel = async (params: {
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  videoUrl: string;
  caption: string;
  musicTitle?: string;
  privacy?: 'public' | 'friends' | 'only_me';
  allowedViewerIds?: string[];
  templateName?: string;
  filterPreset?: 'natural' | 'cinematic' | 'warm' | 'neon' | 'noir';
  playbackSpeed?: number;
  trimStartSec?: number;
  trimEndSec?: number;
}) => {
  const path = 'reels';
  const reelId = 'reel_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  const reelRef = doc(db, path, reelId);

  // Explicit currentUser authentication check
  const currentUser = auth.currentUser;
  if (!currentUser) {
    console.error('[Firebase Auth Error] currentUser is null during createNewReel');
    const authErr: any = new Error('No authenticated user session found in Firebase Auth (currentUser is null).');
    authErr.phase = 'currentUser authentication';
    authErr.code = 'auth/no-current-user';
    throw authErr;
  }

  const rawUrl = params.videoUrl || '';
  const cleanUrl = typeof rawUrl === 'string'
    ? rawUrl.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, '')
    : '';

  const newReel: ReelItem = {
    id: reelId,
    authorId: params.authorId,
    authorName: params.authorName,
    authorAvatar: params.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${params.authorId}`,
    videoUrl: cleanUrl || rawUrl,
    caption: params.caption,
    musicTitle: params.musicTitle || 'Original Audio - ' + params.authorName,
    privacy: params.privacy || 'public',
    allowedViewerIds: params.allowedViewerIds && params.allowedViewerIds.length > 0 ? params.allowedViewerIds : undefined,
    templateName: params.templateName || undefined,
    filterPreset: params.filterPreset || 'natural',
    playbackSpeed: params.playbackSpeed || 1,
    trimStartSec: params.trimStartSec,
    trimEndSec: params.trimEndSec,
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    createdAt: new Date().toISOString()
  };

  console.log('[Firestore: setDoc starting]', {
    path: `${path}/${reelId}`,
    reelId,
    authorId: params.authorId,
    currentUserUid: currentUser.uid,
    videoUrlPrefix: params.videoUrl.substring(0, 50) + '...'
  });

  try {
    await setDoc(reelRef, removeUndefinedFields(newReel));
    console.log('[Firestore: setDoc SUCCESS]', { reelId, path: `${path}/${reelId}` });
    return newReel;
  } catch (error: any) {
    console.error('[Firestore: setDoc Error]', {
      phase: 'Firestore addDoc/setDoc',
      code: error?.code,
      message: error?.message,
      path: `${path}/${reelId}`,
      currentUserUid: currentUser.uid,
      fullError: error
    });

    handleFirestoreError(error, OperationType.CREATE, `${path}/${reelId}`, false);

    const firestoreErr: any = new Error(error?.message || `Firestore document creation failed: ${error?.code || 'unknown'}`);
    firestoreErr.phase = 'Firestore addDoc/setDoc';
    firestoreErr.code = error?.code || 'firestore/unknown';
    firestoreErr.fullError = error;
    throw firestoreErr;
  }
};

export const subscribeReelLikes = (reelId: string, callback: (likes: { userId: string; userName: string; createdAt?: string }[]) => void) => {
  const path = `reels/${reelId}/likes`;
  const q = collection(db, 'reels', reelId, 'likes');

  return onSnapshot(q, (snapshot) => {
    const list: { userId: string; userName: string; createdAt?: string }[] = [];
    snapshot.forEach(docSnap => {
      list.push(docSnap.data() as { userId: string; userName: string; createdAt?: string });
    });
    callback(list);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};

export const toggleReelLike = async (
  reelId: string, 
  userId: string, 
  userName: string,
  userAvatar?: string
) => {
  const path = `reels/${reelId}/likes/${userId}`;
  const likeRef = doc(db, 'reels', reelId, 'likes', userId);
  const reelRef = doc(db, 'reels', reelId);

  try {
    const snap = await getDoc(likeRef);
    if (snap.exists()) {
      await deleteDoc(likeRef);
      await updateDoc(reelRef, { likesCount: increment(-1) });
      return false;
    } else {
      await setDoc(likeRef, {
        userId,
        userName,
        userAvatar: userAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${userId}`,
        createdAt: new Date().toISOString()
      });
      await updateDoc(reelRef, { likesCount: increment(1) });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, true);
    throw error;
  }
};

export const checkUserReelLiked = async (reelId: string, userId: string): Promise<boolean> => {
  try {
    const likeRef = doc(db, 'reels', reelId, 'likes', userId);
    const snap = await getDoc(likeRef);
    return snap.exists();
  } catch (e) {
    return false;
  }
};

export const addReelComment = async (params: {
  reelId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
}) => {
  const commentId = 'rc_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const path = `reels/${params.reelId}/comments/${commentId}`;
  const commentRef = doc(db, 'reels', params.reelId, 'comments', commentId);
  const reelRef = doc(db, 'reels', params.reelId);

  const comment: CommentItem = {
    id: commentId,
    postId: params.reelId,
    authorId: params.authorId,
    authorName: params.authorName,
    authorAvatar: params.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${params.authorId}`,
    text: params.text,
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(commentRef, comment);
    await updateDoc(reelRef, { commentsCount: increment(1) });
    return comment;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, true);
    throw error;
  }
};

export const deleteReelComment = async (reelId: string, commentId: string) => {
  const path = `reels/${reelId}/comments/${commentId}`;
  const reelRef = doc(db, 'reels', reelId);
  try {
    await deleteDoc(doc(db, 'reels', reelId, 'comments', commentId));
    await updateDoc(reelRef, {
      commentsCount: increment(-1)
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, true);
    return false;
  }
};

export const incrementReelShares = async (reelId: string) => {
  const path = `reels/${reelId}`;
  const reelRef = doc(db, 'reels', reelId);
  try {
    await updateDoc(reelRef, {
      sharesCount: increment(1)
    });
    return true;
  } catch (error) {
    console.warn('[reelsService] incrementReelShares error:', error);
    handleFirestoreError(error, OperationType.UPDATE, path, false);
    return false;
  }
};

export const subscribeReelComments = (reelId: string, callback: (comments: CommentItem[]) => void) => {
  const path = `reels/${reelId}/comments`;
  const q = query(collection(db, 'reels', reelId, 'comments'), orderBy('createdAt', 'asc'));

  return onSnapshot(q, (snapshot) => {
    const comments: CommentItem[] = [];
    snapshot.forEach((docSnap) => {
      comments.push({ id: docSnap.id, ...docSnap.data() } as CommentItem);
    });
    callback(comments);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};


export const seedInitialReelsIfEmpty = async (userUid: string, userName: string) => {
  try {
    const snap = await getDocs(query(collection(db, 'reels'), where('privacy', '==', 'public'), limit(1)));
    if (snap.empty) {
      const sampleReels = [
        {
          videoUrl: '/uploads/default_video.mp4',
          caption: 'Sunset beach tranquility 🌊🌅 Catching golden hour on FACELOOK Reels! #ocean #travel #facelook',
          musicTitle: 'Ocean Breeze - Chill Beats'
        },
        {
          videoUrl: '/uploads/test_reel.mp4',
          caption: 'Neon city vibes under the night sky 🌃✨ What city are you watching from? #citylife #neon',
          musicTitle: 'Midnight Drive - Synthwave'
        },
        {
          videoUrl: '/uploads/default_video.mp4',
          caption: 'Experience FACELOOK short video Reels with instant playback and APK support 📱🔥',
          musicTitle: 'Future Tech - Beats Studio'
        }
      ];

      for (const reel of sampleReels) {
        await createNewReel({
          authorId: userUid,
          authorName: userName || 'FACELOOK Creator',
          videoUrl: reel.videoUrl,
          caption: reel.caption,
          musicTitle: reel.musicTitle
        });
      }
    }
  } catch (e) {
    console.warn("Could not check/seed reels:", e);
  }
};
