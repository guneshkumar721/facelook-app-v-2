/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { AuthScreen } from './components/AuthScreen';
import { LeftSidebar } from './components/LeftSidebar';
import { RightSidebar } from './components/RightSidebar';
import { StoriesStrip } from './components/StoriesStrip';
import { PostCard } from './components/PostCard';
import { CreatePostModal } from './components/CreatePostModal';
import { CreateStoryModal } from './components/CreateStoryModal';
import { LiveStudio } from './components/LiveStudio';
import { LiveViewer } from './components/LiveViewer';
import { ReelsView } from './components/ReelsView';
import { FriendsView } from './components/FriendsView';
import { ProfileView } from './components/ProfileView';
import { MarketplaceView } from './components/MarketplaceView';
import { GroupsView } from './components/GroupsView';
import { MessengerDock } from './components/MessengerDock';
import { AndroidApkModal } from './components/AndroidApkModal';
import { DownloadSourceModal } from './components/DownloadSourceModal';
import { SystemDiagnosticsModal } from './components/SystemDiagnosticsModal';
import { ProfessionalDashboardView } from './components/ProfessionalDashboardView';
import { AccountStatusView } from './components/AccountStatusView';
import { CommunityStandardsView } from './components/CommunityStandardsView';
import { GeminiIntelligenceModal } from './components/GeminiIntelligenceModal';
import { AudioTranscriberModal } from './components/AudioTranscriberModal';
import { PagesAndAdsView } from './components/PagesAndAdsView';
import { AiStudioModal } from './components/AiStudioModal';
import { AdminCreatorManagement } from './components/AdminCreatorManagement';
import { CallModal } from './components/CallModal';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './lib/firebase';
import { ShareToMessengerModal, SharePayload } from './components/ShareToMessengerModal';
import { PostItem, BlockedUserItem, AdCampaign, CallSession } from './types';
import {
  subscribeFeedPosts,
  seedInitialPostsIfEmpty,
  rankAndFilterFeedPosts,
  extractPostTopic,
  toggleSavePost,
  hideFeedPost,
  updateFeedTopicPreference,
  incrementPostShares
} from './services/postsService';
import { subscribeBlockedUsers } from './services/moderationService';
import { subscribeAdCampaigns, recordAdClick, seedInitialPagesAndAdsIfEmpty } from './services/pagesService';
import { subscribeFriends } from './services/friendsService';
import { subscribeIncomingCalls } from './services/callsService';
import { checkIsAdmin } from './services/monetizationService';
import { 
  Home, 
  Tv, 
  Store, 
  Users, 
  Gamepad2, 
  Video, 
  Image, 
  Smile, 
  Sparkles,
  Smartphone,
  Mic,
  Flame,
  Clock,
  ExternalLink,
  Compass,
  Wand2,
  Building2,
  Bookmark,
  Bot,
  X
} from 'lucide-react';

const MainApp: React.FC = () => {
  const { currentUser, profile, loading } = useAuth();
  const [currentTab, setCurrentTab] = useState<string>('home');
  const [selectedProfileId, setSelectedProfileId] = useState<string | undefined>(undefined);
  
  // Dark mode
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('facelook_theme') === 'dark';
  });

  // Modals state
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [showLiveStudio, setShowLiveStudio] = useState(false);
  const [showCreateStory, setShowCreateStory] = useState(false);
  const [showCreateReel, setShowCreateReel] = useState(false);
  const [showAndroidModal, setShowAndroidModal] = useState(false);
  const [showDownloadSourceModal, setShowDownloadSourceModal] = useState(false);
  const [showDiagnosticsModal, setShowDiagnosticsModal] = useState(false);
  const [showGeminiModal, setShowGeminiModal] = useState(false);
  const [showAiStudioModal, setShowAiStudioModal] = useState(false);
  const [showVoiceTranscriberModal, setShowVoiceTranscriberModal] = useState(false);
  const [geminiInitialTab, setGeminiInitialTab] = useState<'ask' | 'compose' | 'transcribe' | 'analyze' | 'strategy'>('compose');
  const [geminiInitialAskPrompt, setGeminiInitialAskPrompt] = useState('');
  const [postDraftPrefill, setPostDraftPrefill] = useState<{
    content?: string;
    mediaUrl?: string;
    mediaType?: 'none' | 'image' | 'video';
  } | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);

  // Active chat user for Messenger dock & incoming call session for callee
  const [activeChatUser, setActiveChatUser] = useState<{ id: string; name: string; avatarUrl?: string } | null>(null);
  const [incomingCallSession, setIncomingCallSession] = useState<CallSession | null>(null);

  // Feed posts state & Recommendation filter
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [feedFilter, setFeedFilter] = useState<'foryou' | 'following' | 'trending' | 'recent'>('foryou');
  const [activeTopicFilter, setActiveTopicFilter] = useState<string>('');
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);
  const [selectedReelId, setSelectedReelId] = useState<string | null>(null);
  const [savedExtraPosts, setSavedExtraPosts] = useState<PostItem[]>([]);
  const [shareMessengerItem, setShareMessengerItem] = useState<SharePayload | null>(null);
  const [feedToast, setFeedToast] = useState<{ message: string; undoPostId?: string } | null>(null);
  // Blocked users state
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserItem[]>([]);
  // Active Ad campaigns for sponsored feed insertion
  const [activeAds, setActiveAds] = useState<AdCampaign[]>([]);
  // Friend & Close Friend IDs for recommendation engine affinity
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const [closeFriendIds, setCloseFriendIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    checkIsAdmin(currentUser).then(setIsAdminUser).catch(() => setIsAdminUser(false));
  }, [currentUser]);

  // Apply dark mode class to root
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('facelook_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('facelook_theme', 'light');
    }
  }, [darkMode]);

  // Feed Pagination
  const [feedLimit, setFeedLimit] = useState<number>(15);

  const friendIdsKey = Array.from(friendIds).sort().join(',');

  // Subscribe to friends, ads, blocked users, and incoming calls
  useEffect(() => {
    if (!currentUser) return;
    const unsubBlocked = subscribeBlockedUsers(currentUser.uid, setBlockedUsers);
    const unsubAds = subscribeAdCampaigns((ads) => {
      setActiveAds(ads.filter(a => a.status === 'active'));
    });
    const unsubFriends = subscribeFriends(currentUser.uid, (friends) => {
      setFriendIds(new Set(friends.map(f => f.id)));
      setCloseFriendIds(new Set(friends.filter(f => f.isCloseFriend).map(f => f.id)));
    });
    const unsubIncomingCalls = subscribeIncomingCalls(currentUser.uid, (callSession) => {
      setIncomingCallSession((prev) => {
        if (!callSession) return prev && prev.status === 'ringing' ? null : prev;
        if (prev && prev.id === callSession.id) return prev;
        return callSession;
      });
    });

    seedInitialPostsIfEmpty(currentUser.uid, profile?.name || 'FACELOOK Member');
    seedInitialPagesAndAdsIfEmpty();

    return () => {
      unsubBlocked();
      unsubAds();
      unsubFriends();
      unsubIncomingCalls();
    };
  }, [currentUser, profile]);

  // Subscribe to privacy-scoped feed posts
  useEffect(() => {
    if (!currentUser) {
      setPosts([]);
      return;
    }
    const friendList = friendIdsKey ? friendIdsKey.split(',').filter(Boolean) : [];
    const unsub = subscribeFeedPosts(setPosts, feedLimit, {
      viewerUid: currentUser.uid,
      friendIds: friendList
    });
    return () => unsub();
  }, [currentUser, feedLimit, friendIdsKey]);

  // Fetch any saved posts not currently in active feed when viewing Saved Posts tab
  useEffect(() => {
    if (currentTab !== 'saved' || !currentUser) return;
    const savedIds = profile?.savedPostIds || [];
    const missingIds = savedIds.filter((id) => !posts.some((p) => p.id === id));
    if (missingIds.length === 0) {
      setSavedExtraPosts([]);
      return;
    }
    Promise.allSettled(missingIds.slice(0, 20).map((id) => getDoc(doc(db, 'posts', id))))
      .then((results) => {
        const loaded: PostItem[] = [];
        results.forEach((res) => {
          if (res.status === 'fulfilled' && res.value.exists()) {
            loaded.push({ id: res.value.id, ...res.value.data() } as PostItem);
          }
        });
        setSavedExtraPosts(loaded);
      })
      .catch(() => {});
  }, [currentTab, currentUser, profile?.savedPostIds, posts]);

  const showToast = (message: string, undoPostId?: string) => {
    setFeedToast({ message, undoPostId });
    setTimeout(() => {
      setFeedToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  const handleToggleSavePost = async (postId: string, nextSaved: boolean) => {
    if (!currentUser) return;
    const ok = await toggleSavePost(currentUser.uid, postId, nextSaved);
    if (ok) {
      showToast(nextSaved ? 'Post saved to Saved Posts' : 'Removed from Saved Posts');
    }
  };

  const handleHidePost = async (postId: string) => {
    if (!currentUser) return;
    const ok = await hideFeedPost(currentUser.uid, postId, true);
    if (ok) {
      showToast('Post hidden from your feed.', postId);
    }
  };

  const handleUndoHidePost = async (postId: string) => {
    if (!currentUser) return;
    await hideFeedPost(currentUser.uid, postId, false);
    setFeedToast(null);
  };

  const handleFeedFeedback = async (post: PostItem, kind: 'more' | 'less') => {
    if (!currentUser) return;
    const topic = extractPostTopic(post);
    const ok = await updateFeedTopicPreference(currentUser.uid, topic, kind === 'more' ? 'prefer' : 'mute');
    if (ok) {
      showToast(
        kind === 'more'
          ? 'Got it — we will show more posts like this in For You.'
          : 'Got it — we will show fewer posts like this.'
      );
    }
  };

  const savedPostIdSet = new Set(profile?.savedPostIds || []);
  const hiddenPostIdSet = new Set(profile?.hiddenPostIds || []);
  const preferredTopicSet = new Set(profile?.preferredTopics || []);
  const mutedTopicSet = new Set(profile?.mutedTopics || []);

  // Handle profile navigation
  const handleOpenProfile = (uid?: string) => {
    setSelectedProfileId(uid);
    setCurrentTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f0f2f5] dark:bg-[#18191a] flex flex-col items-center justify-center gap-3">
        <div className="w-12 h-12 rounded-full bg-[#1877f2] flex items-center justify-center text-white font-extrabold text-2xl shadow-lg animate-bounce">
          f
        </div>
        <div className="w-6 h-6 border-3 border-[#1877f2] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-gray-500 font-semibold tracking-wider uppercase">Loading FACELOOK...</span>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthScreen onOpenAndroidModal={() => setShowAndroidModal(true)} />
        <AndroidApkModal isOpen={showAndroidModal} onClose={() => setShowAndroidModal(false)} />
      </>
    );
  }

  return (
    <div className={`min-h-screen bg-[#f0f2f5] dark:bg-[#18191a] flex flex-col ${darkMode ? 'dark' : ''}`}>
      {/* Top Navbar */}
      <Navbar
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setCurrentTab(tab);
          if (tab !== 'profile') setSelectedProfileId(undefined);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenCreatePost={() => setShowCreatePost(true)}
        onOpenCreateStory={() => setShowCreateStory(true)}
        onOpenCreateReel={() => {
          setCurrentTab('reels');
          setShowCreateReel(true);
        }}
        onOpenProfile={handleOpenProfile}
        onOpenAndroidModal={() => setShowAndroidModal(true)}
        onOpenDownloadSource={() => setShowDownloadSourceModal(true)}
        onOpenDiagnostics={() => setShowDiagnosticsModal(true)}
        onOpenGeminiStudio={() => {
          setGeminiInitialTab('compose');
          setGeminiInitialAskPrompt('');
          setShowGeminiModal(true);
        }}
        onOpenGeminiAsk={(initialQ) => {
          setGeminiInitialTab('ask');
          setGeminiInitialAskPrompt(initialQ || '');
          setShowGeminiModal(true);
        }}
        onSelectSearchPost={(post) => {
          setCurrentTab('home');
          setSelectedProfileId(undefined);
          setActiveTopicFilter('');
          setHighlightedPostId(post.id);
          setPosts((prev) => (prev.some((p) => p.id === post.id) ? prev : [post, ...prev]));
          setTimeout(() => {
            document.getElementById(`post-${post.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 120);
        }}
        onSelectSearchReel={(reelId) => {
          setSelectedReelId(reelId);
          setCurrentTab('reels');
          setSelectedProfileId(undefined);
        }}
        onOpenAiStudio={() => setShowAiStudioModal(true)}
        onOpenVoiceTranscriber={() => setShowVoiceTranscriberModal(true)}
        onOpenChatWithUser={(user) => setActiveChatUser(user)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
      />

      {/* Main Body */}
      <div className="flex-1 flex justify-between w-full max-w-[1920px] mx-auto">
        {/* Left Sidebar */}
        <LeftSidebar
          currentTab={currentTab}
          onSelectTab={(tab) => {
            setCurrentTab(tab);
            if (tab !== 'profile') setSelectedProfileId(undefined);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenProfile={() => handleOpenProfile()}
          onOpenAndroidModal={() => setShowAndroidModal(true)}
          onOpenDownloadSource={() => setShowDownloadSourceModal(true)}
          onOpenAiStudio={() => setShowAiStudioModal(true)}
          savedCount={profile?.savedPostIds?.length || 0}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
        />

        {/* Center Content Area */}
        <main className="flex-1 max-w-2xl xl:max-w-3xl min-w-0 px-2 sm:px-4 py-4 mb-16 sm:mb-4">
          {/* TAB 1: News Feed (Home) */}
          {currentTab === 'home' && (
            <div className="space-y-4">
              {/* Stories Strip */}
              <StoriesStrip onOpenCreateStory={() => setShowCreateStory(true)} />

              {/* Live Broadcasts Viewer */}
              <LiveViewer />

              {/* Create Post Bar */}
              <div className="bg-white dark:bg-[#242526] rounded-xl shadow-xs border border-gray-200 dark:border-[#393a3b] p-3 sm:p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <button onClick={() => handleOpenProfile()} className="focus:outline-hidden">
                    <img 
                      src={profile?.avatarUrl || currentUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`} 
                      alt="You" 
                      className="w-10 h-10 rounded-full object-cover border" 
                    />
                  </button>

                  <button
                    onClick={() => setShowCreatePost(true)}
                    className="flex-1 bg-[#f0f2f5] dark:bg-[#3a3b3c] hover:bg-gray-200 dark:hover:bg-[#4e4f50] rounded-full py-2.5 px-4 text-xs sm:text-sm text-gray-500 dark:text-gray-300 text-left transition-colors cursor-pointer"
                  >
                    What's on your mind, {profile?.name?.split(' ')[0] || 'friend'}?
                  </button>
                </div>

                <div className="h-px bg-gray-100 dark:bg-[#393a3b]" />

                {/* Quick Buttons */}
                <div className="flex items-center justify-between pt-0.5 flex-wrap gap-1">
                  <button
                    onClick={() => setShowLiveStudio(true)}
                    className="flex-1 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
                  >
                    <Video className="w-4 h-4 text-red-500" />
                    <span>Live video</span>
                  </button>

                  <button
                    onClick={() => setShowCreatePost(true)}
                    className="flex-1 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
                  >
                    <Image className="w-4 h-4 text-green-500" />
                    <span>Photo/video</span>
                  </button>

                  <button
                    onClick={() => setShowVoiceTranscriberModal(true)}
                    className="flex-1 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                    title="Speak to dictate post (gemini-3.5-transcribe)"
                  >
                    <Mic className="w-4 h-4 text-red-500" />
                    <span className="hidden sm:inline">Voice to Text</span>
                    <span className="sm:hidden">Voice</span>
                  </button>

                  <button
                    onClick={() => {
                      setGeminiInitialTab('ask');
                      setGeminiInitialAskPrompt('');
                      setShowGeminiModal(true);
                    }}
                    className="flex-1 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 flex items-center justify-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                    title="Ask FaceLook AI for instant answers"
                  >
                    <Bot className="w-4 h-4" />
                    <span>Ask AI</span>
                  </button>

                  <button
                    onClick={() => {
                      setGeminiInitialTab('compose');
                      setGeminiInitialAskPrompt('');
                      setShowGeminiModal(true);
                    }}
                    className="flex-1 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1877f2] dark:text-blue-400 transition-colors cursor-pointer"
                    title="Gemini AI Content Generator & Enhancer"
                  >
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span className="hidden sm:inline">Gemini AI</span>
                    <span className="sm:hidden">Studio</span>
                  </button>
                </div>
              </div>

              {/* Recommendation Engine Tabs */}
              <div className="bg-white dark:bg-[#242526] rounded-xl shadow-xs border border-gray-200 dark:border-[#393a3b] p-1.5 flex items-center gap-1 overflow-x-auto scrollbar-none">
                {[
                  { id: 'foryou', label: 'For You', icon: Sparkles, color: 'text-amber-500' },
                  { id: 'following', label: 'Following', icon: Users, color: 'text-blue-500' },
                  { id: 'trending', label: 'Trending', icon: Flame, color: 'text-red-500' },
                  { id: 'recent', label: 'Recent', icon: Clock, color: 'text-emerald-500' }
                ].map((tab) => {
                  const Icon = tab.icon;
                  const isActive = feedFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setFeedFilter(tab.id as any)}
                      className={`flex-1 min-w-[85px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        isActive 
                          ? 'bg-[#1877f2]/10 text-[#1877f2] dark:bg-[#1877f2]/20 dark:text-[#2d88ff]' 
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#1877f2]' : tab.color}`} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Feed Toast / Undo Banner */}
              {feedToast && (
                <div className="bg-gray-900 dark:bg-[#3a3b3c] text-white px-4 py-2.5 rounded-xl shadow-md flex items-center justify-between text-xs animate-fadeIn">
                  <span className="font-semibold">{feedToast.message}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {feedToast.undoPostId && (
                      <button
                        type="button"
                        onClick={() => handleUndoHidePost(feedToast.undoPostId!)}
                        className="px-2.5 py-1 rounded-lg bg-[#1877f2] hover:bg-blue-600 font-bold text-white cursor-pointer"
                      >
                        Undo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setFeedToast(null)}
                      className="text-gray-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Active Topic Filter Pill */}
              {activeTopicFilter && (
                <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-xl px-3.5 py-2 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#1877f2] dark:text-blue-300">
                    Filtering feed by topic: {activeTopicFilter}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTopicFilter('')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#242526] text-gray-700 dark:text-gray-200 font-bold border border-gray-200 dark:border-gray-700 cursor-pointer"
                  >
                    Clear filter
                  </button>
                </div>
              )}

              {/* Posts Feed */}
              {(() => {
                const unblockedPosts = posts.filter(post => {
                  if (blockedUsers.some(b => b.id === post.authorId)) return false;
                  if (post.authorId === currentUser?.uid) return true;
                  if (!post.privacy || post.privacy === 'public') return true;
                  if (post.privacy === 'friends') return friendIds.has(post.authorId);
                  if (post.privacy === 'only_me' && currentUser?.uid && post.allowedViewerIds?.includes(currentUser.uid)) return true;
                  return false;
                });
                const rankedPosts = rankAndFilterFeedPosts(
                  unblockedPosts,
                  feedFilter,
                  friendIds,
                  new Set(),
                  {
                    closeFriendIds,
                    hiddenPostIds: hiddenPostIdSet,
                    preferredTopics: preferredTopicSet,
                    mutedTopics: mutedTopicSet
                  }
                );
                const cleanTopic = activeTopicFilter.replace(/^#/, '').toLowerCase();
                const visiblePosts = cleanTopic
                  ? rankedPosts.filter((p) => (p.content || '').toLowerCase().includes(cleanTopic) || extractPostTopic(p).includes(cleanTopic))
                  : rankedPosts;
                if (visiblePosts.length === 0) {
                  return (
                    <div className="bg-white dark:bg-[#242526] rounded-xl p-8 text-center text-gray-500 border border-gray-200 dark:border-[#393a3b] space-y-2">
                      <Sparkles className="w-8 h-8 text-[#1877f2] mx-auto animate-pulse" />
                      <div className="font-bold text-base text-gray-800 dark:text-gray-200">No posts in {feedFilter} feed yet</div>
                      <p className="text-xs">Create a post or switch feed tabs to discover content!</p>
                    </div>
                  );
                }
                return (
                  <>
                    {visiblePosts.map((post, idx) => (
                      <React.Fragment key={post.id}>
                        <PostCard 
                          post={post} 
                          onOpenProfile={handleOpenProfile}
                          isSaved={savedPostIdSet.has(post.id)}
                          isCloseFriendAuthor={closeFriendIds.has(post.authorId)}
                          isHighlighted={highlightedPostId === post.id}
                          onToggleSave={handleToggleSavePost}
                          onHidePost={handleHidePost}
                          onFeedFeedback={handleFeedFeedback}
                          onSendInMessenger={(p) =>
                            setShareMessengerItem({
                              kind: 'post',
                              id: p.id,
                              authorName: p.authorName,
                              previewText: p.content,
                              mediaUrl: p.mediaType === 'image' ? p.mediaUrl : undefined
                            })
                          }
                        />
                        {/* Sponsored Ad Insertion */}
                        {idx === 1 && activeAds.length > 0 && (
                          <div className="bg-white dark:bg-[#242526] rounded-xl shadow-xs border border-gray-200 dark:border-[#393a3b] overflow-hidden">
                            <div className="p-3.5 flex items-center justify-between border-b border-gray-100 dark:border-[#393a3b]">
                              <div className="flex items-center gap-2.5">
                                <img src={activeAds[0].pageAvatar} alt={activeAds[0].pageName} className="w-9 h-9 rounded-full object-cover border border-gray-200 dark:border-gray-700" />
                                <div>
                                  <div className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                                    {activeAds[0].pageName}
                                    <span className="text-[10px] font-semibold text-[#1877f2] bg-blue-50 dark:bg-blue-900/30 px-1.5 py-0.5 rounded">Sponsored</span>
                                  </div>
                                  <p className="text-[10px] text-gray-500">{activeAds[0].headline}</p>
                                </div>
                              </div>
                              <span className="text-[11px] font-semibold text-gray-400">Ad</span>
                            </div>
                            {activeAds[0].mediaUrl && (
                              <img src={activeAds[0].mediaUrl} alt={activeAds[0].headline} className="w-full max-h-72 object-cover" />
                            )}
                            <div className="p-3.5 bg-gray-50 dark:bg-[#1c1d1e] flex items-center justify-between">
                              <div className="min-w-0 pr-3">
                                <p className="text-xs font-bold text-gray-900 dark:text-gray-100 truncate">{activeAds[0].headline}</p>
                                <p className="text-[11px] text-gray-500 line-clamp-1">{activeAds[0].primaryText}</p>
                              </div>
                              <a
                                href={activeAds[0].destinationUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => recordAdClick(activeAds[0].id)}
                                className="px-3.5 py-1.5 bg-[#1877f2] hover:bg-blue-600 text-white font-bold text-xs rounded-lg shrink-0 flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                              >
                                <span>{activeAds[0].ctaButton}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        )}
                      </React.Fragment>
                    ))}

                    {visiblePosts.length >= feedLimit && (
                      <div className="pt-2 pb-4 text-center">
                        <button
                          onClick={() => setFeedLimit(prev => prev + 15)}
                          className="bg-white dark:bg-[#242526] hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-[#1877f2] font-bold text-xs px-6 py-2.5 rounded-full border border-gray-200 dark:border-[#393a3b] shadow-xs transition-colors cursor-pointer"
                        >
                          Load More Posts
                        </button>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* TAB 2: Reels Short Video Feed */}
          {currentTab === 'reels' && (
            <ReelsView 
              onOpenProfile={handleOpenProfile} 
              initialOpenCreate={showCreateReel}
              onCloseCreate={() => setShowCreateReel(false)}
              initialReelId={selectedReelId}
              onOpenChatWithUser={(user) => setActiveChatUser(user)}
            />
          )}

          {/* TAB 3: Friends & Requests Directory */}
          {currentTab === 'friends' && (
            <FriendsView 
              onOpenProfile={handleOpenProfile} 
              onOpenChatWithUser={(user) => setActiveChatUser(user)} 
            />
          )}

          {/* TAB 4: Profile Page */}
          {currentTab === 'profile' && (
            <ProfileView
              userId={selectedProfileId}
              onOpenCreatePost={() => setShowCreatePost(true)}
              onOpenCreateStory={() => setShowCreateStory(true)}
              onOpenChatWithUser={(user) => setActiveChatUser(user)}
              onOpenDashboard={() => {
                setCurrentTab('dashboard');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* TAB 5: Marketplace */}
          {currentTab === 'marketplace' && (
            <MarketplaceView
              onOpenChatWithUser={(user) => setActiveChatUser(user)}
            />
          )}

          {/* TAB 6: Groups */}
          {currentTab === 'groups' && (
            <GroupsView
              onOpenCreatePost={() => setShowCreatePost(true)}
            />
          )}

          {/* TAB 6B: Saved Posts */}
          {currentTab === 'saved' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-[#242526] rounded-xl p-4 shadow-xs border border-gray-200 dark:border-[#393a3b] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-950/60 text-violet-600 flex items-center justify-center">
                    <Bookmark className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-base text-gray-900 dark:text-white">Saved Posts</h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Posts you bookmarked for later ({savedPostIdSet.size})
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setCurrentTab('home')}
                  className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-[#3a3b3c] text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-200 cursor-pointer"
                >
                  Back to Feed
                </button>
              </div>

              {(() => {
                const combinedMap = new Map<string, PostItem>();
                [...posts, ...savedExtraPosts].forEach((p) => {
                  if (savedPostIdSet.has(p.id) && !blockedUsers.some((b) => b.id === p.authorId)) {
                    combinedMap.set(p.id, p);
                  }
                });
                const savedList = Array.from(combinedMap.values());
                if (savedList.length === 0) {
                  return (
                    <div className="bg-white dark:bg-[#242526] rounded-xl p-10 text-center border border-gray-200 dark:border-[#393a3b] space-y-2">
                      <Bookmark className="w-10 h-10 text-violet-400 mx-auto" />
                      <div className="font-bold text-sm text-gray-800 dark:text-gray-200">No saved posts yet</div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Tap the 3-dot menu on any post and choose &ldquo;Save post&rdquo; to keep it here.
                      </p>
                    </div>
                  );
                }
                return savedList.map((post) => (
                  <PostCard
                    key={`saved_${post.id}`}
                    post={post}
                    onOpenProfile={handleOpenProfile}
                    isSaved={true}
                    isCloseFriendAuthor={closeFriendIds.has(post.authorId)}
                    onToggleSave={handleToggleSavePost}
                    onHidePost={handleHidePost}
                    onFeedFeedback={handleFeedFeedback}
                    onSendInMessenger={(p) =>
                      setShareMessengerItem({
                        kind: 'post',
                        id: p.id,
                        authorName: p.authorName,
                        previewText: p.content,
                        mediaUrl: p.mediaType === 'image' ? p.mediaUrl : undefined
                      })
                    }
                  />
                ));
              })()}
            </div>
          )}

          {/* TAB 7: Professional Dashboard */}
          {currentTab === 'dashboard' && (
            <ProfessionalDashboardView
              onBack={() => {
                setCurrentTab('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenCreatePost={() => setShowCreatePost(true)}
              onOpenCreateReel={() => setShowCreateReel(true)}
              onOpenAccountStatus={() => {
                setCurrentTab('account-status');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenCommunityStandards={() => {
                setCurrentTab('community-standards');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* TAB 8: Account Status */}
          {currentTab === 'account-status' && (
            <AccountStatusView
              onBack={() => {
                setCurrentTab('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenCommunityStandards={() => {
                setCurrentTab('community-standards');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* TAB 9: Community Standards */}
          {currentTab === 'community-standards' && (
            <CommunityStandardsView
              onBack={() => {
                setCurrentTab('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenAccountStatus={() => {
                setCurrentTab('account-status');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* TAB 10: Business Pages & Advertising Manager */}
          {currentTab === 'pages' && (
            <PagesAndAdsView />
          )}

          {/* TAB 11: FaceLook AI Manager & Admin Control Panel */}
          {currentTab === 'admin' && (
            isAdminUser ? <AdminCreatorManagement /> : (
              <div className="bg-white dark:bg-[#242526] rounded-2xl p-8 border border-gray-200 dark:border-[#393a3b] text-center space-y-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Admin Access Restricted</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">You must be signed in with an authorized FaceLook administrator account to access this console.</p>
                <button
                  onClick={() => setCurrentTab('home')}
                  className="mt-2 px-4 py-2 rounded-xl bg-[#1877f2] text-white text-xs font-bold cursor-pointer"
                >
                  Return to Feed
                </button>
              </div>
            )
          )}
        </main>

        {/* Right Sidebar */}
        <RightSidebar
          onOpenChatWithUser={(user) => setActiveChatUser(user)}
          onOpenProfile={handleOpenProfile}
          onSelectTopic={(topic) => {
            setActiveTopicFilter(topic);
            setCurrentTab('home');
            setSelectedProfileId(undefined);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 sm:hidden bg-white dark:bg-[#242526] border-t border-gray-200 dark:border-[#393a3b] h-14 flex items-center justify-around z-40 px-2">
        <button
          onClick={() => { setCurrentTab('home'); setSelectedProfileId(undefined); }}
          className={`flex flex-col items-center justify-center p-1 ${
            currentTab === 'home' ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5">Home</span>
        </button>

        <button
          onClick={() => { setCurrentTab('reels'); setSelectedProfileId(undefined); }}
          className={`flex flex-col items-center justify-center p-1 ${
            currentTab === 'reels' ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <Tv className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5">Reels</span>
        </button>

        <button
          onClick={() => { setCurrentTab('friends'); setSelectedProfileId(undefined); }}
          className={`flex flex-col items-center justify-center p-1 ${
            currentTab === 'friends' ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5">Friends</span>
        </button>

        <button
          onClick={() => { setCurrentTab('marketplace'); setSelectedProfileId(undefined); }}
          className={`flex flex-col items-center justify-center p-1 ${
            currentTab === 'marketplace' ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <Store className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5">Market</span>
        </button>

        <button
          onClick={() => handleOpenProfile()}
          className={`flex flex-col items-center justify-center p-1 ${
            currentTab === 'profile' && !selectedProfileId ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <img 
            src={profile?.avatarUrl || currentUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`} 
            alt="Profile" 
            className="w-5 h-5 rounded-full object-cover" 
          />
          <span className="text-[10px] font-semibold mt-0.5">Menu</span>
        </button>
      </nav>

      {/* Floating Messenger Chat Dock */}
      {activeChatUser && (
        <MessengerDock 
          chatUser={activeChatUser} 
          onClose={() => setActiveChatUser(null)} 
        />
      )}

      {/* Modals */}
      <CreatePostModal 
        isOpen={showCreatePost} 
        onClose={() => {
          setShowCreatePost(false);
          setPostDraftPrefill(null);
        }} 
        onOpenLiveStudio={() => {
          setShowCreatePost(false);
          setShowLiveStudio(true);
        }}
        initialContent={postDraftPrefill?.content}
        initialMediaUrl={postDraftPrefill?.mediaUrl}
        initialMediaType={postDraftPrefill?.mediaType}
      />

      <LiveStudio 
        isOpen={showLiveStudio} 
        onClose={() => setShowLiveStudio(false)} 
      />

      <CreateStoryModal 
        isOpen={showCreateStory} 
        onClose={() => setShowCreateStory(false)} 
      />

      <AndroidApkModal 
        isOpen={showAndroidModal} 
        onClose={() => setShowAndroidModal(false)} 
      />

      <DownloadSourceModal
        isOpen={showDownloadSourceModal}
        onClose={() => setShowDownloadSourceModal(false)}
        onOpenAndroidModal={() => setShowAndroidModal(true)}
      />

      <SystemDiagnosticsModal
        isOpen={showDiagnosticsModal}
        onClose={() => setShowDiagnosticsModal(false)}
      />

      {/* Gemini AI Intelligence Studio Modal */}
      <GeminiIntelligenceModal
        isOpen={showGeminiModal}
        onClose={() => setShowGeminiModal(false)}
        initialTab={geminiInitialTab}
        initialAskPrompt={geminiInitialAskPrompt}
        onApplyPostText={(text) => {
          setPostDraftPrefill({ content: text });
          setShowGeminiModal(false);
          setShowCreatePost(true);
        }}
      />

      {/* Direct Post Share in Messenger Modal */}
      <ShareToMessengerModal
        isOpen={Boolean(shareMessengerItem)}
        onClose={() => setShareMessengerItem(null)}
        item={shareMessengerItem}
        onSentSuccess={(recipient) => {
          if (shareMessengerItem?.kind === 'post') {
            incrementPostShares(shareMessengerItem.id).catch(() => {});
          }
          showToast(`Sent to ${recipient.name} in Messenger!`);
        }}
        onOpenChatWithUser={(user) => setActiveChatUser(user)}
      />

      {/* Standalone Voice to Text Microphone Transcriber Modal */}
      <AudioTranscriberModal
        isOpen={showVoiceTranscriberModal}
        onClose={() => setShowVoiceTranscriberModal(false)}
        onApplyTranscript={(transcript) => {
          setPostDraftPrefill({ content: transcript });
          setShowVoiceTranscriberModal(false);
          setShowCreatePost(true);
        }}
        title="Voice Dictation to Post"
        applyButtonLabel="Create Post with this Text"
      />

      {/* AI Studio Modal: Photo generation & Social Stickers */}
      <AiStudioModal
        isOpen={showAiStudioModal}
        onClose={() => setShowAiStudioModal(false)}
        onUseInPost={(mediaUrl) => {
          setPostDraftPrefill({ mediaUrl, mediaType: 'image' });
          setShowAiStudioModal(false);
          setShowCreatePost(true);
        }}
      />

      {/* Incoming Audio/Video Call Modal for Callee */}
      {incomingCallSession && (
        <CallModal
          session={incomingCallSession}
          onClose={() => setIncomingCallSession(null)}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
