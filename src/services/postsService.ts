import { 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  orderBy, 
  limit, 
  onSnapshot,
  getDocs,
  getDoc,
  increment,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../lib/firebase';
import { PostItem, CommentItem, ReactionType, ReactionItem } from '../types';

const mapPostDoc = (docSnap: any): PostItem => {
  const data = docSnap.data();
  const likeCount = Math.max(0, data.likeCount ?? data.reactionCounts?.like ?? 0);
  const loveCount = Math.max(0, data.loveCount ?? data.reactionCounts?.love ?? 0);
  const hahaCount = Math.max(0, data.hahaCount ?? data.reactionCounts?.haha ?? 0);
  const wowCount = Math.max(0, data.wowCount ?? data.reactionCounts?.wow ?? 0);
  const calculatedTotal = likeCount + loveCount + hahaCount + wowCount;
  const totalLikes = data.likesCount !== undefined ? Math.max(0, data.likesCount) : calculatedTotal;

  const rawMediaUrl = data.mediaUrl || data.videoUrl || data.url || '';
  const cleanMediaUrl = typeof rawMediaUrl === 'string'
    ? rawMediaUrl.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, '')
    : '';

  const isVideo =
    data.mediaType === 'video' ||
    Boolean(data.videoUrl) ||
    /\.(mp4|mov|webm|m4v|mkv)(\?.*)?$/i.test(cleanMediaUrl) ||
    cleanMediaUrl.includes('/uploads/media_') ||
    cleanMediaUrl.includes('/uploads/test_video') ||
    cleanMediaUrl.includes('/uploads/default_video');

  const resolvedMediaType = isVideo ? 'video' : (data.mediaType || (cleanMediaUrl ? 'image' : 'none'));

  return {
    id: docSnap.id,
    ...data,
    mediaUrl: cleanMediaUrl,
    videoUrl: isVideo ? cleanMediaUrl : undefined,
    mediaType: resolvedMediaType,
    likeCount,
    loveCount,
    hahaCount,
    wowCount,
    reactionCounts: {
      like: likeCount,
      love: loveCount,
      haha: hahaCount,
      wow: wowCount
    },
    likesCount: totalLikes
  } as PostItem;
};

export interface FeedQueryOptions {
  viewerUid?: string;
  friendIds?: string[];
  authorId?: string;
  isFriend?: boolean;
}

export const subscribeFeedPosts = (
  callback: (posts: PostItem[]) => void,
  postLimit: number = 25,
  options?: FeedQueryOptions
) => {
  const path = 'posts';
  const viewerUid = options?.viewerUid || auth.currentUser?.uid;
  if (!viewerUid) {
    callback([]);
    return () => {};
  }

  const buckets = new Map<string, Map<string, PostItem>>();
  const emitMerged = () => {
    const merged = new Map<string, PostItem>();
    buckets.forEach((bucket) => {
      bucket.forEach((post, id) => {
        merged.set(id, post);
      });
    });
    const sorted = Array.from(merged.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, postLimit);
    callback(sorted);
  };

  const unsubscribers: Array<() => void> = [];
  const attachBucket = (key: string, q: any, logErrors = false) => {
    buckets.set(key, new Map());
    const unsub = onSnapshot(
      q,
      (snapshot: any) => {
        const nextBucket = new Map<string, PostItem>();
        snapshot.forEach((docSnap: any) => {
          nextBucket.set(docSnap.id, mapPostDoc(docSnap));
        });
        buckets.set(key, nextBucket);
        emitMerged();
      },
      (error: any) => {
        if (logErrors) {
          handleFirestoreError(error, OperationType.GET, path, false);
        } else {
          console.warn(`[postsService] Scoped query notice (${key}):`, error?.code || error?.message);
        }
      }
    );
    unsubscribers.push(unsub);
  };

  if (options?.authorId) {
    if (options.authorId === viewerUid) {
      attachBucket('author_self', query(collection(db, path), where('authorId', '==', options.authorId), limit(postLimit)), true);
    } else {
      attachBucket('author_public', query(collection(db, path), where('authorId', '==', options.authorId), where('privacy', '==', 'public'), limit(postLimit)), true);
      if (options.isFriend) {
        attachBucket('author_friends', query(collection(db, path), where('authorId', '==', options.authorId), where('privacy', '==', 'friends'), limit(postLimit)), false);
      }
      // Also receive Close Friends posts shared with viewerUid by this author (zero composite index)
      const authorAllowedUnsub = onSnapshot(
        query(collection(db, path), where('allowedViewerIds', 'array-contains', viewerUid), limit(postLimit)),
        (snapshot: any) => {
          const nextBucket = new Map<string, PostItem>();
          snapshot.forEach((docSnap: any) => {
            if (docSnap.data()?.authorId === options.authorId) {
              nextBucket.set(docSnap.id, mapPostDoc(docSnap));
            }
          });
          buckets.set('author_allowed', nextBucket);
          emitMerged();
        },
        (error: any) => {
          console.warn('[postsService] Scoped query notice (author_allowed):', error?.code || error?.message);
        }
      );
      buckets.set('author_allowed', new Map());
      unsubscribers.push(authorAllowedUnsub);
    }
  } else {
    attachBucket('public', query(collection(db, path), where('privacy', '==', 'public'), limit(postLimit)), true);
    attachBucket('own', query(collection(db, path), where('authorId', '==', viewerUid), limit(postLimit)), false);
    attachBucket('close_friends', query(collection(db, path), where('allowedViewerIds', 'array-contains', viewerUid), limit(postLimit)), false);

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

export const createNewPost = async (params: {
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  content: string;
  mediaType?: 'none' | 'image' | 'video';
  mediaUrl?: string;
  feeling?: string;
  privacy?: 'public' | 'friends' | 'only_me';
  allowedViewerIds?: string[];
  topic?: string;
}) => {
  const path = 'posts';
  const postId = 'post_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
  const postRef = doc(db, path, postId);

  // Explicit currentUser authentication check
  const currentUser = auth.currentUser;
  if (!currentUser) {
    console.error('[Firebase Auth Error] currentUser is null during createNewPost');
    const authErr: any = new Error('No authenticated user session found in Firebase Auth (currentUser is null).');
    authErr.phase = 'currentUser authentication';
    authErr.code = 'auth/no-current-user';
    throw authErr;
  }

  const rawMediaUrl = params.mediaUrl || '';
  const cleanMediaUrl = typeof rawMediaUrl === 'string'
    ? rawMediaUrl.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, '')
    : '';

  const isVideo = params.mediaType === 'video' || /\.(mp4|mov|webm|m4v|mkv)(\?.*)?$/i.test(cleanMediaUrl);

  const rawPost: Record<string, any> = {
    id: postId,
    authorId: params.authorId,
    authorName: params.authorName,
    authorAvatar: params.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${params.authorId}`,
    content: params.content,
    mediaType: isVideo ? 'video' : (params.mediaType || 'none'),
    mediaUrl: cleanMediaUrl,
    feeling: params.feeling || '',
    privacy: params.privacy || 'public',
    allowedViewerIds: params.allowedViewerIds && params.allowedViewerIds.length > 0 ? params.allowedViewerIds : undefined,
    topic: params.topic || undefined,
    likesCount: 0,
    likeCount: 0,
    loveCount: 0,
    hahaCount: 0,
    wowCount: 0,
    reactionCounts: {
      like: 0,
      love: 0,
      haha: 0,
      wow: 0
    },
    commentsCount: 0,
    sharesCount: 0,
    viewsCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (isVideo && cleanMediaUrl) {
    rawPost.videoUrl = cleanMediaUrl;
  }

  const newPost = removeUndefinedFields(rawPost) as PostItem;

  console.log('[Firestore: setDoc starting for post]', {
    path: `${path}/${postId}`,
    postId,
    authorId: params.authorId,
    currentUserUid: currentUser.uid
  });

  try {
    await setDoc(postRef, newPost);
    console.log('[Firestore: setDoc SUCCESS for post]', { postId, path: `${path}/${postId}` });
    return newPost;
  } catch (error: any) {
    console.error('[Firestore: setDoc Error for post]', {
      phase: 'Firestore addDoc/setDoc',
      code: error?.code,
      message: error?.message,
      path: `${path}/${postId}`,
      currentUserUid: currentUser.uid,
      fullError: error
    });
    handleFirestoreError(error, OperationType.CREATE, `${path}/${postId}`, false);
    const firestoreErr: any = new Error(error?.message || `Firestore document creation failed: ${error?.code || 'unknown'}`);
    firestoreErr.phase = 'Firestore addDoc/setDoc';
    firestoreErr.code = error?.code || 'firestore/unknown';
    firestoreErr.fullError = error;
    throw firestoreErr;
  }
};

export const deletePost = async (postId: string) => {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, true);
  }
};

export const setPostReaction = async (
  postId: string, 
  userId: string, 
  userName: string, 
  reactionType: ReactionType | null
) => {
  const likePath = `posts/${postId}/likes/${userId}`;
  const likeRef = doc(db, 'posts', postId, 'likes', userId);
  const postRef = doc(db, 'posts', postId);

  try {
    const existingSnap = await getDoc(likeRef);
    const existingData = existingSnap.exists() ? (existingSnap.data() as ReactionItem) : null;
    const prevType = existingData?.reactionType;

    if (!reactionType) {
      // Remove existing reaction
      if (prevType) {
        await deleteDoc(likeRef);
        const updates: any = {
          likesCount: increment(-1)
        };
        if (['like', 'love', 'haha', 'wow'].includes(prevType)) {
          updates[`${prevType}Count`] = increment(-1);
          updates[`reactionCounts.${prevType}`] = increment(-1);
        }
        await updateDoc(postRef, updates);
      }
    } else if (!prevType) {
      // New reaction
      const reactionPayload: ReactionItem = {
        userId,
        userName,
        reactionType,
        createdAt: new Date().toISOString()
      };
      await setDoc(likeRef, reactionPayload);
      const updates: any = {
        likesCount: increment(1)
      };
      if (['like', 'love', 'haha', 'wow'].includes(reactionType)) {
        updates[`${reactionType}Count`] = increment(1);
        updates[`reactionCounts.${reactionType}`] = increment(1);
      }
      await updateDoc(postRef, updates);

      // Trigger notification for post author
      try {
        const postSnap = await getDoc(postRef);
        if (postSnap.exists()) {
          const postAuthorId = postSnap.data()?.authorId;
          if (postAuthorId && postAuthorId !== userId) {
            const notifRef = doc(db, 'notifications', 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5));
            await setDoc(notifRef, {
              id: notifRef.id,
              recipientId: postAuthorId,
              senderId: userId,
              senderName: userName,
              type: 'like',
              title: `${userName} reacted to your post.`,
              link: `/?post=${postId}`,
              read: false,
              createdAt: new Date().toISOString()
            });
          }
        }
      } catch (err) {
        console.warn('Could not send reaction notification:', err);
      }
    } else if (prevType !== reactionType) {
      // Switched reaction type
      const reactionPayload: ReactionItem = {
        userId,
        userName,
        reactionType,
        createdAt: new Date().toISOString()
      };
      await setDoc(likeRef, reactionPayload);
      const updates: any = {};
      if (['like', 'love', 'haha', 'wow'].includes(prevType)) {
        updates[`${prevType}Count`] = increment(-1);
        updates[`reactionCounts.${prevType}`] = increment(-1);
      }
      if (['like', 'love', 'haha', 'wow'].includes(reactionType)) {
        updates[`${reactionType}Count`] = increment(1);
        updates[`reactionCounts.${reactionType}`] = increment(1);
      }
      if (Object.keys(updates).length > 0) {
        await updateDoc(postRef, updates);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, likePath, true);
  }
};

export const subscribePostLikes = (postId: string, callback: (likes: ReactionItem[]) => void) => {
  const path = `posts/${postId}/likes`;
  const q = collection(db, 'posts', postId, 'likes');

  return onSnapshot(q, (snapshot) => {
    const list: ReactionItem[] = [];
    snapshot.forEach(docSnap => {
      list.push(docSnap.data() as ReactionItem);
    });
    callback(list);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};

export const subscribePostComments = (postId: string, callback: (comments: CommentItem[]) => void) => {
  const path = `posts/${postId}/comments`;
  const q = query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'));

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

export const addPostComment = async (params: {
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
}) => {
  const commentId = 'cm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  const path = `posts/${params.postId}/comments/${commentId}`;
  const commentRef = doc(db, 'posts', params.postId, 'comments', commentId);
  const postRef = doc(db, 'posts', params.postId);

  const newComment: CommentItem = {
    id: commentId,
    postId: params.postId,
    authorId: params.authorId,
    authorName: params.authorName,
    authorAvatar: params.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${params.authorId}`,
    text: params.text,
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(commentRef, newComment);
    await updateDoc(postRef, {
      commentsCount: increment(1)
    });

    // Notify post author
    try {
      const postSnap = await getDoc(postRef);
      if (postSnap.exists()) {
        const postAuthorId = postSnap.data()?.authorId;
        if (postAuthorId && postAuthorId !== params.authorId) {
          const notifRef = doc(db, 'notifications', 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5));
          await setDoc(notifRef, {
            id: notifRef.id,
            recipientId: postAuthorId,
            senderId: params.authorId,
            senderName: params.authorName,
            senderAvatar: params.authorAvatar || '',
            type: 'comment',
            title: `${params.authorName} commented on your post: "${params.text.substring(0, 50)}${params.text.length > 50 ? '...' : ''}"`,
            link: `/?post=${params.postId}`,
            read: false,
            createdAt: new Date().toISOString()
          });
        }
      }
    } catch (e) {
      console.warn('Could not send comment notification:', e);
    }

    return newComment;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, true);
  }
};

export const deletePostComment = async (postId: string, commentId: string) => {
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId, 'comments', commentId));
    await updateDoc(doc(db, 'posts', postId), {
      commentsCount: increment(-1)
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, true);
  }
};

export const incrementPostShares = async (postId: string) => {
  const path = `posts/${postId}`;
  const postRef = doc(db, 'posts', postId);
  try {
    await updateDoc(postRef, {
      sharesCount: increment(1)
    });
    return true;
  } catch (error) {
    console.warn('[postsService] incrementPostShares error:', error);
    handleFirestoreError(error, OperationType.UPDATE, path, false);
    return false;
  }
};


// Seed initial posts if Firestore collection is fresh
export const seedInitialPostsIfEmpty = async (userUid: string, userName: string) => {
  try {
    const snap = await getDocs(query(collection(db, 'posts'), where('privacy', '==', 'public'), limit(2)));
    if (snap.empty) {
      await createNewPost({
        authorId: userUid,
        authorName: userName,
        content: "Welcome to FACELOOK! 🚀 Experience the next era of social connection with real-time posts, full HD short video Reels, interactive Messenger chat, and rich media sharing. Feel free to create your first post or reel!",
        mediaType: 'image',
        mediaUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80',
        feeling: 'celebrating 🎉',
        privacy: 'public'
      });
      await createNewPost({
        authorId: userUid,
        authorName: 'FACELOOK Official',
        content: "FACELOOK is officially live with verified real accounts, full Android APK installation readiness, and instant multi-device sync! Check out the Reels tab for short videos and Messenger for instant chat.",
        mediaType: 'image',
        mediaUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1200&auto=format&fit=crop&q=80',
        feeling: 'excited ⚡',
        privacy: 'public'
      });
    }
  } catch (e) {
    console.warn("Could not check/seed posts:", e);
  }
};

export const extractPostTopic = (post: PostItem): string => {
  if (post.topic) return post.topic.toLowerCase();
  const content = post.content || '';
  const hashtagMatch = content.match(/#([a-zA-Z0-9_]+)/);
  if (hashtagMatch && hashtagMatch[1]) {
    return hashtagMatch[1].toLowerCase();
  }
  const lower = content.toLowerCase();
  const topicKeywords = ['tech', 'ai', 'music', 'travel', 'food', 'fitness', 'gaming', 'art', 'thrift', 'market', 'coding', 'design'];
  const matched = topicKeywords.find((kw) => lower.includes(kw));
  if (matched) return matched;
  return `author:${post.authorId}`;
};

export const toggleSavePost = async (userId: string, postId: string, save: boolean) => {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      savedPostIds: save ? arrayUnion(postId) : arrayRemove(postId),
      updatedAt: new Date().toISOString()
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, false);
    return false;
  }
};

export const hideFeedPost = async (userId: string, postId: string, hide: boolean) => {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      hiddenPostIds: hide ? arrayUnion(postId) : arrayRemove(postId),
      updatedAt: new Date().toISOString()
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, false);
    return false;
  }
};

export const updateFeedTopicPreference = async (
  userId: string,
  topic: string,
  preference: 'prefer' | 'mute'
) => {
  const cleanTopic = topic.trim().toLowerCase();
  if (!cleanTopic) return false;
  const path = `users/${userId}`;
  try {
    if (preference === 'prefer') {
      await updateDoc(doc(db, 'users', userId), {
        preferredTopics: arrayUnion(cleanTopic),
        mutedTopics: arrayRemove(cleanTopic),
        updatedAt: new Date().toISOString()
      });
    } else {
      await updateDoc(doc(db, 'users', userId), {
        mutedTopics: arrayUnion(cleanTopic),
        preferredTopics: arrayRemove(cleanTopic),
        updatedAt: new Date().toISOString()
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, false);
    return false;
  }
};

export interface FeedPersonalizationOptions {
  closeFriendIds?: Set<string>;
  hiddenPostIds?: Set<string>;
  preferredTopics?: Set<string>;
  mutedTopics?: Set<string>;
}

/**
 * Intelligent Recommendation Engine:
 * Ranks and filters posts based on engagement velocity, relationship affinity, Close Friends priority, and user feedback.
 */
export const rankAndFilterFeedPosts = (
  posts: PostItem[], 
  mode: 'foryou' | 'following' | 'trending' | 'recent',
  friendIds: Set<string> = new Set(),
  followedPageIds: Set<string> = new Set(),
  personalization?: FeedPersonalizationOptions
): PostItem[] => {
  const hiddenIds = personalization?.hiddenPostIds;
  const closeFriendIds = personalization?.closeFriendIds;
  const preferredTopics = personalization?.preferredTopics;
  const mutedTopics = personalization?.mutedTopics;

  const nonHidden = hiddenIds && hiddenIds.size > 0
    ? posts.filter(p => !hiddenIds.has(p.id))
    : posts;

  if (mode === 'recent') {
    return [...nonHidden].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  if (mode === 'following') {
    const filtered = nonHidden.filter(p => friendIds.has(p.authorId) || followedPageIds.has(p.authorId) || (closeFriendIds?.has(p.authorId) ?? false));
    return filtered.length > 0 
      ? filtered.sort((a, b) => {
          const aClose = closeFriendIds?.has(a.authorId) ? 1 : 0;
          const bClose = closeFriendIds?.has(b.authorId) ? 1 : 0;
          if (aClose !== bClose) return bClose - aClose;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        })
      : nonHidden.slice(0, 5); // Fallback to avoid empty state if new user has no friends yet
  }

  if (mode === 'trending') {
    return [...nonHidden].sort((a, b) => {
      const aEngagement = (a.likesCount || 0) * 2 + (a.commentsCount || 0) * 3 + (a.sharesCount || 0) * 4;
      const bEngagement = (b.likesCount || 0) * 2 + (b.commentsCount || 0) * 3 + (b.sharesCount || 0) * 4;
      return bEngagement - aEngagement;
    });
  }

  // 'foryou' Mode: Personalized Engagement + Close Friends + Topic Preferences + Temporal Decay
  const now = Date.now();
  return [...nonHidden].sort((a, b) => {
    const aHoursOld = Math.max(0.1, (now - new Date(a.createdAt).getTime()) / (1000 * 3600));
    const bHoursOld = Math.max(0.1, (now - new Date(b.createdAt).getTime()) / (1000 * 3600));

    const aTopic = extractPostTopic(a);
    const bTopic = extractPostTopic(b);

    const aTopicBoost = (preferredTopics?.has(aTopic) ? 35 : 0) - (mutedTopics?.has(aTopic) ? 60 : 0);
    const bTopicBoost = (preferredTopics?.has(bTopic) ? 35 : 0) - (mutedTopics?.has(bTopic) ? 60 : 0);

    const aAffinity =
      (friendIds.has(a.authorId) ? 45 : 0) +
      (closeFriendIds?.has(a.authorId) ? 40 : 0) +
      (followedPageIds.has(a.authorId) ? 25 : 0) +
      aTopicBoost;
    const bAffinity =
      (friendIds.has(b.authorId) ? 45 : 0) +
      (closeFriendIds?.has(b.authorId) ? 40 : 0) +
      (followedPageIds.has(b.authorId) ? 25 : 0) +
      bTopicBoost;

    const aEngagement = Math.max(1, (a.likesCount || 0) * 3 + (a.commentsCount || 0) * 5 + (a.sharesCount || 0) * 8 + aAffinity);
    const bEngagement = Math.max(1, (b.likesCount || 0) * 3 + (b.commentsCount || 0) * 5 + (b.sharesCount || 0) * 8 + bAffinity);

    // Time decay formula
    const aScore = aEngagement / Math.pow(aHoursOld + 2, 1.3);
    const bScore = bEngagement / Math.pow(bHoursOld + 2, 1.3);

    return bScore - aScore;
  });
};
