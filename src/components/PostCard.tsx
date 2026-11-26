import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, 
  Share2, 
  MoreHorizontal, 
  Trash2, 
  Globe, 
  Users, 
  Lock, 
  Send, 
  Bookmark, 
  Link2, 
  Check,
  AlertTriangle,
  Video,
  Flag,
  UserX,
  ShieldAlert,
  Sparkles,
  Star,
  EyeOff,
  ThumbsUp,
  ThumbsDown,
  MessageCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PostItem, CommentItem, PostReactionType, ReactionItem } from '../types';
import { 
  setPostReaction, 
  subscribePostLikes, 
  subscribePostComments, 
  addPostComment, 
  deletePostComment,
  deletePost,
  incrementPostShares
} from '../services/postsService';
import { blockUser } from '../services/moderationService';
import { incrementPostView } from '../services/monetizationService';
import { ReportModal } from './ReportModal';
import { SendStarsModal } from './SendStarsModal';
import { analyzePostContent, PostAnalysisResult } from '../services/geminiService';

interface PostCardProps {
  post: PostItem;
  onOpenProfile: (userId: string) => void;
  onReportPost?: (post: PostItem) => void;
  isSaved?: boolean;
  isCloseFriendAuthor?: boolean;
  isHighlighted?: boolean;
  onToggleSave?: (postId: string, nextSaved: boolean) => void;
  onHidePost?: (postId: string) => void;
  onFeedFeedback?: (post: PostItem, kind: 'more' | 'less') => void;
  onSendInMessenger?: (post: PostItem) => void;
}

const POST_REACTIONS: {
  type: PostReactionType;
  label: string;
  emoji: string;
  activeColor: string;
  activeBg: string;
  badgeBg: string;
  badgeText: string;
}[] = [
  {
    type: 'like',
    label: 'Like',
    emoji: '👍',
    activeColor: 'text-[#1877f2]',
    activeBg: 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-600 shadow-xs ring-1 ring-[#1877f2]/30',
    badgeBg: 'bg-blue-100 dark:bg-blue-900/60',
    badgeText: 'text-[#1877f2] dark:text-blue-300'
  },
  {
    type: 'love',
    label: 'Love',
    emoji: '❤️',
    activeColor: 'text-rose-600 dark:text-rose-400',
    activeBg: 'bg-rose-50 dark:bg-rose-950/60 border-rose-400 dark:border-rose-600 shadow-xs ring-1 ring-rose-500/30',
    badgeBg: 'bg-rose-100 dark:bg-rose-900/60',
    badgeText: 'text-rose-600 dark:text-rose-300'
  },
  {
    type: 'haha',
    label: 'Haha',
    emoji: '😂',
    activeColor: 'text-amber-600 dark:text-amber-400',
    activeBg: 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 dark:border-amber-600 shadow-xs ring-1 ring-amber-500/30',
    badgeBg: 'bg-amber-100 dark:bg-amber-900/60',
    badgeText: 'text-amber-700 dark:text-amber-300'
  },
  {
    type: 'wow',
    label: 'Wow',
    emoji: '😮',
    activeColor: 'text-orange-600 dark:text-orange-400',
    activeBg: 'bg-orange-50 dark:bg-orange-950/60 border-orange-400 dark:border-orange-600 shadow-xs ring-1 ring-orange-500/30',
    badgeBg: 'bg-orange-100 dark:bg-orange-900/60',
    badgeText: 'text-orange-700 dark:text-orange-300'
  }
];

export const PostCard: React.FC<PostCardProps> = ({
  post,
  onOpenProfile,
  isSaved,
  isCloseFriendAuthor,
  isHighlighted,
  onToggleSave,
  onHidePost,
  onFeedFeedback,
  onSendInMessenger
}) => {
  const { currentUser, profile } = useAuth();
  const [likes, setLikes] = useState<ReactionItem[]>([]);
  const [likesLoaded, setLikesLoaded] = useState(false);
  const [submittingReaction, setSubmittingReaction] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [actionError, setActionError] = useState('');

  // Menu & action popup
  const [showMenu, setShowMenu] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [localSharesCount, setLocalSharesCount] = useState<number>(post.sharesCount || 0);
  const [savedLocal, setSavedLocal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const effectiveSaved = isSaved !== undefined ? isSaved : savedLocal;
  const isCloseFriendsPost = post.privacy === 'only_me' && (post.allowedViewerIds?.length || 0) > 1;
  
  // Moderation: Report & Block state
  const [showReportModal, setShowReportModal] = useState(false);
  const [showStarsModal, setShowStarsModal] = useState(false);
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [isBlockedLocal, setIsBlockedLocal] = useState(false);

  // Gemini Post Analysis state
  const [showAiAnalysis, setShowAiAnalysis] = useState(false);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [postAnalysis, setPostAnalysis] = useState<PostAnalysisResult | null>(null);

  const handleTriggerAiAnalysis = async () => {
    setShowAiAnalysis(!showAiAnalysis);
    if (!postAnalysis && !aiAnalyzing) {
      setAiAnalyzing(true);
      try {
        const res = await analyzePostContent(post.content, post.authorName, post.mediaType);
        setPostAnalysis(res);
      } catch (e) {
        console.error('Post analysis error:', e);
      } finally {
        setAiAnalyzing(false);
      }
    }
  };

  // Sync sharesCount if parent post updates
  useEffect(() => {
    if (typeof post.sharesCount === 'number') {
      setLocalSharesCount(post.sharesCount);
    }
  }, [post.sharesCount]);

  // Subscribe to real-time likes & comments for this post
  useEffect(() => {
    const unsubLikes = subscribePostLikes(post.id, (loadedLikes) => {
      setLikes(loadedLikes);
      setLikesLoaded(true);
    });
    const unsubComments = subscribePostComments(post.id, setComments);
    return () => {
      unsubLikes();
      unsubComments();
    };
  }, [post.id]);

  // Track view impression for creator analytics
  useEffect(() => {
    if (post.id) {
      incrementPostView(post.id);
    }
  }, [post.id]);

  // Resolve raw media URL and detect video type
  const rawMediaUrl = (post.mediaUrl || post.videoUrl || (post as any).media || (post as any).url || '') as string;
  const cleanMediaUrl = typeof rawMediaUrl === 'string'
    ? rawMediaUrl.trim().replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, '')
    : '';

  const isVideo = 
    post.mediaType === 'video' ||
    Boolean(post.videoUrl) ||
    /\.(mp4|mov|webm|m4v|mkv)(\?.*)?$/i.test(cleanMediaUrl) ||
    cleanMediaUrl.includes('/uploads/media_') ||
    cleanMediaUrl.includes('/uploads/test_video') ||
    cleanMediaUrl.includes('/uploads/default_video');

  const [videoSrc, setVideoSrc] = useState<string>(cleanMediaUrl);
  const [videoError, setVideoError] = useState(false);
  const [videoRetried, setVideoRetried] = useState(false);

  useEffect(() => {
    setVideoSrc(cleanMediaUrl);
    setVideoError(false);
    setVideoRetried(false);
  }, [cleanMediaUrl]);

  const handleVideoError = (e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
    console.warn('[PostCard Video] Playback error on URL:', videoSrc, e);
    // If not already on default_video.mp4, attempt fallback to guaranteed default video
    if (!videoRetried && videoSrc !== '/uploads/default_video.mp4') {
      console.log('[PostCard Video] Attempting fallback to /uploads/default_video.mp4');
      setVideoRetried(true);
      setVideoSrc('/uploads/default_video.mp4');
      return;
    }
    setVideoError(true);
  };

  const userReaction = currentUser ? (likes.find(l => l.userId === currentUser.uid)?.reactionType as PostReactionType | undefined) : null;

  // Derive live counts for accuracy
  const getReactionCount = (type: PostReactionType): number => {
    if (likesLoaded) {
      return likes.filter(l => l.reactionType === type).length;
    }
    if (post.reactionCounts && typeof post.reactionCounts[type] === 'number') {
      return post.reactionCounts[type];
    }
    const key = `${type}Count` as keyof PostItem;
    if (typeof post[key] === 'number') {
      return post[key] as number;
    }
    return 0;
  };

  const likeCount = getReactionCount('like');
  const loveCount = getReactionCount('love');
  const hahaCount = getReactionCount('haha');
  const wowCount = getReactionCount('wow');
  const totalReactions = likesLoaded
    ? likes.length
    : Math.max(post.likesCount || 0, likeCount + loveCount + hahaCount + wowCount);

  const handleToggleReaction = async (reaction: PostReactionType) => {
    if (!currentUser) {
      setActionError('Please log in to react to posts.');
      setTimeout(() => setActionError(''), 4000);
      return;
    }
    if (submittingReaction) return;
    setSubmittingReaction(true);
    setActionError('');

    const prevLikes = [...likes];
    const currentReaction = userReaction;
    const nextReaction = currentReaction === reaction ? null : reaction;

    // Optimistic UI update
    if (!nextReaction) {
      setLikes(prev => prev.filter(l => l.userId !== currentUser.uid));
    } else {
      const reactionPayload: ReactionItem = {
        userId: currentUser.uid,
        userName: profile?.name || currentUser.displayName || 'Member',
        userAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
        reactionType: nextReaction,
        createdAt: new Date().toISOString()
      };
      setLikes(prev => [...prev.filter(l => l.userId !== currentUser.uid), reactionPayload]);
    }

    try {
      await setPostReaction(
        post.id,
        currentUser.uid,
        profile?.name || currentUser.displayName || 'Member',
        nextReaction
      );
    } catch (err: any) {
      // Revert optimistic changes on failure
      setLikes(prevLikes);
      setActionError(err?.message || 'Failed to update reaction. Please try again.');
      setTimeout(() => setActionError(''), 4500);
    } finally {
      setSubmittingReaction(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setCommentError('Please log in to add a comment.');
      return;
    }
    if (!commentText.trim() || submittingComment) return;

    setSubmittingComment(true);
    setCommentError('');
    try {
      await addPostComment({
        postId: post.id,
        authorId: currentUser.uid,
        authorName: profile?.name || currentUser.displayName || 'Member',
        authorAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
        text: commentText.trim()
      });
      setCommentText('');
    } catch (err: any) {
      setCommentError(err?.message || 'Failed to post comment. Please try again.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleShare = async () => {
    setActionError('');
    const shareUrl = `${window.location.origin}/?post=${post.id}`;
    const shareTitle = `FACELOOK Post by ${post.authorName}`;
    const shareText = post.content ? post.content.substring(0, 100) : 'Check out this post on FACELOOK!';

    let shareSucceeded = false;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl
        });
        shareSucceeded = true;
      } catch (err: any) {
        if (err.name === 'AbortError') {
          // User closed share dialog
          return;
        }
        // Fallback to clipboard
        try {
          await navigator.clipboard.writeText(shareUrl);
          setCopiedLink(true);
          setTimeout(() => setCopiedLink(false), 2500);
          shareSucceeded = true;
        } catch {
          setActionError('Could not share or copy link.');
          setTimeout(() => setActionError(''), 4000);
          return;
        }
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
        shareSucceeded = true;
      } catch {
        setActionError('Failed to copy link to clipboard.');
        setTimeout(() => setActionError(''), 4000);
        return;
      }
    }

    if (shareSucceeded) {
      setLocalSharesCount(prev => prev + 1);
      if (currentUser) {
        incrementPostShares(post.id).catch(() => {});
      }
    }
  };

  const handleDeletePost = async () => {
    try {
      await deletePost(post.id);
      setConfirmDelete(false);
    } catch (err: any) {
      setActionError('Failed to delete post: ' + (err?.message || 'Permission denied'));
    }
  };

  const handleBlockAuthor = async () => {
    if (!currentUser) return;
    setBlocking(true);
    try {
      await blockUser(currentUser.uid, {
        id: post.authorId,
        name: post.authorName,
        avatarUrl: post.authorAvatar
      });
      setIsBlockedLocal(true);
      setShowBlockConfirm(false);
    } catch (err: any) {
      setActionError('Failed to block user: ' + (err?.message || 'Error occurred'));
    } finally {
      setBlocking(false);
    }
  };

  if (isBlockedLocal) {
    return null;
  }

  const isAuthor = currentUser?.uid === post.authorId;

  // Format relative time
  const formatTime = (isoString?: string) => {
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

  return (
    <article
      id={`post-${post.id}`}
      className={`bg-white dark:bg-[#242526] rounded-xl shadow-xs border mb-4 overflow-hidden transition-colors ${
        isHighlighted
          ? 'border-[#1877f2] ring-2 ring-[#1877f2]/40'
          : 'border-gray-200 dark:border-[#393a3b]'
      }`}
    >
      {/* Delete confirmation banner */}
      {confirmDelete && (
        <div className="bg-red-50 dark:bg-red-950/60 p-3 border-b border-red-200 dark:border-red-900 flex items-center justify-between text-xs text-red-700 dark:text-red-300">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <span>Are you sure you want to permanently delete this post?</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-2.5 py-1 rounded-lg border border-gray-300 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleDeletePost}
              className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700 cursor-pointer"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Block confirmation banner */}
      {showBlockConfirm && (
        <div className="bg-rose-50 dark:bg-rose-950/60 p-3 border-b border-rose-200 dark:border-rose-900 flex items-center justify-between text-xs text-rose-800 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <UserX className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Block <strong>{post.authorName}</strong>? Their posts and profile will be hidden from you.</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowBlockConfirm(false)}
              className="px-2.5 py-1 rounded-lg border border-gray-300 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleBlockAuthor}
              disabled={blocking}
              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-700 cursor-pointer disabled:opacity-50"
            >
              {blocking ? 'Blocking...' : 'Block'}
            </button>
          </div>
        </div>
      )}

      {/* Action error banner */}
      {actionError && (
        <div className="bg-amber-50 dark:bg-amber-950/60 p-2.5 border-b border-amber-200 dark:border-amber-900 flex items-center justify-between text-xs text-amber-800 dark:text-amber-200 animate-fadeIn">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            onClick={() => setActionError('')}
            className="text-amber-700 dark:text-amber-300 font-bold hover:opacity-75 cursor-pointer ml-2 text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Post Header */}
      <div className="p-3 sm:p-4 flex items-start justify-between">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onOpenProfile(post.authorId)}
            className="focus:outline-hidden hover:opacity-90 transition-opacity cursor-pointer"
          >
            <img 
              src={post.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.authorId}`} 
              alt={post.authorName} 
              className="w-10 h-10 rounded-full object-cover border border-gray-200 dark:border-gray-700" 
            />
          </button>

          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button 
                onClick={() => onOpenProfile(post.authorId)}
                className="font-bold text-sm text-gray-900 dark:text-white hover:underline focus:outline-hidden text-left cursor-pointer"
              >
                {post.authorName}
              </button>
              {isCloseFriendAuthor && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                  <Star className="w-2.5 h-2.5 fill-current" /> Close Friend
                </span>
              )}
              {post.feeling && (
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  is {post.feeling}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              <span>{formatTime(post.createdAt)}</span>
              <span>&bull;</span>
              {post.privacy === 'public' && <span title="Public"><Globe className="w-3 h-3" /></span>}
              {post.privacy === 'friends' && <span title="Friends"><Users className="w-3 h-3" /></span>}
              {isCloseFriendsPost && (
                <span title="Close Friends" className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                  <Star className="w-3 h-3 fill-current" /> Close Friends
                </span>
              )}
              {post.privacy === 'only_me' && !isCloseFriendsPost && <span title="Only Me"><Lock className="w-3 h-3" /></span>}
            </div>
          </div>
        </div>

        {/* 3-dots Menu */}
        <div className="relative">
          <button 
            onClick={() => setShowMenu(!showMenu)}
            className="w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] flex items-center justify-center text-gray-500 dark:text-gray-400 transition-colors cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {showMenu && (
            <div className="absolute right-0 mt-1 w-56 bg-white dark:bg-[#242526] rounded-xl shadow-xl border border-gray-200 dark:border-[#393a3b] p-1.5 z-20">
              <button 
                onClick={() => {
                  const nextSaved = !effectiveSaved;
                  setSavedLocal(nextSaved);
                  onToggleSave?.(post.id, nextSaved);
                  setShowMenu(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer"
              >
                <Bookmark className={`w-4 h-4 ${effectiveSaved ? 'fill-[#1877f2] text-[#1877f2]' : ''}`} />
                <span>{effectiveSaved ? 'Saved (Remove)' : 'Save post'}</span>
              </button>

              {onSendInMessenger && (
                <button 
                  onClick={() => { onSendInMessenger(post); setShowMenu(false); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-[#1877f2]" />
                  <span>Send in Messenger</span>
                </button>
              )}

              <button 
                onClick={() => { handleShare(); setShowMenu(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer"
              >
                <Link2 className="w-4 h-4" />
                <span>Copy link</span>
              </button>

              {onFeedFeedback && (
                <>
                  <button
                    onClick={() => { onFeedFeedback(post, 'more'); setShowMenu(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                  >
                    <ThumbsUp className="w-4 h-4" />
                    <span>Show more like this</span>
                  </button>
                  <button
                    onClick={() => { onFeedFeedback(post, 'less'); setShowMenu(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-xs font-semibold text-amber-700 dark:text-amber-300 cursor-pointer"
                  >
                    <ThumbsDown className="w-4 h-4" />
                    <span>Show less like this</span>
                  </button>
                </>
              )}

              {isAuthor ? (
                <button 
                  onClick={() => { setConfirmDelete(true); setShowMenu(false); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete post</span>
                </button>
              ) : (
                <>
                  {onHidePost && (
                    <button
                      onClick={() => { onHidePost(post.id); setShowMenu(false); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer"
                    >
                      <EyeOff className="w-4 h-4 text-gray-500" />
                      <span>Hide post</span>
                    </button>
                  )}

                  <button 
                    onClick={() => { setShowReportModal(true); setShowMenu(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Report post</span>
                  </button>

                  <button 
                    onClick={() => { setShowBlockConfirm(true); setShowMenu(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer"
                  >
                    <UserX className="w-4 h-4 text-gray-500" />
                    <span>Block {post.authorName.split(' ')[0]}</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Post Text Content */}
      {post.content && (
        <div className="px-3 sm:px-4 pb-3 text-sm text-gray-900 dark:text-gray-100 whitespace-pre-wrap leading-relaxed">
          {post.content}
        </div>
      )}

      {/* Media Content (Image or Video) */}
      {cleanMediaUrl && (
        <div className="relative bg-black/5 dark:bg-black/40 overflow-hidden min-h-[180px] flex items-center justify-center">
          {isVideo ? (
            videoError ? (
              <div className="w-full py-10 px-4 flex flex-col items-center justify-center text-center bg-gray-900 text-white space-y-2">
                <Video className="w-9 h-9 text-gray-400" />
                <p className="text-xs font-medium text-gray-200">Unable to load video</p>
                <button
                  type="button"
                  onClick={() => {
                    setVideoError(false);
                    setVideoRetried(false);
                    setVideoSrc(cleanMediaUrl || '/uploads/default_video.mp4');
                  }}
                  className="px-3 py-1 bg-[#1877f2] hover:bg-blue-600 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Retry playback
                </button>
              </div>
            ) : (
              <video 
                key={videoSrc}
                src={videoSrc} 
                controls 
                playsInline
                preload="metadata"
                className="w-full max-h-[500px] object-contain bg-black"
                onError={handleVideoError}
              >
                <source src={videoSrc} type="video/mp4" />
                Your browser does not support video playback.
              </video>
            )
          ) : (
            <img 
              src={cleanMediaUrl} 
              alt="Post attachment" 
              className="w-full max-h-[550px] object-cover cursor-pointer hover:opacity-95 transition-opacity" 
            />
          )}
        </div>
      )}

      {/* Counts & Reactions Summary */}
      <div className="px-3 sm:px-4 py-2 border-b border-gray-100 dark:border-[#393a3b] flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
        <div className="flex items-center gap-2 flex-wrap">
          {totalReactions > 0 ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center -space-x-1">
                {likeCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-[#1877f2] flex items-center justify-center text-xs text-white shadow-xs z-4" title={`Like: ${likeCount}`}>👍</span>
                )}
                {loveCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-rose-500 flex items-center justify-center text-xs text-white shadow-xs z-3" title={`Love: ${loveCount}`}>❤️</span>
                )}
                {hahaCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center text-xs text-white shadow-xs z-2" title={`Haha: ${hahaCount}`}>😂</span>
                )}
                {wowCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-orange-500 flex items-center justify-center text-xs text-white shadow-xs z-1" title={`Wow: ${wowCount}`}>😮</span>
                )}
              </div>
              <span className="font-semibold text-gray-700 dark:text-gray-300">
                {totalReactions} {totalReactions === 1 ? 'reaction' : 'reactions'}
              </span>
            </div>
          ) : (
            <span>Be the first to react</span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowComments(!showComments)}
            className="hover:underline cursor-pointer"
          >
            {comments.length || post.commentsCount || 0} comments
          </button>
          <span>&bull;</span>
          <button onClick={handleShare} className="hover:underline cursor-pointer">
            {copiedLink ? 'Link copied!' : `${localSharesCount} shares`}
          </button>
        </div>
      </div>

      {/* Action Footer Bar: 4 Interactive Reactions + Comment + Share */}
      <div className="px-2 sm:px-4 py-1.5 flex flex-col gap-1.5">
        <div className="grid grid-cols-4 gap-1 sm:gap-2">
          {POST_REACTIONS.map((r) => {
            const isSelected = userReaction === r.type;
            const count = getReactionCount(r.type);

            return (
              <button
                key={r.type}
                onClick={() => handleToggleReaction(r.type)}
                className={`py-1.5 px-1 sm:px-2 rounded-lg flex items-center justify-center gap-1 sm:gap-1.5 transition-all text-xs font-semibold cursor-pointer border ${
                  isSelected
                    ? r.activeBg
                    : 'border-transparent text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]'
                }`}
                title={`React with ${r.label}`}
              >
                <span className="text-base sm:text-lg transition-transform hover:scale-125">{r.emoji}</span>
                <span className={`hidden sm:inline ${isSelected ? r.activeColor : ''}`}>{r.label}</span>
                {count > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isSelected ? r.badgeBg + ' ' + r.badgeText : 'bg-gray-100 dark:bg-[#3a3b3c] text-gray-600 dark:text-gray-300'
                  }`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-gray-100 dark:border-[#393a3b] gap-1">
          <button
            onClick={() => setShowComments(!showComments)}
            className="flex-1 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-blue-500" />
            <span>Comment ({comments.length})</span>
          </button>

          <button
            onClick={() => setShowStarsModal(true)}
            className="flex-1 py-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 transition-colors cursor-pointer"
            title="Send Stars to creator"
          >
            <Sparkles className="w-4 h-4 fill-amber-500 text-amber-500" />
            <span className="hidden sm:inline">Give Stars</span>
            <span className="sm:hidden">Stars</span>
          </button>

          {onSendInMessenger && (
            <button
              onClick={() => onSendInMessenger(post)}
              className="flex-1 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1877f2] dark:text-blue-400 transition-colors cursor-pointer"
              title="Send post privately in Messenger"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Send</span>
            </button>
          )}

          <button
            onClick={handleShare}
            className="flex-1 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-emerald-500" />
            <span>{copiedLink ? 'Copied!' : 'Share'}</span>
          </button>

          {/* Gemini AI Content Insight Button */}
          <button
            onClick={handleTriggerAiAnalysis}
            className={`flex-1 py-1.5 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-950/40 flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              showAiAnalysis ? 'text-purple-600 dark:text-purple-400 font-bold bg-purple-50 dark:bg-purple-950/40' : 'text-gray-600 dark:text-gray-300'
            }`}
            title="Gemini 3.8 Flash Post Analysis"
          >
            <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <span className="hidden sm:inline">AI Insight</span>
            <span className="sm:hidden">AI</span>
          </button>
        </div>
      </div>

      {/* Gemini AI Content Insights Drawer */}
      {showAiAnalysis && (
        <div className="p-3.5 bg-gradient-to-r from-purple-50/70 to-indigo-50/70 dark:from-purple-950/40 dark:to-indigo-950/40 border-t border-purple-200 dark:border-purple-900/60 text-xs space-y-2.5 animate-fadeIn">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-purple-900 dark:text-purple-200 flex items-center gap-1.5 text-xs">
              <Sparkles className="w-4 h-4 text-purple-600" />
              Gemini 3.8 Content Analysis
            </span>
            <button
              onClick={() => setShowAiAnalysis(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
            >
              ✕
            </button>
          </div>

          {aiAnalyzing ? (
            <div className="flex items-center gap-2 py-2 text-purple-700 dark:text-purple-300 font-semibold">
              <div className="w-4 h-4 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
              <span>Analyzing post with gemini-3.8-flash...</span>
            </div>
          ) : postAnalysis ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-1">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200">
                  Tone: {postAnalysis.sentiment}
                </span>
                <span className="text-[11px] font-extrabold text-purple-800 dark:text-purple-200">
                  Engagement Index: {postAnalysis.engagementScore}/100
                </span>
              </div>
              <p className="text-gray-700 dark:text-gray-200 text-xs leading-relaxed">
                {postAnalysis.summary}
              </p>
              {postAnalysis.keyThemes && (
                <div className="flex flex-wrap gap-1">
                  {postAnalysis.keyThemes.map((theme, i) => (
                    <span key={i} className="text-[10px] bg-white dark:bg-[#242526] px-1.5 py-0.5 rounded border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 font-semibold">
                      #{theme}
                    </span>
                  ))}
                </div>
              )}
              {postAnalysis.starterQuestion && (
                <div className="bg-white/80 dark:bg-[#242526]/80 p-2 rounded-lg border border-purple-200/80 dark:border-purple-800/80 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-gray-700 dark:text-gray-300">
                    <span className="font-bold text-purple-700 dark:text-purple-300">Starter Question: </span>
                    {postAnalysis.starterQuestion}
                  </div>
                  <button
                    onClick={() => {
                      setCommentText(postAnalysis.starterQuestion);
                      setShowComments(true);
                    }}
                    className="shrink-0 px-2 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-[10px] font-bold cursor-pointer transition-colors"
                  >
                    Reply with this
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-gray-500 text-xs">
              Click AI Insight to inspect post tone, summary, and discussion questions.
            </div>
          )}
        </div>
      )}

      {/* Live Comments Drawer */}
      {showComments && (
        <div className="p-3 sm:p-4 bg-gray-50/70 dark:bg-[#1e1f20] border-t border-gray-200 dark:border-[#393a3b] space-y-3">
          {commentError && (
            <div className="p-2 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-600 dark:text-red-400 flex items-center justify-between">
              <span>{commentError}</span>
              <button 
                type="button" 
                onClick={() => setCommentError('')} 
                className="font-bold ml-2 hover:opacity-75"
              >
                ✕
              </button>
            </div>
          )}

          {/* Add Comment Input */}
          <form onSubmit={handleAddComment} className="flex items-center gap-2">
            <img 
              src={profile?.avatarUrl || currentUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`} 
              alt="You" 
              className="w-8 h-8 rounded-full object-cover shrink-0" 
            />
            <div className="flex-1 relative flex items-center">
              <input
                type="text"
                placeholder="Write a comment..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="w-full bg-white dark:bg-[#242526] border border-gray-200 dark:border-gray-700 rounded-full px-4 py-2 pr-10 text-xs text-gray-900 dark:text-white focus:outline-hidden focus:border-[#1877f2]"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || submittingComment}
                className="absolute right-2 text-[#1877f2] p-1 disabled:opacity-40 hover:opacity-80 cursor-pointer"
                title="Send Comment"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Comments List */}
          <div className="space-y-2.5 pt-1">
            {comments.length === 0 ? (
              <div className="text-center text-xs text-gray-400 py-3">
                No comments yet. Be the first to share your thoughts!
              </div>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="flex items-start gap-2.5 text-xs group">
                  <button 
                    onClick={() => onOpenProfile(comment.authorId)}
                    className="focus:outline-hidden"
                  >
                    <img 
                      src={comment.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.authorId}`} 
                      alt={comment.authorName} 
                      className="w-8 h-8 rounded-full object-cover shrink-0" 
                    />
                  </button>

                  <div className="flex-1">
                    <div className="bg-white dark:bg-[#242526] rounded-2xl px-3.5 py-2 inline-block max-w-full border border-gray-100 dark:border-gray-700 shadow-2xs">
                      <button 
                        onClick={() => onOpenProfile(comment.authorId)}
                        className="font-bold text-gray-900 dark:text-white hover:underline focus:outline-hidden text-left block"
                      >
                        {comment.authorName}
                      </button>
                      <div className="text-gray-800 dark:text-gray-200 mt-0.5 break-words">
                        {comment.text}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-gray-400 mt-1 ml-2">
                      <span>{formatTime(comment.createdAt)}</span>
                      {currentUser?.uid === comment.authorId && (
                        <button
                          onClick={() => deletePostComment(post.id, comment.id)}
                          className="hover:text-red-500 font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Report Modal */}
      <ReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        targetType="post"
        targetId={post.id}
        targetAuthorId={post.authorId}
        targetAuthorName={post.authorName}
        targetContentPreview={post.content}
        onBlockedSuccess={() => setIsBlockedLocal(true)}
      />

      {/* Give Stars Modal */}
      <SendStarsModal
        isOpen={showStarsModal}
        onClose={() => setShowStarsModal(false)}
        creatorId={post.authorId}
        creatorName={post.authorName}
        contentId={post.id}
        contentType="post"
      />
    </article>
  );
};
