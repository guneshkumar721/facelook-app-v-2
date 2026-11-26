import { 
  collection, 
  doc, 
  setDoc, 
  query, 
  where,
  limit, 
  onSnapshot,
  getDocs,
  deleteDoc
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../lib/firebase';
import { StoryItem } from '../types';

export interface StoryQueryOptions {
  viewerUid?: string;
  friendIds?: string[];
}

export const subscribeStories = (
  callback: (stories: StoryItem[]) => void,
  options?: StoryQueryOptions
) => {
  const path = 'stories';
  const viewerUid = options?.viewerUid || auth.currentUser?.uid;
  if (!viewerUid) {
    callback([]);
    return () => {};
  }

  const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
  const buckets = new Map<string, Map<string, StoryItem>>();

  const emitMerged = () => {
    const nowMs = Date.now();
    const merged = new Map<string, StoryItem>();
    buckets.forEach((bucket) => {
      bucket.forEach((story, id) => {
        const createdMs = story.createdAt ? new Date(story.createdAt).getTime() : 0;
        if (!createdMs || nowMs - createdMs <= TWENTY_FOUR_HOURS_MS) {
          merged.set(id, story);
        }
      });
    });
    const sorted = Array.from(merged.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 25);
    callback(sorted);
  };

  const unsubscribers: Array<() => void> = [];
  const attachBucket = (key: string, q: any, logErrors = false) => {
    buckets.set(key, new Map());
    const unsub = onSnapshot(
      q,
      (snapshot: any) => {
        const nextBucket = new Map<string, StoryItem>();
        snapshot.forEach((docSnap: any) => {
          nextBucket.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as StoryItem);
        });
        buckets.set(key, nextBucket);
        emitMerged();
      },
      (error: any) => {
        if (logErrors) {
          handleFirestoreError(error, OperationType.GET, path, false);
        } else {
          console.warn(`[storiesService] Scoped query notice (${key}):`, error?.code || error?.message);
        }
      }
    );
    unsubscribers.push(unsub);
  };

  attachBucket('public', query(collection(db, path), where('privacy', '==', 'public'), limit(20)), true);
  attachBucket('own', query(collection(db, path), where('authorId', '==', viewerUid), limit(20)), false);
  attachBucket('close_friends', query(collection(db, path), where('allowedViewerIds', 'array-contains', viewerUid), limit(20)), false);

  const uniqueFriends = Array.from(new Set((options?.friendIds || []).filter((id) => id && id !== viewerUid))).slice(0, 15);
  uniqueFriends.forEach((fid) => {
    attachBucket(
      `friend_${fid}`,
      query(collection(db, path), where('authorId', '==', fid), where('privacy', '==', 'friends'), limit(5)),
      false
    );
  });

  return () => {
    unsubscribers.forEach((u) => {
      try {
        u();
      } catch {}
    });
  };
};

export const deleteStory = async (storyId: string) => {
  const path = `stories/${storyId}`;
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, true);
    throw error;
  }
};

export const createNewStory = async (params: {
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  mediaUrl?: string;
  text?: string;
  backgroundGradient?: string;
  privacy?: 'public' | 'friends' | 'only_me';
  allowedViewerIds?: string[];
}) => {
  const path = 'stories';
  const storyId = 'st_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const storyRef = doc(db, path, storyId);

  const newStory: StoryItem = {
    id: storyId,
    authorId: params.authorId,
    authorName: params.authorName,
    authorAvatar: params.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${params.authorId}`,
    mediaUrl: params.mediaUrl || '',
    text: params.text || '',
    backgroundGradient: params.backgroundGradient || 'from-blue-600 via-indigo-600 to-purple-600',
    privacy: params.privacy || 'friends',
    allowedViewerIds: params.allowedViewerIds && params.allowedViewerIds.length > 0 ? params.allowedViewerIds : undefined,
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(storyRef, removeUndefinedFields(newStory));
    return newStory;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${storyId}`, true);
  }
};

export const seedInitialStoriesIfEmpty = async (userUid: string, userName: string) => {
  try {
    const snap = await getDocs(query(collection(db, 'stories'), where('privacy', '==', 'public'), limit(1)));
    if (snap.empty) {
      await createNewStory({
        authorId: userUid,
        authorName: userName,
        text: 'Welcome to FACELOOK Stories! ✨ Tap here to view full screen.',
        backgroundGradient: 'from-blue-600 to-cyan-500',
        privacy: 'public'
      });
      await createNewStory({
        authorId: userUid,
        authorName: userName,
        mediaUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80',
        text: 'Weekend adventures in the mountains 🏔️',
        privacy: 'public'
      });
    }
  } catch (e) {
    console.warn("Could not seed stories:", e);
  }
};
