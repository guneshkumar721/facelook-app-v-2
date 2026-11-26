import React, { useState, useRef, useEffect } from 'react';
import { 
  Search, 
  Home, 
  Tv, 
  Store, 
  Users, 
  Gamepad2, 
  Plus, 
  MessageCircle, 
  Bell, 
  Menu, 
  LogOut, 
  User, 
  Settings, 
  Smartphone, 
  Moon, 
  Sun,
  X,
  Check,
  Video,
  Image,
  BookOpen,
  BarChart3,
  Shield,
  ShieldCheck,
  UserCheck,
  ThumbsUp,
  Share2,
  FolderArchive,
  Download,
  Activity,
  Loader2,
  Sparkles,
  Mic,
  Building2,
  Wand2,
  Bot,
  FileText
} from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { auth, db } from '../lib/firebase';
import {
  NotificationItem,
  ConversationItem,
  UserProfile,
  PostItem,
  ReelItem,
  GroupCommunity,
  MarketplaceProduct
} from '../types';
import { subscribeUserNotifications, markNotificationRead } from '../services/notificationsService';
import { subscribeUserConversations } from '../services/messengerService';
import { getAllUsersDirectory } from '../services/friendsService';
import { checkIsAdmin } from '../services/monetizationService';
import { downloadSourceZip } from '../lib/downloadHelper';

interface NavbarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenCreatePost: () => void;
  onOpenCreateStory: () => void;
  onOpenCreateReel: () => void;
  onOpenProfile: (userId?: string) => void;
  onOpenAndroidModal: () => void;
  onOpenDownloadSource?: () => void;
  onOpenDiagnostics?: () => void;
  onOpenGeminiStudio?: () => void;
  onOpenGeminiAsk?: (initialQuestion?: string) => void;
  onSelectSearchPost?: (post: PostItem) => void;
  onSelectSearchReel?: (reelId: string) => void;
  onOpenAiStudio?: () => void;
  onOpenVoiceTranscriber?: () => void;
  onOpenChatWithUser: (user: { id: string; name: string; avatarUrl?: string }) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  onOpenCreatePost,
  onOpenCreateStory,
  onOpenCreateReel,
  onOpenProfile,
  onOpenAndroidModal,
  onOpenDownloadSource,
  onOpenDiagnostics,
  onOpenGeminiStudio,
  onOpenGeminiAsk,
  onSelectSearchPost,
  onSelectSearchReel,
  onOpenAiStudio,
  onOpenVoiceTranscriber,
  onOpenChatWithUser,
  darkMode,
  onToggleDarkMode
}) => {
  const { currentUser, profile, logout } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMessengerMenu, setShowMessengerMenu] = useState(false);
  const [showNotificationsMenu, setShowNotificationsMenu] = useState(false);
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);

  useEffect(() => {
    checkIsAdmin(currentUser).then(setIsAdminUser).catch(() => setIsAdminUser(false));
  }, [currentUser]);

  const handleDownloadZip = async (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (onOpenDownloadSource) {
      onOpenDownloadSource();
      return;
    }
    if (isDownloading) return;
    setIsDownloading(true);
    await downloadSourceZip();
    setTimeout(() => setIsDownloading(false), 2500);
  };
  
  // Universal Interactive Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState<'all' | 'people' | 'posts' | 'reels' | 'groups' | 'marketplace'>('all');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [searchPostResults, setSearchPostResults] = useState<PostItem[]>([]);
  const [searchReelResults, setSearchReelResults] = useState<ReelItem[]>([]);
  const [searchGroupResults, setSearchGroupResults] = useState<GroupCommunity[]>([]);
  const [searchMarketResults, setSearchMarketResults] = useState<MarketplaceProduct[]>([]);
  const [indexedPosts, setIndexedPosts] = useState<PostItem[]>([]);
  const [indexedReels, setIndexedReels] = useState<ReelItem[]>([]);
  const [indexedGroups, setIndexedGroups] = useState<GroupCommunity[]>([]);
  const [indexedMarket, setIndexedMarket] = useState<MarketplaceProduct[]>([]);
  const [searchIndexLoaded, setSearchIndexLoaded] = useState(false);
  const [loadingSearchIndex, setLoadingSearchIndex] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  // Notifications & Messenger counts
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);

  const profileRef = useRef<HTMLDivElement>(null);
  const messengerRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const createRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
      if (messengerRef.current && !messengerRef.current.contains(e.target as Node)) {
        setShowMessengerMenu(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotificationsMenu(false);
      }
      if (createRef.current && !createRef.current.contains(e.target as Node)) {
        setShowCreateMenu(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearching(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Listen to notifications and conversations
  useEffect(() => {
    if (!currentUser) return;
    getAllUsersDirectory(currentUser.uid).then(setAllUsers).catch(() => {});

    if (auth.currentUser) {
      const unsubNotif = subscribeUserNotifications(currentUser.uid, setNotifications);
      const unsubConv = subscribeUserConversations(currentUser.uid, setConversations);
      
      return () => {
        unsubNotif();
        unsubConv();
      };
    }
  }, [currentUser]);

  // Lazy-fetch universal search datasets on first query
  useEffect(() => {
    if (!searchQuery.trim() || !currentUser || searchIndexLoaded || loadingSearchIndex) return;
    setLoadingSearchIndex(true);
    Promise.allSettled([
      getDocs(query(collection(db, 'posts'), where('privacy', '==', 'public'), limit(30))),
      getDocs(query(collection(db, 'reels'), where('privacy', '==', 'public'), limit(25))),
      getDocs(query(collection(db, 'groups'), where('privacy', 'in', ['Public', 'public']), limit(25))),
      getDocs(query(collection(db, 'marketplace_items'), limit(25)))
    ])
      .then(([postsRes, reelsRes, groupsRes, marketRes]) => {
        if (postsRes.status === 'fulfilled') {
          setIndexedPosts(postsRes.value.docs.map((d) => ({ id: d.id, ...d.data() } as PostItem)));
        }
        if (reelsRes.status === 'fulfilled') {
          setIndexedReels(reelsRes.value.docs.map((d) => ({ id: d.id, ...d.data() } as ReelItem)));
        }
        if (groupsRes.status === 'fulfilled') {
          setIndexedGroups(groupsRes.value.docs.map((d) => ({ id: d.id, ...d.data() } as GroupCommunity)));
        }
        if (marketRes.status === 'fulfilled') {
          setIndexedMarket(marketRes.value.docs.map((d) => ({ id: d.id, ...d.data() } as MarketplaceProduct)));
        }
        setSearchIndexLoaded(true);
      })
      .finally(() => setLoadingSearchIndex(false));
  }, [searchQuery, currentUser, searchIndexLoaded, loadingSearchIndex]);

  // Search filtering
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setSearchPostResults([]);
      setSearchReelResults([]);
      setSearchGroupResults([]);
      setSearchMarketResults([]);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    const q = searchQuery.toLowerCase();
    setSearchResults(
      allUsers.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          (u.location && u.location.toLowerCase().includes(q)) ||
          (u.bio && u.bio.toLowerCase().includes(q))
      )
    );
    setSearchPostResults(
      indexedPosts.filter(
        (p) =>
          (p.content && p.content.toLowerCase().includes(q)) ||
          (p.authorName && p.authorName.toLowerCase().includes(q))
      )
    );
    setSearchReelResults(
      indexedReels.filter(
        (r) =>
          (r.caption && r.caption.toLowerCase().includes(q)) ||
          (r.authorName && r.authorName.toLowerCase().includes(q)) ||
          (r.musicTitle && r.musicTitle.toLowerCase().includes(q))
      )
    );
    setSearchGroupResults(
      indexedGroups.filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.category.toLowerCase().includes(q)
      )
    );
    setSearchMarketResults(
      indexedMarket.filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          m.location.toLowerCase().includes(q) ||
          (m.description && m.description.toLowerCase().includes(q))
      )
    );
  }, [searchQuery, allUsers, indexedPosts, indexedReels, indexedGroups, indexedMarket]);

  const unreadNotifsCount = notifications.filter(n => !n.read).length;

  return (
    <header className="sticky top-0 z-40 h-14 bg-white dark:bg-[#242526] border-b border-gray-200 dark:border-[#393a3b] shadow-xs px-2 sm:px-4 flex items-center justify-between transition-colors">
      {/* LEFT: Logo & Search */}
      <div className="flex items-center gap-2">
        <button 
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-1.5 focus:outline-hidden group"
          title="FACELOOK Home"
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#1877f2] to-[#0052cc] flex items-center justify-center text-white font-extrabold text-2xl shadow-sm group-hover:scale-105 transition-transform">
            f
          </div>
          <span className="hidden md:inline font-black text-2xl tracking-tighter text-[#1877f2]">
            facelook
          </span>
        </button>

        {/* Global Live Search Bar */}
        <div className="relative" ref={searchRef}>
          <div className={`flex items-center bg-[#f0f2f5] dark:bg-[#3a3b3c] rounded-full px-3 py-2 transition-all ${
            mobileSearchOpen ? 'w-64 sm:w-60 md:w-64' : 'w-10 sm:w-60 md:w-64 focus-within:w-64 sm:focus-within:w-72'
          }`}>
            <button 
              type="button" 
              onClick={() => setMobileSearchOpen(!mobileSearchOpen)} 
              className="sm:pointer-events-none cursor-pointer"
            >
              <Search className="w-4 h-4 text-gray-500 dark:text-gray-400 shrink-0" />
            </button>
            <input 
              type="text" 
              placeholder="Search people, posts, reels, groups..."
              value={searchQuery}
              onFocus={() => { if (searchQuery.trim()) setIsSearching(true); }}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`bg-transparent border-none text-sm ml-2 focus:outline-hidden text-gray-900 dark:text-gray-100 placeholder-gray-500 w-full ${
                mobileSearchOpen ? 'inline' : 'hidden sm:inline'
              }`}
            />
            {(searchQuery || mobileSearchOpen) && (
              <button 
                onClick={() => {
                  setSearchQuery('');
                  setMobileSearchOpen(false);
                }} 
                className="text-gray-400 hover:text-gray-600 cursor-pointer ml-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Universal Interactive Search Dropdown */}
          {isSearching && (
            <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#242526] rounded-xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden z-50">
              <div className="p-2.5 border-b border-gray-100 dark:border-[#393a3b] flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400">
                <span className="uppercase tracking-wide text-[11px]">
                  Search FACELOOK {loadingSearchIndex ? '(Loading...)' : ''}
                </span>
                <button onClick={() => setSearchQuery('')} className="hover:underline cursor-pointer">Close</button>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 px-2.5 py-2 border-b border-gray-100 dark:border-[#393a3b] overflow-x-auto text-[11px] font-bold">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'people', label: `People (${searchResults.length})` },
                    { id: 'posts', label: `Posts (${searchPostResults.length})` },
                    { id: 'reels', label: `Reels (${searchReelResults.length})` },
                    { id: 'groups', label: `Groups (${searchGroupResults.length})` },
                    { id: 'marketplace', label: `Market (${searchMarketResults.length})` }
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSearchCategory(cat.id)}
                    className={`px-2 py-1 rounded-full whitespace-nowrap cursor-pointer transition-colors ${
                      searchCategory === cat.id
                        ? 'bg-[#1877f2] text-white'
                        : 'bg-gray-100 dark:bg-[#3a3b3c] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#4e4f50]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-[#393a3b]">
                {/* Instant Ask FaceLook AI Trigger */}
                {onOpenGeminiAsk && searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      const q = searchQuery.trim();
                      setIsSearching(false);
                      onOpenGeminiAsk(q);
                    }}
                    className="w-full p-3 flex items-center gap-3 bg-indigo-50/70 dark:bg-indigo-950/30 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/50 text-left cursor-pointer transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#1877f2] to-indigo-600 text-white flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-[#1877f2] dark:text-blue-300 truncate">
                        Ask FaceLook AI: &ldquo;{searchQuery.trim()}&rdquo;
                      </div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400">
                        Get an instant answer powered by Gemini
                      </div>
                    </div>
                  </button>
                )}

                {/* People */}
                {(searchCategory === 'all' || searchCategory === 'people') &&
                  searchResults.slice(0, searchCategory === 'all' ? 3 : 10).map((u) => (
                    <div
                      key={`u_${u.id}`}
                      onClick={() => {
                        onOpenProfile(u.id);
                        setSearchQuery('');
                      }}
                      className="p-2.5 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] cursor-pointer transition-colors"
                    >
                      <img
                        src={u.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.id}`}
                        alt={u.name}
                        className="w-9 h-9 rounded-full object-cover border border-gray-200 dark:border-gray-700"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-xs text-gray-900 dark:text-white truncate">{u.name}</div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">Person &bull; {u.location || u.work || 'Member'}</div>
                      </div>
                    </div>
                  ))}

                {/* Posts */}
                {(searchCategory === 'all' || searchCategory === 'posts') &&
                  searchPostResults.slice(0, searchCategory === 'all' ? 3 : 10).map((p) => (
                    <div
                      key={`p_${p.id}`}
                      onClick={() => {
                        if (onSelectSearchPost) {
                          onSelectSearchPost(p);
                        } else {
                          onSelectTab('home');
                        }
                        setSearchQuery('');
                      }}
                      className="p-2.5 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] cursor-pointer transition-colors"
                    >
                      <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#1877f2] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-xs text-gray-900 dark:text-white truncate">{p.content || 'Media Post'}</div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">Post by {p.authorName}</div>
                      </div>
                    </div>
                  ))}

                {/* Reels */}
                {(searchCategory === 'all' || searchCategory === 'reels') &&
                  searchReelResults.slice(0, searchCategory === 'all' ? 3 : 10).map((r) => (
                    <div
                      key={`r_${r.id}`}
                      onClick={() => {
                        if (onSelectSearchReel) {
                          onSelectSearchReel(r.id);
                        } else {
                          onSelectTab('reels');
                        }
                        setSearchQuery('');
                      }}
                      className="p-2.5 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] cursor-pointer transition-colors"
                    >
                      <div className="w-9 h-9 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 flex items-center justify-center shrink-0">
                        <Video className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-xs text-gray-900 dark:text-white truncate">{r.caption}</div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">Reel by {r.authorName}</div>
                      </div>
                    </div>
                  ))}

                {/* Groups */}
                {(searchCategory === 'all' || searchCategory === 'groups') &&
                  searchGroupResults.slice(0, searchCategory === 'all' ? 3 : 10).map((g) => (
                    <div
                      key={`g_${g.id}`}
                      onClick={() => {
                        onSelectTab('groups');
                        setSearchQuery('');
                      }}
                      className="p-2.5 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] cursor-pointer transition-colors"
                    >
                      <img src={g.coverUrl} alt={g.name} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-xs text-gray-900 dark:text-white truncate">{g.name}</div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">Group &bull; {g.category}</div>
                      </div>
                    </div>
                  ))}

                {/* Marketplace */}
                {(searchCategory === 'all' || searchCategory === 'marketplace') &&
                  searchMarketResults.slice(0, searchCategory === 'all' ? 3 : 10).map((m) => (
                    <div
                      key={`m_${m.id}`}
                      onClick={() => {
                        onSelectTab('marketplace');
                        setSearchQuery('');
                      }}
                      className="p-2.5 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] cursor-pointer transition-colors"
                    >
                      <img src={m.imageUrl} alt={m.title} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-xs text-gray-900 dark:text-white truncate">{m.title}</div>
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold truncate">
                          Marketplace &bull; {m.currency === 'PKR' ? 'Rs.' : '$'}{m.price} &bull; {m.location}
                        </div>
                      </div>
                    </div>
                  ))}

                {!loadingSearchIndex &&
                  searchResults.length === 0 &&
                  searchPostResults.length === 0 &&
                  searchReelResults.length === 0 &&
                  searchGroupResults.length === 0 &&
                  searchMarketResults.length === 0 && (
                    <div className="p-4 text-xs text-center text-gray-500 dark:text-gray-400">
                      No matching people, posts, reels, groups, or items found. Try Ask FaceLook AI above!
                    </div>
                  )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CENTER: Navigation Tabs (Desktop & Tablet) */}
      <nav className="hidden sm:flex items-center h-full max-w-xl flex-1 justify-center px-2">
        <button
          onClick={() => onSelectTab('home')}
          title="Home"
          className={`relative flex items-center justify-center px-6 md:px-10 h-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] rounded-lg transition-colors ${
            currentTab === 'home' ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <Home className="w-6 h-6" />
          {currentTab === 'home' && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1877f2] rounded-t-full" />
          )}
        </button>

        <button
          onClick={() => onSelectTab('reels')}
          title="Reels / Watch"
          className={`relative flex items-center justify-center px-6 md:px-10 h-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] rounded-lg transition-colors ${
            currentTab === 'reels' ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <Tv className="w-6 h-6" />
          {currentTab === 'reels' && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1877f2] rounded-t-full" />
          )}
        </button>

        <button
          onClick={() => onSelectTab('marketplace')}
          title="Marketplace"
          className={`relative flex items-center justify-center px-6 md:px-10 h-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] rounded-lg transition-colors ${
            currentTab === 'marketplace' ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <Store className="w-6 h-6" />
          {currentTab === 'marketplace' && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1877f2] rounded-t-full" />
          )}
        </button>

        <button
          onClick={() => onSelectTab('groups')}
          title="Groups"
          className={`relative flex items-center justify-center px-6 md:px-10 h-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] rounded-lg transition-colors ${
            currentTab === 'groups' ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <Users className="w-6 h-6" />
          {currentTab === 'groups' && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1877f2] rounded-t-full" />
          )}
        </button>

        <button
          onClick={() => onSelectTab('friends')}
          title="Friends & Requests"
          className={`relative flex items-center justify-center px-4 md:px-7 h-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] rounded-lg transition-colors cursor-pointer ${
            currentTab === 'friends' ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <Users className="w-6 h-6" />
          {currentTab === 'friends' && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1877f2] rounded-t-full" />
          )}
        </button>

        <button
          onClick={() => onSelectTab('pages')}
          title="Business Pages & Ads"
          className={`relative flex items-center justify-center px-4 md:px-7 h-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] rounded-lg transition-colors cursor-pointer ${
            currentTab === 'pages' ? 'text-[#1877f2]' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <Building2 className="w-6 h-6" />
          {currentTab === 'pages' && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1877f2] rounded-t-full" />
          )}
        </button>
      </nav>

      {/* RIGHT: Actions & User Avatar */}
      <div className="flex items-center gap-2">
        {/* Android APK Build Quick Action */}
        <button
          onClick={onOpenAndroidModal}
          className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1877f2] bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-full transition-colors border border-blue-200 dark:border-blue-800"
          title="Android APK Build & Install"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Android APK</span>
        </button>

        {/* Source Code ZIP Download Quick Action */}
        <button
          onClick={handleDownloadZip}
          disabled={isDownloading}
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-full transition-colors border border-emerald-200 dark:border-emerald-800 disabled:opacity-75 cursor-pointer shadow-2xs"
          title="Download Complete FACELOOK Source Code (.ZIP)"
        >
          {isDownloading ? (
            <Loader2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-spin" />
          ) : (
            <FolderArchive className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          )}
          <span>{isDownloading ? 'Downloading...' : 'Download ZIP'}</span>
        </button>

        {/* Gemini AI Intelligence Studio Button */}
        {onOpenGeminiStudio && (
          <button
            onClick={onOpenGeminiStudio}
            className="h-10 px-3 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all hover:scale-105 active:scale-95 cursor-pointer"
            title="Open Gemini AI Studio"
          >
            <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
            <span className="hidden md:inline font-extrabold tracking-wide">Gemini AI</span>
          </button>
        )}

        {/* Voice Transcriber Button */}
        {onOpenVoiceTranscriber && (
          <button
            onClick={onOpenVoiceTranscriber}
            className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 flex items-center justify-center transition-colors cursor-pointer"
            title="Microphone Audio Transcriber (gemini-3.5-transcribe)"
          >
            <Mic className="w-5 h-5" />
          </button>
        )}

        {/* Create (+) Icon & Dropdown */}
        <div className="relative" ref={createRef}>
          <button
            onClick={() => setShowCreateMenu(!showCreateMenu)}
            className="w-10 h-10 rounded-full bg-[#e4e6eb] dark:bg-[#3a3b3c] hover:bg-gray-300 dark:hover:bg-[#4e4f50] flex items-center justify-center text-gray-800 dark:text-gray-200 transition-colors"
            title="Create"
          >
            <Plus className="w-5 h-5" />
          </button>

          {showCreateMenu && (
            <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#242526] rounded-xl shadow-2xl border border-gray-200 dark:border-[#393a3b] p-2 z-50">
              <div className="text-xs font-bold text-gray-500 dark:text-gray-400 px-3 py-1 uppercase">Create</div>
              <button 
                onClick={() => { setShowCreateMenu(false); onOpenCreatePost(); }}
                className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-left text-sm text-gray-900 dark:text-white"
              >
                <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/50 text-[#1877f2] flex items-center justify-center">
                  <Image className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-semibold">Post</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Share photo, video, or thoughts</div>
                </div>
              </button>

              <button 
                onClick={() => { setShowCreateMenu(false); onOpenCreateStory(); }}
                className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-left text-sm text-gray-900 dark:text-white"
              >
                <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-600 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-semibold">Story</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Share photo or write something</div>
                </div>
              </button>

              <button 
                onClick={() => { setShowCreateMenu(false); onOpenCreateReel(); }}
                className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-left text-sm text-gray-900 dark:text-white"
              >
                <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/50 text-red-600 flex items-center justify-center">
                  <Video className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-semibold">Reel</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Create short vertical video</div>
                </div>
              </button>

              {onOpenAiStudio && (
                <button 
                  onClick={() => { setShowCreateMenu(false); onOpenAiStudio(); }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-950/40 text-left text-sm text-purple-900 dark:text-purple-200 border-t border-gray-100 dark:border-gray-800 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-600 flex items-center justify-center">
                    <Wand2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold">AI Studio (Art & Stickers)</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">Generate Imagen 3 visual assets</div>
                  </div>
                </button>
              )}

              {onOpenGeminiStudio && (
                <button 
                  onClick={() => { setShowCreateMenu(false); onOpenGeminiStudio(); }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-left text-sm text-indigo-900 dark:text-indigo-200 border-t border-gray-100 dark:border-gray-800 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold">AI Composer & Dictation</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">Gemini 3.5 & 3.8 AI Assistant</div>
                  </div>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Messenger Icon & Dropdown */}
        <div className="relative" ref={messengerRef}>
          <button
            onClick={() => setShowMessengerMenu(!showMessengerMenu)}
            className="w-10 h-10 rounded-full bg-[#e4e6eb] dark:bg-[#3a3b3c] hover:bg-gray-300 dark:hover:bg-[#4e4f50] flex items-center justify-center text-gray-800 dark:text-gray-200 transition-colors relative"
            title="Messenger"
          >
            <MessageCircle className="w-5 h-5" />
            {conversations.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white font-bold text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                {conversations.length}
              </span>
            )}
          </button>

          {showMessengerMenu && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#242526] rounded-xl shadow-2xl border border-gray-200 dark:border-[#393a3b] p-3 z-50">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">Chats</h3>
                <span className="text-xs text-[#1877f2] font-semibold cursor-pointer hover:underline" onClick={() => onSelectTab('friends')}>
                  New Message
                </span>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-[#393a3b]">
                {conversations.length === 0 ? (
                  <div className="p-6 text-center text-gray-500 dark:text-gray-400 text-sm">
                    No active chats yet. Choose a friend from Contacts to chat!
                  </div>
                ) : (
                  conversations.map(conv => {
                    const otherId = conv.participantIds.find(id => id !== currentUser?.uid);
                    const details = otherId && conv.participantDetails ? conv.participantDetails[otherId] : null;
                    const name = details?.name || 'Chat Member';
                    const avatar = details?.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${otherId}`;

                    return (
                      <div
                        key={conv.id}
                        onClick={() => {
                          setShowMessengerMenu(false);
                          if (otherId) onOpenChatWithUser({ id: otherId, name, avatarUrl: avatar });
                        }}
                        className="p-2.5 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] rounded-lg cursor-pointer transition-colors"
                      >
                        <div className="relative">
                          <img src={avatar} alt={name} className="w-11 h-11 rounded-full object-cover" />
                          <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-[#242526]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-sm text-gray-900 dark:text-white truncate">{name}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{conv.lastMessage || 'Active now'}</div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Notifications Icon & Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotificationsMenu(!showNotificationsMenu)}
            className="w-10 h-10 rounded-full bg-[#e4e6eb] dark:bg-[#3a3b3c] hover:bg-gray-300 dark:hover:bg-[#4e4f50] flex items-center justify-center text-gray-800 dark:text-gray-200 transition-colors relative"
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadNotifsCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white font-bold text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                {unreadNotifsCount}
              </span>
            )}
          </button>

          {showNotificationsMenu && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#242526] rounded-xl shadow-2xl border border-gray-200 dark:border-[#393a3b] p-3 z-50">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">Notifications</h3>
                <span className="text-xs text-gray-500 dark:text-gray-400">All caught up</span>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-[#393a3b]">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-gray-500 dark:text-gray-400 text-sm">
                    No new notifications right now.
                  </div>
                ) : (
                  notifications.map(notif => {
                    const getIcon = () => {
                      switch (notif.type) {
                        case 'friend_request':
                        case 'friend_accept':
                          return <UserCheck className="w-3.5 h-3.5 text-[#1877f2]" />;
                        case 'like':
                          return <ThumbsUp className="w-3.5 h-3.5 text-blue-500 fill-current" />;
                        case 'comment':
                        case 'reply':
                          return <MessageCircle className="w-3.5 h-3.5 text-green-500" />;
                        case 'follow':
                          return <Users className="w-3.5 h-3.5 text-purple-500" />;
                        case 'share':
                          return <Share2 className="w-3.5 h-3.5 text-amber-500" />;
                        default:
                          return <Bell className="w-3.5 h-3.5 text-gray-500" />;
                      }
                    };

                    return (
                      <div 
                        key={notif.id}
                        onClick={() => {
                          markNotificationRead(notif.id);
                          setShowNotificationsMenu(false);
                          if (notif.type === 'friend_request' || notif.type === 'friend_accept') {
                            onSelectTab('friends');
                          } else if (notif.senderId) {
                            onOpenProfile(notif.senderId);
                          }
                        }}
                        className={`p-3 flex items-start gap-3 rounded-lg cursor-pointer transition-colors ${
                          notif.read ? 'hover:bg-gray-50 dark:hover:bg-[#3a3b3c]' : 'bg-blue-50/70 dark:bg-blue-950/40'
                        }`}
                      >
                        <div className="relative shrink-0">
                          <img 
                            src={notif.senderAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${notif.senderId}`} 
                            alt={notif.senderName}
                            className="w-10 h-10 rounded-full object-cover border border-gray-200 dark:border-gray-700" 
                          />
                          <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-[#242526] shadow-xs flex items-center justify-center">
                            {getIcon()}
                          </div>
                        </div>
                        <div className="flex-1 text-sm min-w-0">
                          <div className="text-gray-900 dark:text-gray-100 leading-tight font-medium">
                            {notif.title}
                          </div>
                          <div className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mt-1">
                            {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                        {!notif.read && (
                          <div className="w-2.5 h-2.5 rounded-full bg-[#1877f2] shrink-0 self-center" />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Avatar & User Menu */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-1.5 focus:outline-hidden group"
            title={profile?.name || 'Account'}
          >
            <img 
              src={profile?.avatarUrl || currentUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`} 
              alt={profile?.name || 'User'}
              className="w-10 h-10 rounded-full object-cover border-2 border-transparent group-hover:border-[#1877f2] transition-colors" 
            />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#242526] rounded-xl shadow-2xl border border-gray-200 dark:border-[#393a3b] p-2 z-50">
              {/* Profile Card Header */}
              <div 
                onClick={() => { setShowProfileMenu(false); onOpenProfile(); }}
                className="p-2.5 flex items-center gap-3 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] cursor-pointer transition-colors border-b border-gray-100 dark:border-[#393a3b]"
              >
                <img 
                  src={profile?.avatarUrl || currentUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`} 
                  alt={profile?.name}
                  className="w-12 h-12 rounded-full object-cover" 
                />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-gray-900 dark:text-white truncate">{profile?.name || currentUser?.displayName}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{currentUser?.email}</div>
                  <div className="text-xs text-[#1877f2] font-semibold mt-0.5">See your profile</div>
                </div>
              </div>

              {/* Menu Options */}
              <div className="py-1">
                <button
                  onClick={() => { setShowProfileMenu(false); onOpenProfile(); }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-sm text-gray-800 dark:text-gray-200 cursor-pointer"
                >
                  <User className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                  <span>View Profile & Edit Info</span>
                </button>

                <button
                  onClick={() => { setShowProfileMenu(false); onSelectTab('dashboard'); }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-sm text-gray-800 dark:text-gray-200 cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4 text-[#1877f2]" />
                  <div className="flex-1 text-left flex items-center justify-between">
                    <span>Professional Dashboard</span>
                    <span className="text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded-full font-bold">Insights</span>
                  </div>
                </button>

                <button
                  onClick={() => { setShowProfileMenu(false); onSelectTab('account-status'); }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-sm text-gray-800 dark:text-gray-200 cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <div className="flex-1 text-left flex items-center justify-between">
                    <span>Account Status</span>
                    <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded-full font-bold">Standing</span>
                  </div>
                </button>

                <button
                  onClick={() => { setShowProfileMenu(false); onSelectTab('community-standards'); }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-sm text-gray-800 dark:text-gray-200 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Community Standards</span>
                </button>

                {isAdminUser && (
                  <button
                    onClick={() => { setShowProfileMenu(false); onSelectTab('admin'); }}
                    className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 text-sm text-amber-800 dark:text-amber-200 font-semibold cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <div className="flex-1 text-left flex items-center justify-between">
                      <span>AI Manager & Admin Panel</span>
                      <span className="text-[10px] bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200 px-1.5 py-0.5 rounded-full font-bold">Control</span>
                    </div>
                  </button>
                )}

                <button
                  onClick={() => { setShowProfileMenu(false); onOpenAndroidModal(); }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-sm text-gray-800 dark:text-gray-200"
                >
                  <Smartphone className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                  <div className="flex-1 text-left flex items-center justify-between">
                    <span>Android APK Build</span>
                    <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-bold">APK Ready</span>
                  </div>
                </button>

                <button
                  onClick={(e) => {
                    setShowProfileMenu(false);
                    handleDownloadZip(e);
                  }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-sm text-emerald-700 dark:text-emerald-300 font-semibold cursor-pointer transition-colors"
                >
                  <FolderArchive className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <div className="flex-1 text-left flex items-center justify-between">
                    <span>Source Code ZIP</span>
                    <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 px-1.5 py-0.5 rounded-full font-bold">ZIP Ready</span>
                  </div>
                </button>

                {onOpenDiagnostics && (
                  <button
                    onClick={() => { setShowProfileMenu(false); onOpenDiagnostics(); }}
                    className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-sm text-indigo-700 dark:text-indigo-300 font-semibold transition-colors"
                  >
                    <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <div className="flex-1 text-left flex items-center justify-between">
                      <span>Live Connection & Build</span>
                      <span className="flex items-center gap-1 text-[10px] bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 px-1.5 py-0.5 rounded-full font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live OK
                      </span>
                    </div>
                  </button>
                )}

                <button
                  onClick={onToggleDarkMode}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-sm text-gray-800 dark:text-gray-200"
                >
                  {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-gray-600 dark:text-gray-400" />}
                  <div className="flex-1 text-left flex items-center justify-between">
                    <span>Display Mode</span>
                    <span className="text-xs text-gray-500">{darkMode ? 'Dark' : 'Light'}</span>
                  </div>
                </button>

                <div className="h-px bg-gray-200 dark:bg-[#393a3b] my-1" />

                <button
                  onClick={() => { setShowProfileMenu(false); logout(); }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-sm text-red-600 dark:text-red-400 transition-colors font-semibold"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
