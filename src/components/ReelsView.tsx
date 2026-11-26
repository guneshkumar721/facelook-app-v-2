import React, { useState, useEffect, useRef } from 'react';
import { 
  Heart, 
  MessageCircle, 
  Share2, 
  Music, 
  Plus, 
  Volume2, 
  VolumeX, 
  Play, 
  Pause, 
  X, 
  Send, 
  Check, 
  Sparkles, 
  Video, 
  AlertCircle,
  RotateCw,
  List,
  ShieldAlert,
  Flag,
  Star,
  Sliders,
  Scissors,
  Gauge,
  Wand2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ReelItem, CommentItem, BlockedUserItem } from '../types';
import { 
  subscribeReelsFeed, 
  fetchReelsFeed,
  toggleReelLike, 
  checkUserReelLiked, 
  subscribeReelLikes,
  addReelComment, 
  deleteReelComment,
  subscribeReelComments, 
  incrementReelShares,
  createNewReel, 
  seedInitialReelsIfEmpty 
} from '../services/reelsService';
import { subscribeBlockedUsers } from '../services/moderationService';
import { subscribeFriends } from '../services/friendsService';
import { incrementReelView } from '../services/monetizationService';
import { uploadMediaFile } from '../lib/storage';
import { ReportModal } from './ReportModal';
import { SendStarsModal } from './SendStarsModal';
import { ShareToMessengerModal, SharePayload } from './ShareToMessengerModal';

const REEL_FILTER_STYLES: Record<'natural' | 'cinematic' | 'warm' | 'neon' | 'noir', { label: string; css: string }> = {
  natural: { label: 'Natural', css: 'none' },
  cinematic: { label: 'Cinematic', css: 'contrast(1.14) saturate(1.18) brightness(0.95)' },
  warm: { label: 'Golden', css: 'sepia(0.28) saturate(1.25) brightness(1.04)' },
  neon: { label: 'Neon Pop', css: 'saturate(1.6) contrast(1.16) hue-rotate(-10deg)' },
  noir: { label: 'Noir B&W', css: 'grayscale(1) contrast(1.25)' }
};

const REEL_TEMPLATES: Array<{
  id: string;
  label: string;
  caption: string;
  music: string;
  filter: 'natural' | 'cinematic' | 'warm' | 'neon' | 'noir';
  speed: number;
}> = [
  {
    id: 'AI Remix ✨',
    label: 'AI Remix ✨',
    caption: 'Reimagined with AI ✨ #airemix #facelook',
    music: 'Future Beats - AI Mix',
    filter: 'neon',
    speed: 1
  },
  {
    id: 'Thrift Finds 🛍️',
    label: 'Thrift Finds 🛍️',
    caption: 'Thrift store treasure find 🛍️ #thrift #style',
    music: 'Indie LoFi - Chill Vibes',
    filter: 'warm',
    speed: 1
  },
  {
    id: 'Daily Vlog 📸',
    label: 'Daily Vlog 📸',
    caption: 'A quick slice of my day 📸 #dailyvlog',
    music: 'Sunny Morning - Acoustic',
    filter: 'natural',
    speed: 1
  },
  {
    id: 'Quick Tips 💡',
    label: 'Quick Tips 💡',
    caption: '30-second tip you need today 💡 #howto #tips',
    music: 'Focus Groove - Studio',
    filter: 'cinematic',
    speed: 1.25
  },
  {
    id: 'Travel Vibes 🌍',
    label: 'Travel Vibes 🌍',
    caption: 'Chasing new horizons 🌍 #travel #explore',
    music: 'Horizon - Ambient',
    filter: 'cinematic',
    speed: 1
  }
];

export interface ReelsViewProps {
  onOpenProfile: (uid: string) => void;
  initialOpenCreate?: boolean;
  onCloseCreate?: () => void;
  initialReelId?: string | null;
  onOpenChatWithUser?: (user: { id: string; name: string; avatarUrl?: string }) => void;
}

export const ReelsView: React.FC<ReelsViewProps> = ({ 
  onOpenProfile, 
  initialOpenCreate = false, 
  onCloseCreate,
  initialReelId,
  onOpenChatWithUser
}) => {
  const { currentUser, profile } = useAuth();
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [currentReelIndex, setCurrentReelIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [activeReelLikes, setActiveReelLikes] = useState<{ userId: string; userName: string; createdAt?: string }[]>([]);
  const [submittingLike, setSubmittingLike] = useState(false);
  const [likeError, setLikeError] = useState('');
  const [shareError, setShareError] = useState('');
  
  // Moderation state
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserItem[]>([]);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showSendStars, setShowSendStars] = useState(false);
  
  // Feedback & Playback states
  const [successMessage, setSuccessMessage] = useState('');
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [showReelsList, setShowReelsList] = useState(false);
  const [refreshingFeed, setRefreshingFeed] = useState(false);

  // Comments panel
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState('');

  // Create Reel modal
  const [showCreateModal, setShowCreateModal] = useState(initialOpenCreate);
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [newCaption, setNewCaption] = useState('');
  const [newMusic, setNewMusic] = useState('');
  const [newPrivacy, setNewPrivacy] = useState<'public' | 'friends' | 'close_friends' | 'only_me'>('public');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [selectedFilter, setSelectedFilter] = useState<'natural' | 'cinematic' | 'warm' | 'neon' | 'noir'>('natural');
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [trimStartSec, setTrimStartSec] = useState<number>(0);
  const [trimEndSec, setTrimEndSec] = useState<number>(0);
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [closeFriendIds, setCloseFriendIds] = useState<string[]>([]);
  const [shareMessengerItem, setShareMessengerItem] = useState<SharePayload | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  // Sync with prop
  useEffect(() => {
    if (initialOpenCreate) {
      setCreateError('');
      setFirebaseDebugError(null);
      setShowCreateModal(true);
    }
  }, [initialOpenCreate]);

  const [creatingReel, setCreatingReel] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [createError, setCreateError] = useState('');
  const [firebaseDebugError, setFirebaseDebugError] = useState<{
    phase: string;
    code: string;
    message: string;
    status?: number;
    serverResponse?: string;
    currentUserUid?: string | null;
    currentUserEmail?: string | null;
    fileInfo?: { name: string; size: number; type: string };
    timestamp: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartY = useRef<number | null>(null);

  // Relative time helper for comments & feeds
  const formatRelativeTime = (isoString?: string) => {
    if (!isoString) return 'Just now';
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d`;
  };

  // Subscribe to friends & blocked users
  useEffect(() => {
    if (!currentUser) {
      setFriendIds([]);
      setBlockedUsers([]);
      return;
    }
    const unsubBlocked = subscribeBlockedUsers(currentUser.uid, setBlockedUsers);
    const unsubFriends = subscribeFriends(currentUser.uid, (friends) => {
      setFriendIds(friends.map((f) => f.id));
      setCloseFriendIds(friends.filter((f) => f.isCloseFriend).map((f) => f.id));
    });
    seedInitialReelsIfEmpty(currentUser.uid, profile?.name || 'FACELOOK Creator');
    return () => {
      unsubBlocked();
      unsubFriends();
    };
  }, [currentUser, profile]);

  const friendIdsKey = [...friendIds].sort().join(',');

  // Subscribe to privacy-scoped real-time reels
  useEffect(() => {
    if (!currentUser) {
      setReels([]);
      return;
    }
    const friendsList = friendIdsKey ? friendIdsKey.split(',').filter(Boolean) : [];
    const unsubReels = subscribeReelsFeed(
      (updatedReels) => {
        setReels(updatedReels);
      },
      { viewerUid: currentUser.uid, friendIds: friendsList }
    );
    return () => unsubReels();
  }, [currentUser, friendIdsKey]);

  const visibleReels = reels.filter(r => !blockedUsers.some(b => b.id === r.authorId));
  const activeReel = visibleReels[currentReelIndex] || null;

  useEffect(() => {
    if (!initialReelId || visibleReels.length === 0) return;
    const foundIdx = visibleReels.findIndex((r) => r.id === initialReelId);
    if (foundIdx >= 0) {
      setCurrentReelIndex(foundIdx);
    }
  }, [initialReelId, visibleReels.length]);

  // Manual Feed Refresh
  const handleManualRefresh = async () => {
    if (!currentUser) return;
    setRefreshingFeed(true);
    try {
      const freshReels = await fetchReelsFeed({
        viewerUid: currentUser.uid,
        friendIds
      });
      setReels(freshReels);
      setCurrentReelIndex(0);
      setSuccessMessage(`Feed refreshed (${freshReels.length} Reels loaded)`);
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err: any) {
      console.error('[ReelsView] Refresh failed:', err);
    } finally {
      setRefreshingFeed(false);
    }
  };

  // Subscribe to real-time likes for active reel
  useEffect(() => {
    if (!activeReel) {
      setActiveReelLikes([]);
      return;
    }
    const unsub = subscribeReelLikes(activeReel.id, (loadedLikes) => {
      setActiveReelLikes(loadedLikes);
      const isUserLiked = Boolean(currentUser && loadedLikes.some(l => l.userId === currentUser.uid));
      setLikedMap(prev => ({ ...prev, [activeReel.id]: isUserLiked }));
    });
    return () => unsub();
  }, [activeReel?.id, currentUser]);

  // Subscribe to comments for active reel
  useEffect(() => {
    if (!activeReel) return;
    const unsub = subscribeReelComments(activeReel.id, setComments);
    return () => unsub();
  }, [activeReel?.id]);

  // Auto-play active video safely on reel change & track organic view
  useEffect(() => {
    setVideoError('');
    if (activeReel?.id) {
      incrementReelView(activeReel.id);
    }
    if (videoRef.current) {
      videoRef.current.currentTime = activeReel?.trimStartSec || 0;
      videoRef.current.playbackRate = activeReel?.playbackSpeed || 1;
      videoRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(() => {
        setIsPlaying(false);
      });
    }
  }, [currentReelIndex, activeReel?.id, activeReel?.playbackSpeed, activeReel?.trimStartSec]);

  useEffect(() => {
    if (previewVideoRef.current) {
      previewVideoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, newVideoUrl]);

  const togglePlayPause = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleNextReel = () => {
    if (visibleReels.length <= 1) return;
    if (currentReelIndex < visibleReels.length - 1) {
      setCurrentReelIndex(prev => prev + 1);
    } else {
      setCurrentReelIndex(0); // Loop to beginning
    }
  };

  const handlePrevReel = () => {
    if (visibleReels.length <= 1) return;
    if (currentReelIndex > 0) {
      setCurrentReelIndex(prev => prev - 1);
    } else {
      setCurrentReelIndex(visibleReels.length - 1); // Loop to end
    }
  };

  // Touch Swipe Handlers for Mobile Navigation
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const diff = touchStartY.current - e.changedTouches[0].clientY;
    if (diff > 50) {
      // Swiped UP -> Next Reel
      handleNextReel();
    } else if (diff < -50) {
      // Swiped DOWN -> Previous Reel
      handlePrevReel();
    }
    touchStartY.current = null;
  };

  const isCurrentReelLiked = Boolean(
    currentUser && (likedMap[activeReel?.id || ''] || activeReelLikes.some(l => l.userId === currentUser.uid))
  );

  const activeReelLikesCount = activeReel
    ? Math.max(activeReel.likesCount || 0, activeReelLikes.length)
    : 0;

  const handleLike = async () => {
    if (!currentUser) {
      setLikeError('Please log in to like this Reel.');
      setTimeout(() => setLikeError(''), 4000);
      return;
    }
    if (!activeReel || submittingLike) return;

    setSubmittingLike(true);
    setLikeError('');

    const previouslyLiked = isCurrentReelLiked;
    const prevLikes = [...activeReelLikes];

    // Optimistic toggle
    setLikedMap(prev => ({ ...prev, [activeReel.id]: !previouslyLiked }));
    if (previouslyLiked) {
      setActiveReelLikes(prev => prev.filter(l => l.userId !== currentUser.uid));
    } else {
      setActiveReelLikes(prev => [
        ...prev.filter(l => l.userId !== currentUser.uid),
        {
          userId: currentUser.uid,
          userName: profile?.name || currentUser.displayName || 'Member',
          createdAt: new Date().toISOString()
        }
      ]);
    }
    setReels(prev => prev.map(r => {
      if (r.id === activeReel.id) {
        return {
          ...r,
          likesCount: Math.max(0, (r.likesCount || 0) + (previouslyLiked ? -1 : 1))
        };
      }
      return r;
    }));

    try {
      await toggleReelLike(
        activeReel.id, 
        currentUser.uid, 
        profile?.name || currentUser.displayName || 'Member',
        profile?.avatarUrl || currentUser.photoURL || undefined
      );
    } catch (err: any) {
      // Revert on error
      setLikedMap(prev => ({ ...prev, [activeReel.id]: previouslyLiked }));
      setActiveReelLikes(prevLikes);
      setReels(prev => prev.map(r => {
        if (r.id === activeReel.id) {
          return {
            ...r,
            likesCount: Math.max(0, (r.likesCount || 0) + (previouslyLiked ? 1 : -1))
          };
        }
        return r;
      }));
      setLikeError(err?.message || 'Failed to update like. Please try again.');
      setTimeout(() => setLikeError(''), 4000);
    } finally {
      setSubmittingLike(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setCommentError('Please log in to add a comment.');
      return;
    }
    if (!activeReel || !commentText.trim() || submittingComment) return;

    setSubmittingComment(true);
    setCommentError('');
    const text = commentText.trim();
    try {
      await addReelComment({
        reelId: activeReel.id,
        authorId: currentUser.uid,
        authorName: profile?.name || currentUser.displayName || 'Member',
        text,
        authorAvatar: profile?.avatarUrl || currentUser.photoURL || undefined
      });
      setCommentText('');
      setReels(prev => prev.map(r => {
        if (r.id === activeReel.id) {
          return { ...r, commentsCount: (r.commentsCount || 0) + 1 };
        }
        return r;
      }));
    } catch (err: any) {
      setCommentError(err?.message || 'Failed to post comment. Please try again.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteReelComment = async (commentId: string) => {
    if (!activeReel) return;
    try {
      await deleteReelComment(activeReel.id, commentId);
      setReels(prev => prev.map(r => {
        if (r.id === activeReel.id) {
          return { ...r, commentsCount: Math.max(0, (r.commentsCount || 0) - 1) };
        }
        return r;
      }));
    } catch (err: any) {
      setCommentError('Failed to delete comment.');
    }
  };

  const handleShareReel = async () => {
    if (!activeReel) return;
    setShareError('');
    const shareUrl = `${window.location.origin}/?reel=${activeReel.id}`;
    const shareTitle = `FACELOOK Reel by ${activeReel.authorName}`;
    const shareText = activeReel.caption ? activeReel.caption.substring(0, 100) : 'Watch this Reel on FACELOOK!';

    let shareSuccess = false;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl
        });
        shareSuccess = true;
      } catch (err: any) {
        if (err.name === 'AbortError') {
          return;
        }
        try {
          await navigator.clipboard.writeText(shareUrl);
          setCopiedLink(true);
          setTimeout(() => setCopiedLink(false), 2500);
          shareSuccess = true;
        } catch {
          setShareError('Could not share or copy link.');
          setTimeout(() => setShareError(''), 4000);
          return;
        }
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
        shareSuccess = true;
      } catch {
        setShareError('Failed to copy link to clipboard.');
        setTimeout(() => setShareError(''), 4000);
        return;
      }
    }

    if (shareSuccess) {
      setReels(prev => prev.map(r => {
        if (r.id === activeReel.id) {
          return { ...r, sharesCount: (r.sharesCount || 0) + 1 };
        }
        return r;
      }));
      if (currentUser) {
        incrementReelShares(activeReel.id).catch(() => {});
      }
    }
  };

  const handleCreateReel = async () => {
    setCreateError('');
    setFirebaseDebugError(null);

    // 1. Explicit currentUser authentication check
    if (!currentUser) {
      const errInfo = {
        phase: 'currentUser authentication',
        code: 'auth/no-current-user',
        message: 'No active Firebase Auth user session. currentUser is null.',
        currentUserUid: null,
        currentUserEmail: null,
        timestamp: new Date().toLocaleTimeString()
      };
      console.error('[Firebase Auth Debug Error] User is not authenticated:', errInfo);
      setFirebaseDebugError(errInfo);
      setCreateError('Authentication error: You must be logged into Firebase to publish a Reel.');
      return;
    }

    if (!newVideoUrl.trim() && !selectedVideoFile) {
      setCreateError('Please select a video from your device to share.');
      return;
    }
    if (!newCaption.trim()) {
      setCreateError('Please write a caption for your Reel.');
      return;
    }

    setCreatingReel(true);
    setUploadProgress(0);

    try {
      let finalVideoUrl = newVideoUrl.trim();

      // 2. Video Upload from Device
      if (selectedVideoFile) {
        setUploadProgress(5);
        console.log('[ReelsView] Uploading video from device:', {
          fileName: selectedVideoFile.name,
          fileSize: selectedVideoFile.size,
          fileType: selectedVideoFile.type,
          uid: currentUser.uid
        });

        try {
          const uploadResult = await uploadMediaFile(selectedVideoFile, 'reels', (progress) => {
            setUploadProgress(progress);
          });
          finalVideoUrl = uploadResult.url;
          console.log('[ReelsView] Video upload completed successfully:', uploadResult.url);
        } catch (storageErr: any) {
          console.error('[ReelsView Video Upload Error]:', storageErr);
          setCreateError(storageErr?.message || 'Video upload failed. Please try again.');
          return;
        }
      }

      // 3. Firestore createNewReel
      console.log('[ReelsView] Saving Reel to Firestore...');
      let createdReel: ReelItem | null = null;
      const isCloseFriendsPrivacy = newPrivacy === 'close_friends';
      const resolvedPrivacy: 'public' | 'friends' | 'only_me' = isCloseFriendsPrivacy ? 'only_me' : newPrivacy;
      const allowedViewerIds = isCloseFriendsPrivacy
        ? Array.from(new Set([currentUser.uid, ...closeFriendIds]))
        : undefined;
      try {
        createdReel = await createNewReel({
          authorId: currentUser.uid,
          authorName: profile?.name || currentUser.displayName || 'Creator',
          authorAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
          videoUrl: finalVideoUrl,
          caption: newCaption.trim(),
          musicTitle: newMusic.trim() || 'Original Audio - ' + (profile?.name || 'Creator'),
          privacy: resolvedPrivacy,
          allowedViewerIds,
          templateName: selectedTemplate || undefined,
          filterPreset: selectedFilter,
          playbackSpeed,
          trimStartSec: trimStartSec > 0 ? trimStartSec : undefined,
          trimEndSec: trimEndSec > trimStartSec ? trimEndSec : undefined
        });
        console.log('[ReelsView] Firestore createNewReel succeeded with ID:', createdReel.id);
      } catch (firestoreErr: any) {
        console.error('[ReelsView Firestore Error]:', firestoreErr);
        setCreateError(firestoreErr?.message || 'Firestore document creation failed.');
        return;
      }

      // 4. Update local feed immediately & select the new reel at index 0
      if (createdReel) {
        const item = createdReel;
        setReels(prev => [item, ...prev.filter(r => r.id !== item.id)]);
        setCurrentReelIndex(0);
        setVideoError('');
        setSuccessMessage(`🎉 Reel published successfully! Created in Firestore and now playing.`);
        setTimeout(() => setSuccessMessage(''), 6000);
      }

      // Success! Reset state and close modal ONLY after successful write
      setShowCreateModal(false);
      onCloseCreate?.();
      setNewVideoUrl('');
      setSelectedVideoFile(null);
      setNewCaption('');
      setNewMusic('');
      setNewPrivacy('public');
      setSelectedTemplate('');
      setSelectedFilter('natural');
      setPlaybackSpeed(1);
      setTrimStartSec(0);
      setTrimEndSec(0);
      setUploadProgress(null);
      setCreateError('');
      setFirebaseDebugError(null);
    } catch (err: any) {
      console.error("[ReelsView Unexpected Publish Error]:", err);
      const msg = err?.message || (typeof err === 'string' ? err : 'Failed to publish Reel');
      setCreateError(`Publish failed: ${msg}`);
    } finally {
      setCreatingReel(false);
      setUploadProgress(null);
    }
  };

  const handleVideoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCreateError('');
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('video/')) {
        setCreateError('Please select a valid video file (.mp4, .webm, .mov, etc.)');
        return;
      }
      setSelectedVideoFile(file);
      const localUrl = URL.createObjectURL(file);
      setNewVideoUrl(localUrl);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-2 sm:p-4 min-h-[calc(100vh-3.5rem)] relative">
      {/* Top Action Bar */}
      <div className="w-full max-w-md flex items-center justify-between mb-3 px-2 gap-2">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-xl text-gray-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-red-500" />
            FACELOOK Reels
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Refresh Button */}
          <button
            onClick={handleManualRefresh}
            disabled={refreshingFeed}
            className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
            title="Refresh Reels"
          >
            <RotateCw className={`w-4 h-4 ${refreshingFeed ? 'animate-spin text-red-500' : ''}`} />
          </button>

          {/* Browse All Reels Button */}
          <button
            onClick={() => setShowReelsList(true)}
            className="flex items-center gap-1 bg-gray-100 dark:bg-[#3a3b3c] hover:bg-gray-200 dark:hover:bg-[#4e4f50] text-gray-800 dark:text-gray-200 font-bold text-xs px-2.5 py-1.5 rounded-full transition-transform active:scale-95 cursor-pointer"
            title="Browse all published reels"
          >
            <List className="w-3.5 h-3.5" />
            <span>All ({visibleReels.length})</span>
          </button>

          {/* Create Reel Button */}
          <button
            onClick={() => {
              setCreateError('');
              setShowCreateModal(true);
            }}
            className="flex items-center gap-1.5 bg-gradient-to-r from-red-600 to-pink-600 hover:opacity-95 text-white font-bold text-xs px-3.5 py-1.5 rounded-full shadow-md transition-transform active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Create Reel</span>
          </button>
        </div>
      </div>

      {/* Success Notification Banner */}
      {successMessage && (
        <div className="w-full max-w-md mb-3 bg-emerald-50 dark:bg-emerald-950/80 border-2 border-emerald-500 text-emerald-900 dark:text-emerald-100 px-3.5 py-2.5 rounded-xl text-xs flex items-center justify-between shadow-lg transition-all animate-fadeIn">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-semibold">{successMessage}</span>
          </div>
          <button 
            onClick={() => setSuccessMessage('')} 
            className="text-emerald-700 dark:text-emerald-300 hover:opacity-75 p-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Error Banner for Like or Share failure */}
      {(likeError || shareError) && (
        <div className="w-full max-w-md mb-3 bg-amber-50 dark:bg-amber-950/90 border-2 border-amber-500 text-amber-900 dark:text-amber-100 px-3.5 py-2 rounded-xl text-xs flex items-center justify-between shadow-md transition-all animate-fadeIn">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="font-semibold">{likeError || shareError}</span>
          </div>
          <button 
            onClick={() => { setLikeError(''); setShareError(''); }} 
            className="text-amber-700 dark:text-amber-300 hover:opacity-75 p-1 cursor-pointer font-bold text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {reels.length === 0 ? (
        <div className="w-full max-w-md h-[70vh] bg-black rounded-2xl flex flex-col items-center justify-center text-white p-6 text-center">
          <Video className="w-12 h-12 text-red-500 mb-3 animate-pulse" />
          <h3 className="font-bold text-lg mb-1">No Reels uploaded yet</h3>
          <p className="text-xs text-white/70 mb-4">Be the first to create and share a short video!</p>
          <button
            onClick={() => {
              setCreateError('');
              setShowCreateModal(true);
            }}
            className="bg-red-600 text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
          >
            Create First Reel
          </button>
        </div>
      ) : activeReel ? (
        <div 
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative w-full max-w-sm sm:max-w-md h-[72vh] sm:h-[78vh] bg-black rounded-2xl overflow-hidden shadow-2xl flex items-center justify-center select-none"
        >
          {/* Main Video Element */}
          {(() => {
            const rawUrl = activeReel.videoUrl || (activeReel as any).mediaUrl || '';
            const reelVideoUrl = rawUrl ? rawUrl.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, '') : '/uploads/default_video.mp4';
            const filterCss = REEL_FILTER_STYLES[activeReel.filterPreset || 'natural']?.css || 'none';
            return (
              <video
                ref={videoRef}
                key={activeReel.id + '_' + reelVideoUrl}
                src={reelVideoUrl}
                loop
                playsInline
                muted={isMuted}
                style={{ filter: filterCss }}
                onClick={togglePlayPause}
                onWaiting={() => setVideoLoading(true)}
                onTimeUpdate={() => {
                  if (
                    videoRef.current &&
                    activeReel.trimEndSec &&
                    activeReel.trimEndSec > (activeReel.trimStartSec || 0) &&
                    videoRef.current.currentTime >= activeReel.trimEndSec
                  ) {
                    videoRef.current.currentTime = activeReel.trimStartSec || 0;
                  }
                }}
                onPlaying={() => {
                  setVideoLoading(false);
                  setVideoError('');
                  setIsPlaying(true);
                }}
                onLoadedData={() => {
                  setVideoLoading(false);
                  setVideoError('');
                  if (videoRef.current) {
                    if (activeReel.trimStartSec && activeReel.trimStartSec > 0) {
                      videoRef.current.currentTime = activeReel.trimStartSec;
                    }
                    videoRef.current.playbackRate = activeReel.playbackSpeed || 1;
                    videoRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
                  }
                }}
                onError={(e) => {
                  console.warn('[ReelsView] Video playback failed for URL:', reelVideoUrl, e);
                  // Automatic fallback if external or corrupted stream fails
                  if (videoRef.current && videoRef.current.src && !videoRef.current.src.includes('default_video.mp4')) {
                    console.log('[ReelsView] Falling back to default_video.mp4');
                    videoRef.current.src = '/uploads/default_video.mp4';
                    videoRef.current.load();
                    videoRef.current.play().then(() => {
                      setVideoLoading(false);
                      setVideoError('');
                      setIsPlaying(true);
                    }).catch(() => {
                      setVideoLoading(false);
                      setVideoError('Unable to play video stream. Tap to retry.');
                    });
                    return;
                  }
                  setVideoLoading(false);
                  setVideoError('Unable to play video stream. Tap to retry.');
                }}
                className="w-full h-full object-cover cursor-pointer"
              />
            );
          })()}

          {/* Buffering Loading Spinner */}
          {videoLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none z-10">
              <div className="w-10 h-10 border-3 border-white border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {/* Video Error Overlay */}
          {videoError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 text-white p-5 text-center z-15">
              <AlertCircle className="w-10 h-10 text-red-500 mb-2" />
              <p className="text-xs font-semibold mb-3">{videoError}</p>
              <button
                onClick={() => {
                  setVideoError('');
                  if (videoRef.current) {
                    videoRef.current.load();
                    videoRef.current.play().catch(() => {});
                  }
                }}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs rounded-full font-bold cursor-pointer"
              >
                Retry Video
              </button>
            </div>
          )}

          {/* Pause overlay indicator */}
          {!isPlaying && !videoLoading && !videoError && (
            <div 
              onClick={togglePlayPause}
              className="absolute inset-0 bg-black/30 flex items-center justify-center pointer-events-auto cursor-pointer"
            >
              <div className="w-16 h-16 rounded-full bg-black/60 text-white flex items-center justify-center shadow-lg">
                <Play className="w-8 h-8 fill-white ml-1" />
              </div>
            </div>
          )}

          {/* Top Reel Counter & Badges */}
          <div className="absolute top-3.5 left-3.5 z-15 flex items-center gap-1.5 flex-wrap max-w-[75%]">
            <span className="bg-black/60 text-white text-[11px] font-bold px-2.5 py-1 rounded-full backdrop-blur-xs shadow-xs">
              Reel {currentReelIndex + 1} of {visibleReels.length}
            </span>
            {currentReelIndex === 0 && (
              <span className="bg-gradient-to-r from-red-600 to-pink-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-xs uppercase tracking-wider animate-pulse">
                Latest
              </span>
            )}
            {activeReel.privacy === 'only_me' && (activeReel.allowedViewerIds?.length || 0) > 1 && (
              <span className="bg-emerald-500/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                <Star className="w-2.5 h-2.5 fill-current" /> Close Friends
              </span>
            )}
            {activeReel.templateName && (
              <span className="bg-purple-600/85 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                {activeReel.templateName}
              </span>
            )}
            {activeReel.filterPreset && activeReel.filterPreset !== 'natural' && (
              <span className="bg-black/60 text-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur-xs">
                {REEL_FILTER_STYLES[activeReel.filterPreset]?.label || activeReel.filterPreset}
              </span>
            )}
          </div>

          {/* Audio Mute/Unmute Toggle */}
          <button
            onClick={() => setIsMuted(!isMuted)}
            className="absolute top-3.5 right-3.5 z-15 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center backdrop-blur-xs hover:bg-black/70 cursor-pointer shadow-md"
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          {/* Bottom Video Meta Overlay */}
          <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/90 via-black/40 to-transparent text-white z-10 pointer-events-none">
            <div className="flex items-center gap-2 mb-2 pointer-events-auto">
              <img
                src={activeReel.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${activeReel.authorId}`}
                alt={activeReel.authorName}
                onClick={() => onOpenProfile(activeReel.authorId)}
                className="w-9 h-9 rounded-full border-2 border-white object-cover cursor-pointer"
              />
              <span 
                onClick={() => onOpenProfile(activeReel.authorId)}
                className="font-bold text-sm hover:underline cursor-pointer drop-shadow-xs"
              >
                {activeReel.authorName}
              </span>
            </div>

            <p className="text-xs text-white/95 line-clamp-2 mb-2 font-medium drop-shadow-xs">
              {activeReel.caption}
            </p>

            <div className="flex items-center gap-1.5 text-[11px] text-white/80">
              <Music className="w-3.5 h-3.5 animate-spin" />
              <span className="truncate">{activeReel.musicTitle || 'Original Audio'}</span>
            </div>
          </div>

          {/* Right Floating Actions Strip */}
          <div className="absolute right-3 bottom-16 z-20 flex flex-col items-center gap-4 text-white">
            {/* Like */}
            <button
              onClick={handleLike}
              disabled={submittingLike}
              className="flex flex-col items-center gap-1 group cursor-pointer disabled:opacity-70"
              title={isCurrentReelLiked ? 'Unlike' : 'Like'}
            >
              <div className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-xs transition-transform active:scale-75 ${
                isCurrentReelLiked ? 'bg-red-600 text-white' : 'bg-black/40 text-white hover:bg-black/60'
              }`}>
                <Heart className={`w-6 h-6 ${isCurrentReelLiked ? 'fill-white stroke-white' : ''}`} />
              </div>
              <span className="text-[11px] font-bold drop-shadow-md">
                {activeReelLikesCount}
              </span>
            </button>

            {/* Comments */}
            <button
              onClick={() => setShowComments(!showComments)}
              className="flex flex-col items-center gap-1 group cursor-pointer"
              title="Comments"
            >
              <div className="w-11 h-11 rounded-full bg-black/40 hover:bg-black/60 flex items-center justify-center backdrop-blur-xs transition-transform active:scale-75">
                <MessageCircle className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-bold drop-shadow-md">
                {comments.length || activeReel.commentsCount || 0}
              </span>
            </button>

            {/* Share */}
            <button
              onClick={handleShareReel}
              className="flex flex-col items-center gap-1 group cursor-pointer"
              title="Share Reel"
            >
              <div className="w-11 h-11 rounded-full bg-black/40 hover:bg-black/60 flex items-center justify-center backdrop-blur-xs transition-transform active:scale-75">
                <Share2 className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-bold drop-shadow-md">
                {copiedLink ? 'Copied!' : (activeReel.sharesCount || 'Share')}
              </span>
            </button>

            {/* Send in Messenger */}
            <button
              onClick={() => {
                if (!activeReel) return;
                setShareMessengerItem({
                  kind: 'reel',
                  id: activeReel.id,
                  authorName: activeReel.authorName,
                  previewText: activeReel.caption
                });
              }}
              className="flex flex-col items-center gap-1 group cursor-pointer"
              title="Send Reel in Messenger"
            >
              <div className="w-11 h-11 rounded-full bg-[#1877f2]/85 hover:bg-[#1877f2] text-white flex items-center justify-center backdrop-blur-xs transition-transform active:scale-75 shadow-md">
                <Send className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold drop-shadow-md">
                Send DM
              </span>
            </button>

            {/* Send Stars to Creator */}
            <button
              onClick={() => setShowSendStars(true)}
              className="flex flex-col items-center gap-1 group cursor-pointer"
              title="Send Stars to creator"
            >
              <div className="w-11 h-11 rounded-full bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center backdrop-blur-xs transition-transform active:scale-75 shadow-lg">
                <Sparkles className="w-6 h-6 fill-white" />
              </div>
              <span className="text-[11px] font-bold drop-shadow-md text-amber-300">
                Stars
              </span>
            </button>

            {/* Report Reel */}
            {activeReel && currentUser && activeReel.authorId !== currentUser.uid && (
              <button
                onClick={() => setShowReportModal(true)}
                className="flex flex-col items-center gap-1 group cursor-pointer"
                title="Report Reel"
              >
                <div className="w-11 h-11 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center backdrop-blur-xs transition-transform active:scale-75">
                  <ShieldAlert className="w-6 h-6 text-rose-400" />
                </div>
                <span className="text-[11px] font-bold drop-shadow-md text-rose-200">
                  Report
                </span>
              </button>
            )}
          </div>

          {/* Next / Previous Reel Navigation Buttons (Visible on Mobile & Desktop) */}
          <div className="absolute top-1/2 -translate-y-1/2 left-2.5 z-20">
            <button
              onClick={handlePrevReel}
              className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/85 text-white flex items-center justify-center text-xs font-bold cursor-pointer shadow-lg backdrop-blur-xs transition-transform active:scale-90"
              title="Previous Reel"
            >
              ▲
            </button>
          </div>

          <div className="absolute top-1/2 -translate-y-1/2 right-2.5 z-20">
            <button
              onClick={handleNextReel}
              className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/85 text-white flex items-center justify-center text-xs font-bold cursor-pointer shadow-lg backdrop-blur-xs transition-transform active:scale-90"
              title="Next Reel"
            >
              ▼
            </button>
          </div>
        </div>
      ) : null}

      {/* All Reels Browse Drawer / Modal */}
      {showReelsList && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl p-4 border border-gray-200 dark:border-[#393a3b] space-y-3.5 max-h-[85vh] flex flex-col my-auto">
            <div className="flex items-center justify-between border-b pb-3 border-gray-200 dark:border-[#393a3b]">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-red-500" />
                <h3 className="font-bold text-base text-gray-900 dark:text-white">
                  All Published Reels ({reels.length})
                </h3>
              </div>
              <button 
                onClick={() => setShowReelsList(false)}
                className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {reels.map((reel, idx) => (
                <div 
                  key={reel.id}
                  onClick={() => {
                    setCurrentReelIndex(idx);
                    setShowReelsList(false);
                  }}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                    idx === currentReelIndex 
                      ? 'border-red-500 bg-red-50/60 dark:bg-red-950/40 ring-1 ring-red-500' 
                      : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-[#3a3b3c]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-black text-white flex items-center justify-center shrink-0 overflow-hidden relative">
                      <Play className="w-4 h-4 fill-white" />
                      {idx === 0 && (
                        <span className="absolute top-0 right-0 bg-red-600 text-[8px] font-bold px-1 rounded-bl">
                          NEW
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-gray-900 dark:text-white truncate">
                        {reel.caption || 'Untitled Reel'}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        By {reel.authorName} • {new Date(reel.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="px-3 py-1 bg-red-600 text-white text-xs font-semibold rounded-full shrink-0"
                  >
                    Watch
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Comments Drawer / Modal */}
      {showComments && activeReel && (
        <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-[#242526] w-full max-w-md h-[60vh] rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 dark:border-[#393a3b]">
            <div className="p-3 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between">
              <h4 className="font-bold text-sm text-gray-900 dark:text-white">
                Comments ({comments.length})
              </h4>
              <button onClick={() => setShowComments(false)} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {commentError && (
              <div className="p-2.5 mx-3 mt-2 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-600 dark:text-red-400 flex items-center justify-between animate-fadeIn">
                <span>{commentError}</span>
                <button 
                  type="button" 
                  onClick={() => setCommentError('')} 
                  className="font-bold ml-2 text-xs hover:opacity-75"
                >
                  ✕
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {comments.length === 0 ? (
                <div className="text-center text-xs text-gray-400 py-8">
                  No comments yet. Start the conversation!
                </div>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="flex gap-2.5">
                    <img
                      src={comment.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.authorId}`}
                      alt={comment.authorName}
                      onClick={() => onOpenProfile(comment.authorId)}
                      className="w-8 h-8 rounded-full object-cover shrink-0 cursor-pointer"
                    />
                    <div className="flex-1 bg-gray-100 dark:bg-[#3a3b3c] rounded-xl p-2.5 text-xs">
                      <div className="flex items-center justify-between mb-0.5">
                        <span 
                          onClick={() => onOpenProfile(comment.authorId)}
                          className="font-bold text-gray-900 dark:text-white hover:underline cursor-pointer"
                        >
                          {comment.authorName}
                        </span>
                        <span className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">
                          {formatRelativeTime(comment.createdAt)}
                        </span>
                      </div>
                      <p className="text-gray-800 dark:text-gray-200 break-words leading-relaxed">
                        {comment.text}
                      </p>
                      {currentUser?.uid === comment.authorId && (
                        <div className="mt-1 text-right">
                          <button
                            onClick={() => handleDeleteReelComment(comment.id)}
                            className="text-[10px] text-red-500 hover:text-red-600 font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Comment Form */}
            <form onSubmit={handleAddComment} className="p-2.5 border-t border-gray-200 dark:border-[#393a3b] flex items-center gap-2">
              <input
                type="text"
                placeholder="Add a comment..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="flex-1 bg-gray-100 dark:bg-[#3a3b3c] rounded-full px-3.5 py-2 text-xs text-gray-900 dark:text-white focus:outline-hidden"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || submittingComment}
                className="text-[#1877f2] p-1.5 disabled:opacity-40 hover:opacity-85 cursor-pointer"
                title="Send Comment"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create Reel Modal - Facebook Style */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#242526] w-full max-w-md rounded-2xl shadow-2xl p-4 sm:p-5 border border-gray-200 dark:border-[#393a3b] space-y-4 my-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-3 border-gray-200 dark:border-[#393a3b]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 flex items-center justify-center">
                  <Video className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-gray-900 dark:text-white">Create Reel</h3>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">Share a short video with friends</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  if (!creatingReel) {
                    setShowCreateModal(false);
                    onCloseCreate?.();
                  }
                }} 
                disabled={creatingReel}
                className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] transition-colors cursor-pointer disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Hidden Video File Input */}
            <input 
              type="file" 
              ref={videoInputRef} 
              accept="video/*" 
              className="hidden" 
              onChange={handleVideoFileUpload} 
            />

            <div className="space-y-3.5">
              {/* Step 1.5: Trending Reel Templates */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5 text-purple-500" />
                  <span>Trending Templates</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {REEL_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      disabled={creatingReel}
                      onClick={() => {
                        setSelectedTemplate(tpl.id);
                        setSelectedFilter(tpl.filter);
                        setPlaybackSpeed(tpl.speed);
                        if (!newMusic.trim()) setNewMusic(tpl.music);
                        if (!newCaption.trim()) setNewCaption(tpl.caption);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer border ${
                        selectedTemplate === tpl.id
                          ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                          : 'bg-gray-50 dark:bg-[#3a3b3c] text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-600 hover:bg-purple-50 dark:hover:bg-purple-950/30'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 1: Add Video or Video Preview */}
              {!newVideoUrl ? (
                <div 
                  onClick={() => videoInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-red-500 dark:hover:border-red-500 rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-2.5 bg-gray-50/70 dark:bg-[#18191a]/50 hover:bg-red-50/30 dark:hover:bg-red-950/10 cursor-pointer transition-all group"
                >
                  <div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-950/50 text-red-600 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs">
                    <Video className="w-7 h-7" />
                  </div>
                  <div>
                    <span className="font-bold text-sm text-gray-900 dark:text-white block mb-0.5">
                      Add Video
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      Tap to select a video from your phone or device
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      videoInputRef.current?.click();
                    }}
                    className="mt-1 px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs rounded-full shadow-xs cursor-pointer"
                  >
                    Select Video
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative rounded-2xl overflow-hidden bg-black border border-gray-200 dark:border-gray-700 max-h-64 flex items-center justify-center group">
                    <video 
                      ref={previewVideoRef}
                      src={newVideoUrl} 
                      controls 
                      playsInline 
                      style={{ filter: REEL_FILTER_STYLES[selectedFilter].css }}
                      className="w-full max-h-64 object-contain" 
                    />
                    <div className="absolute top-2 right-2 flex gap-1.5 z-10">
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        disabled={creatingReel}
                        className="bg-black/75 hover:bg-black text-white text-[11px] font-semibold px-2.5 py-1 rounded-full backdrop-blur-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Change video"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Change</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVideoFile(null);
                          setNewVideoUrl('');
                        }}
                        disabled={creatingReel}
                        className="bg-black/75 hover:bg-red-600 text-white p-1 rounded-full backdrop-blur-xs cursor-pointer transition-colors disabled:opacity-50"
                        title="Remove video"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 px-1">
                    <span className="truncate max-w-[220px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      {selectedVideoFile?.name || 'Video ready'}
                    </span>
                    {selectedVideoFile && (
                      <span>{(selectedVideoFile.size / (1024 * 1024)).toFixed(1)} MB</span>
                    )}
                  </div>
                </div>
              )}

              {/* Editing Tools: Filters, Speed & Trim */}
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-gray-700 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-red-500" />
                    <span>Reel Editing Tools</span>
                  </span>
                  <span className="text-[10px] text-gray-500">Filter &bull; Speed &bull; Trim</span>
                </div>

                {/* Filter Presets */}
                <div className="flex flex-wrap gap-1">
                  {(Object.keys(REEL_FILTER_STYLES) as Array<keyof typeof REEL_FILTER_STYLES>).map((key) => (
                    <button
                      key={key}
                      type="button"
                      disabled={creatingReel}
                      onClick={() => setSelectedFilter(key)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                        selectedFilter === key
                          ? 'bg-red-600 text-white'
                          : 'bg-white dark:bg-[#242526] text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                      }`}
                    >
                      {REEL_FILTER_STYLES[key].label}
                    </button>
                  ))}
                </div>

                {/* Speed & Trim Controls */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div>
                    <label className="text-[10px] font-semibold text-gray-500 flex items-center gap-1 mb-0.5">
                      <Gauge className="w-3 h-3" /> Speed
                    </label>
                    <select
                      value={playbackSpeed}
                      onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                      className="w-full bg-white dark:bg-[#242526] border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1 text-[11px] text-gray-900 dark:text-white"
                    >
                      <option value={0.5}>0.5x Slow</option>
                      <option value={1}>1.0x Normal</option>
                      <option value={1.25}>1.25x Fast</option>
                      <option value={1.5}>1.5x Turbo</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-gray-500 flex items-center gap-1 mb-0.5">
                      <Scissors className="w-3 h-3" /> Trim Start (s)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={trimStartSec}
                      onChange={(e) => setTrimStartSec(Math.max(0, Number(e.target.value)))}
                      className="w-full bg-white dark:bg-[#242526] border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1 text-[11px] text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-gray-500 flex items-center gap-1 mb-0.5">
                      <Scissors className="w-3 h-3" /> Trim End (s)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={180}
                      placeholder="Full"
                      value={trimEndSec || ''}
                      onChange={(e) => setTrimEndSec(Math.max(0, Number(e.target.value)))}
                      className="w-full bg-white dark:bg-[#242526] border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1 text-[11px] text-gray-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Caption & Hashtags */}
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Caption & Hashtags
                </label>
                <textarea
                  placeholder="Describe your Reel... #facelook #reels"
                  value={newCaption}
                  onChange={(e) => setNewCaption(e.target.value)}
                  rows={2}
                  disabled={creatingReel}
                  className="w-full bg-gray-50 dark:bg-[#3a3b3c] border border-gray-200 dark:border-gray-600 rounded-xl p-2.5 text-xs text-gray-900 dark:text-white placeholder-gray-500 focus:outline-hidden focus:ring-1 focus:ring-red-500 disabled:opacity-50"
                />
              </div>

              {/* Step 3: Optional Audio / Music */}
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Audio Name <span className="font-normal text-gray-500">(Optional)</span>
                </label>
                <div className="relative">
                  <Music className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="e.g. Original Audio or Track Title"
                    value={newMusic}
                    onChange={(e) => setNewMusic(e.target.value)}
                    disabled={creatingReel}
                    className="w-full bg-gray-50 dark:bg-[#3a3b3c] border border-gray-200 dark:border-gray-600 rounded-xl py-2 pl-8 pr-3 text-xs text-gray-900 dark:text-white placeholder-gray-500 focus:outline-hidden focus:ring-1 focus:ring-red-500 disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Step 4: Reel Audience Privacy */}
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Privacy
                </label>
                <select
                  value={newPrivacy}
                  onChange={(e) => setNewPrivacy(e.target.value as 'public' | 'friends' | 'close_friends' | 'only_me')}
                  disabled={creatingReel}
                  className="w-full bg-gray-50 dark:bg-[#3a3b3c] border border-gray-200 dark:border-gray-600 rounded-xl py-2 px-3 text-xs text-gray-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-red-500 disabled:opacity-50"
                >
                  <option value="public">Public (Anyone on FaceLook)</option>
                  <option value="friends">Friends Only</option>
                  <option value="close_friends">Close Friends ({closeFriendIds.length} starred)</option>
                  <option value="only_me">Only Me (Private)</option>
                </select>
              </div>

              {/* Error Alert Banner */}
              {createError && (
                <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 p-2.5 rounded-xl border border-red-200 dark:border-red-900 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <div className="flex-1 font-medium">{createError}</div>
                </div>
              )}

              {/* Detailed Firebase Debug Error Panel */}
              {firebaseDebugError && (
                <div className="rounded-xl border-2 border-red-500 bg-red-50 dark:bg-red-950/80 p-3 space-y-2 text-xs shadow-md">
                  <div className="flex items-center gap-1.5 font-bold text-red-700 dark:text-red-300">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>Firebase Diagnostic Details</span>
                  </div>
                  <div className="bg-white/80 dark:bg-black/60 rounded-lg p-2 font-mono text-[11px] space-y-1 border border-red-200 dark:border-red-900 text-red-900 dark:text-red-200 overflow-x-auto">
                    <div><span className="font-semibold text-gray-600 dark:text-gray-400">Phase:</span> {firebaseDebugError.phase}</div>
                    <div><span className="font-semibold text-gray-600 dark:text-gray-400">Error Code:</span> <span className="font-bold underline">{firebaseDebugError.code}</span></div>
                    <div><span className="font-semibold text-gray-600 dark:text-gray-400">Message:</span> {firebaseDebugError.message}</div>
                    {firebaseDebugError.status && (
                      <div><span className="font-semibold text-gray-600 dark:text-gray-400">HTTP Status:</span> {firebaseDebugError.status}</div>
                    )}
                    {firebaseDebugError.currentUserUid && (
                      <div><span className="font-semibold text-gray-600 dark:text-gray-400">User UID:</span> {firebaseDebugError.currentUserUid}</div>
                    )}
                  </div>
                </div>
              )}

              {/* Progress Indicator */}
              {uploadProgress !== null && (
                <div className="space-y-1.5 bg-gray-50 dark:bg-[#18191a] p-3 rounded-xl border border-gray-200 dark:border-gray-700">
                  <div className="flex justify-between text-xs text-gray-700 dark:text-gray-300 font-semibold">
                    <span>Uploading & processing Reel...</span>
                    <span className="font-mono text-red-600 dark:text-red-400">{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-red-600 to-pink-600 h-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-[#393a3b]">
              <button
                type="button"
                onClick={() => {
                  if (!creatingReel) {
                    setShowCreateModal(false);
                    onCloseCreate?.();
                  }
                }}
                disabled={creatingReel}
                className="flex-1 py-2.5 text-xs font-semibold border rounded-xl hover:bg-gray-100 dark:hover:bg-[#3a3b3c] dark:border-gray-700 text-gray-700 dark:text-gray-300 disabled:opacity-40 cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateReel}
                disabled={creatingReel || (!selectedVideoFile && !newVideoUrl) || !newCaption.trim()}
                className="flex-1 py-2.5 text-xs font-bold bg-gradient-to-r from-red-600 to-pink-600 hover:from-red-700 hover:to-pink-700 text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-all active:scale-98"
              >
                {creatingReel ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{uploadProgress !== null ? `Sharing Reel (${uploadProgress}%)...` : 'Sharing Reel...'}</span>
                  </>
                ) : (
                  <span>Share Reel</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {activeReel && (
        <ReportModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          targetType="reel"
          targetId={activeReel.id}
          targetAuthorId={activeReel.authorId}
          targetAuthorName={activeReel.authorName}
          targetContentPreview={activeReel.caption}
        />
      )}

      {/* Send Stars Modal */}
      {activeReel && (
        <SendStarsModal
          isOpen={showSendStars}
          onClose={() => setShowSendStars(false)}
          creatorId={activeReel.authorId}
          creatorName={activeReel.authorName}
          contentId={activeReel.id}
          contentType="reel"
        />
      )}

      {/* Share Reel in Messenger Modal */}
      <ShareToMessengerModal
        isOpen={Boolean(shareMessengerItem)}
        onClose={() => setShareMessengerItem(null)}
        item={shareMessengerItem}
        onSentSuccess={() => {
          if (activeReel) {
            setReels((prev) =>
              prev.map((r) => (r.id === activeReel.id ? { ...r, sharesCount: (r.sharesCount || 0) + 1 } : r))
            );
            incrementReelShares(activeReel.id).catch(() => {});
          }
          setSuccessMessage('Reel sent in Messenger!');
          setTimeout(() => setSuccessMessage(''), 3000);
        }}
        onOpenChatWithUser={onOpenChatWithUser}
      />
    </div>
  );
};
