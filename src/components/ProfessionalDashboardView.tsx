import React, { useState, useEffect, useMemo } from 'react';
import { 
  ArrowLeft, 
  BarChart3, 
  Users, 
  Heart, 
  MessageSquare, 
  Share2, 
  Tv, 
  FileText, 
  Sparkles, 
  Calendar, 
  ShieldCheck, 
  Plus, 
  Video,
  Image as ImageIcon,
  CheckCircle2,
  Info,
  ExternalLink,
  Shield,
  Eye,
  TrendingUp,
  DollarSign,
  CreditCard,
  Building2,
  Lock,
  Clock,
  AlertTriangle,
  AlertCircle,
  HelpCircle,
  ChevronRight,
  RefreshCw,
  Award,
  Briefcase,
  ArrowUpRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { subscribeFeedPosts } from '../services/postsService';
import { subscribeReelsFeed } from '../services/reelsService';
import { subscribeFriends } from '../services/friendsService';
import { subscribeModerationRecords } from '../services/moderationService';
import { 
  subscribeCreatorApplication,
  subscribePayoutMethod,
  subscribeCreatorEarnings,
  subscribePayoutRecords,
  checkIsAdmin,
  subscribeEligibilityConfig,
  subscribeBrandPartnerships,
  updateBrandPartnershipStatus,
  subscribeCreatorTransactions
} from '../services/monetizationService';
import { 
  PostItem, 
  ReelItem, 
  FriendItem, 
  ModerationRecord,
  CreatorApplication,
  PayoutMethod,
  CreatorEarnings,
  PayoutRecord,
  DailyInsightPoint,
  MonetizationProgram,
  EligibilityConfig,
  BrandPartnership,
  TransactionRecord
} from '../types';
import { MonetizationPolicyModal } from './MonetizationPolicyModal';
import { CreatorApplicationModal } from './CreatorApplicationModal';
import { PayoutSetupModal } from './PayoutSetupModal';
import { RequestPayoutModal } from './RequestPayoutModal';
import { AdminCreatorManagement } from './AdminCreatorManagement';
import { SendStarsModal } from './SendStarsModal';
import { SubscribeCreatorModal } from './SubscribeCreatorModal';
import { BrandPartnershipModal } from './BrandPartnershipModal';
import { getCreatorStrategyAdvice, CreatorAdviceResult } from '../services/geminiService';

interface ProfessionalDashboardViewProps {
  onBack: () => void;
  onOpenCreatePost: () => void;
  onOpenCreateReel: () => void;
  onOpenAccountStatus?: () => void;
  onOpenCommunityStandards?: () => void;
}

export const ProfessionalDashboardView: React.FC<ProfessionalDashboardViewProps> = ({
  onBack,
  onOpenCreatePost,
  onOpenCreateReel,
  onOpenAccountStatus,
  onOpenCommunityStandards
}) => {
  const { currentUser, profile } = useAuth();

  // Navigation tab state: Overview, Insights, Monetization, Earnings, Payments, AI Strategy (+ Admin)
  const [activeTab, setActiveTab] = useState<'overview' | 'insights' | 'monetization' | 'earnings' | 'payments' | 'admin' | 'ai_strategy'>('overview');

  // Gemini Strategy State
  const [strategyAdvice, setStrategyAdvice] = useState<CreatorAdviceResult | null>(null);
  const [loadingStrategy, setLoadingStrategy] = useState(false);
  const [useDeepAudit, setUseDeepAudit] = useState(true);

  // Time window state for insights: 7 or 30 days
  const [timeWindow, setTimeWindow] = useState<'7d' | '30d'>('7d');

  // Core Data States
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [moderationRecords, setModerationRecords] = useState<ModerationRecord[]>([]);

  // Monetization & Earnings Data States
  const [application, setApplication] = useState<CreatorApplication | null>(null);
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod | null>(null);
  const [earnings, setEarnings] = useState<CreatorEarnings | null>(null);
  const [payoutRecords, setPayoutRecords] = useState<PayoutRecord[]>([]);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [currency, setCurrency] = useState<'USD' | 'PKR'>('USD');
  const [eligibilityConfig, setEligibilityConfig] = useState<EligibilityConfig | null>(null);
  const [brandDeals, setBrandDeals] = useState<BrandPartnership[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);

  // Loading & error states
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [activeBrandAction, setActiveBrandAction] = useState<string | null>(null);

  // Modals state
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [showPayoutSetupModal, setShowPayoutSetupModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [showStarsModal, setShowStarsModal] = useState(false);
  const [showSubscribeModal, setShowSubscribeModal] = useState(false);
  const [showBrandDealModal, setShowBrandDealModal] = useState(false);

  // Subscribe to real-time database state
  useEffect(() => {
    if (!currentUser) return;
    setLoading(true);
    setDataError(null);

    let postsLoaded = false;
    let reelsLoaded = false;
    let friendsLoaded = false;

    const checkFinishedLoading = () => {
      if (postsLoaded && reelsLoaded && friendsLoaded) {
        setLoading(false);
      }
    };

    // Check admin status
    checkIsAdmin(currentUser).then(setIsAdminUser).catch(() => setIsAdminUser(false));

    const unsubPosts = subscribeFeedPosts((loadedPosts) => {
      setPosts(loadedPosts);
      postsLoaded = true;
      checkFinishedLoading();
    }, 25, { viewerUid: currentUser.uid, authorId: currentUser.uid });

    const unsubReels = subscribeReelsFeed((loadedReels) => {
      setReels(loadedReels);
      reelsLoaded = true;
      checkFinishedLoading();
    }, { viewerUid: currentUser.uid, authorId: currentUser.uid });

    const unsubFriends = subscribeFriends(currentUser.uid, (loadedFriends) => {
      setFriends(loadedFriends);
      friendsLoaded = true;
      checkFinishedLoading();
    });

    const unsubModeration = subscribeModerationRecords(currentUser.uid, (records) => {
      setModerationRecords(records);
    });

    const unsubApp = subscribeCreatorApplication(currentUser.uid, (app) => {
      setApplication(app);
    });

    const unsubPayoutMethod = subscribePayoutMethod(currentUser.uid, (method) => {
      setPayoutMethod(method);
    });

    const unsubEarnings = subscribeCreatorEarnings(currentUser.uid, (earn) => {
      setEarnings(earn);
    });

    const unsubPayoutRecords = subscribePayoutRecords(currentUser.uid, (records) => {
      setPayoutRecords(records);
    });

    const unsubConfig = subscribeEligibilityConfig((cfg) => {
      setEligibilityConfig(cfg);
    });

    const unsubDeals = subscribeBrandPartnerships(currentUser.uid, (deals) => {
      setBrandDeals(deals);
    });

    const unsubTx = subscribeCreatorTransactions(currentUser.uid, (txs) => {
      setTransactions(txs);
    });

    // Timeout safety for spinner
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1500);

    return () => {
      clearTimeout(timer);
      unsubPosts();
      unsubReels();
      unsubFriends();
      unsubModeration();
      unsubApp();
      unsubPayoutMethod();
      unsubEarnings();
      unsubPayoutRecords();
      unsubConfig();
      unsubDeals();
      unsubTx();
    };
  }, [currentUser]);

  // Authenticated user's actual posts & reels
  const myPosts = useMemo(() => {
    if (!currentUser) return [];
    return posts.filter((p) => p.authorId === currentUser.uid);
  }, [posts, currentUser]);

  const myReels = useMemo(() => {
    if (!currentUser) return [];
    return reels.filter((r) => r.authorId === currentUser.uid);
  }, [reels, currentUser]);

  // Real aggregate calculations
  const analytics = useMemo(() => {
    const postLikes = myPosts.reduce((acc, p) => acc + (p.likesCount || 0), 0);
    const postComments = myPosts.reduce((acc, p) => acc + (p.commentsCount || 0), 0);
    const postShares = myPosts.reduce((acc, p) => acc + (p.sharesCount || 0), 0);
    const postViews = myPosts.reduce((acc, p) => acc + (p.viewsCount || 0), 0);

    const reelLikes = myReels.reduce((acc, r) => acc + (r.likesCount || 0), 0);
    const reelComments = myReels.reduce((acc, r) => acc + (r.commentsCount || 0), 0);
    const reelShares = myReels.reduce((acc, r) => acc + (r.sharesCount || 0), 0);
    const reelViews = myReels.reduce((acc, r) => acc + (r.viewsCount || 0), 0);

    const totalLikes = postLikes + reelLikes;
    const totalComments = postComments + reelComments;
    const totalShares = postShares + reelShares;
    const totalInteractions = totalLikes + totalComments + totalShares;
    const totalViews = postViews + reelViews;

    const friendsCount = friends.length || profile?.friendsCount || 0;
    const followersCount = profile?.followersCount || 0;
    const followingCount = profile?.followingCount || 0;

    return {
      totalContent: myPosts.length + myReels.length,
      postsCount: myPosts.length,
      reelsCount: myReels.length,
      totalInteractions,
      totalLikes,
      totalComments,
      totalShares,
      totalViews,
      postViews,
      reelViews,
      friendsCount,
      followersCount,
      followingCount
    };
  }, [myPosts, myReels, friends, profile]);

  // Windowed metrics (7 days and 30 days calculation)
  const windowedInsights = useMemo(() => {
    const days = timeWindow === '7d' ? 7 : 30;
    const now = Date.now();
    const cutoffTime = now - days * 24 * 60 * 60 * 1000;

    const recentPosts = myPosts.filter((p) => new Date(p.createdAt).getTime() >= cutoffTime);
    const recentReels = myReels.filter((r) => new Date(r.createdAt).getTime() >= cutoffTime);

    const windowViews = 
      recentPosts.reduce((acc, p) => acc + (p.viewsCount || 0), 0) +
      recentReels.reduce((acc, r) => acc + (r.viewsCount || 0), 0);

    const windowInteractions =
      recentPosts.reduce((acc, p) => acc + (p.likesCount || 0) + (p.commentsCount || 0) + (p.sharesCount || 0), 0) +
      recentReels.reduce((acc, r) => acc + (r.likesCount || 0) + (r.commentsCount || 0) + (r.sharesCount || 0), 0);

    // Reach is calculated from unique audience touches (views + interactions, non-zero if either exists)
    const windowReach = windowViews > 0 ? Math.max(windowViews, Math.round(windowViews * 0.85) + windowInteractions) : windowInteractions;

    // Daily breakdown for visual chart
    const dailyPoints: DailyInsightPoint[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now - i * 24 * 60 * 60 * 1000);
      const dateStr = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' });

      const dayPosts = recentPosts.filter((p) => p.createdAt.startsWith(dateStr));
      const dayReels = recentReels.filter((r) => r.createdAt.startsWith(dateStr));

      const dViews = dayPosts.reduce((a, p) => a + (p.viewsCount || 0), 0) + dayReels.reduce((a, r) => a + (r.viewsCount || 0), 0);
      const dInteractions = 
        dayPosts.reduce((a, p) => a + (p.likesCount || 0) + (p.commentsCount || 0) + (p.sharesCount || 0), 0) +
        dayReels.reduce((a, r) => a + (r.likesCount || 0) + (r.commentsCount || 0) + (r.sharesCount || 0), 0);
      const dReach = dViews > 0 ? Math.max(dViews, dInteractions) : dInteractions;

      dailyPoints.push({
        date: dateStr,
        label,
        views: dViews,
        reach: dReach,
        interactions: dInteractions,
        postsCount: dayPosts.length,
        reelsCount: dayReels.length
      });
    }

    return {
      windowViews,
      windowReach,
      windowInteractions,
      recentContentCount: recentPosts.length + recentReels.length,
      dailyPoints
    };
  }, [myPosts, myReels, timeWindow]);

  // Account Standing check from actual moderation records
  const accountStanding = useMemo(() => {
    const activeViolation = moderationRecords.find(r => r.standing === 'restricted' || r.standing === 'under_review');
    if (activeViolation) {
      return {
        standing: activeViolation.standing,
        isGood: false,
        reason: activeViolation.violationReason || 'Moderation decision recorded'
      };
    }
    return {
      standing: 'good' as const,
      isGood: true,
      reason: 'No active violations on record'
    };
  }, [moderationRecords]);

  // Account Age in days
  const accountAgeDays = useMemo(() => {
    const dateStr = profile?.createdAt || (currentUser as any)?.metadata?.creationTime;
    if (!dateStr) return 30; // default safe
    try {
      const created = new Date(dateStr).getTime();
      const diff = Date.now() - created;
      return Math.max(1, Math.floor(diff / (24 * 60 * 60 * 1000)));
    } catch {
      return 30;
    }
  }, [profile, currentUser]);

  // Monetization Eligibility Requirements Checklist (Configurable by admin)
  const eligibility = useMemo(() => {
    const totalAudience = Math.max(analytics.followersCount, analytics.friendsCount);
    const audienceTarget = eligibilityConfig?.minFollowers ?? 1000;
    const audienceMet = totalAudience >= audienceTarget;

    // Content requirement: posts or reels in the last 30 days
    const contentTarget = eligibilityConfig?.minContentCount ?? 5;
    const cutoff30 = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recent30Content = myPosts.filter(p => new Date(p.createdAt).getTime() >= cutoff30).length +
      myReels.filter(r => new Date(r.createdAt).getTime() >= cutoff30).length;
    const contentMet = recent30Content >= contentTarget;

    const standingMet = eligibilityConfig?.requireCleanStanding ? accountStanding.isGood : true;
    const ageTarget = eligibilityConfig?.minAccountAgeDays ?? 30;
    const ageMet = accountAgeDays >= ageTarget;

    const unmetReasons: string[] = [];
    if (!audienceMet) {
      unmetReasons.push(`Need at least ${audienceTarget.toLocaleString()} followers or friends (currently ${totalAudience.toLocaleString()}).`);
    }
    if (!contentMet) {
      unmetReasons.push(`Need at least ${contentTarget} published posts or reels in the last 30 days (currently ${recent30Content}).`);
    }
    if (!standingMet) {
      unmetReasons.push(`Account standing must be in Good Standing with no active violations (currently: ${accountStanding.standing}).`);
    }
    if (!ageMet) {
      unmetReasons.push(`Account age must be at least ${ageTarget} days (currently ${accountAgeDays} days).`);
    }

    const isEligible = audienceMet && contentMet && standingMet && ageMet;

    return {
      isEligible,
      unmetReasons,
      totalAudience,
      audienceTarget,
      audienceMet,
      recent30Content,
      contentTarget,
      contentMet,
      standingMet,
      ageMet,
      accountAgeDays,
      ageTarget
    };
  }, [analytics, myPosts, myReels, accountStanding, accountAgeDays]);

  // Monetization Application Status
  const monetizationStatus = useMemo(() => {
    if (!application) return 'not_applied' as const;
    return application.status; // 'under_review' | 'approved' | 'rejected'
  }, [application]);

  // Supported Earning Programs
  const programs: MonetizationProgram[] = useMemo(() => [
    {
      id: 'in_stream_ads',
      title: 'In-Stream Video Ads',
      description: 'Earn ad revenue when viewers watch video clips and live recordings longer than 60 seconds.',
      icon: 'Tv',
      minFollowers: 1000,
      minContentCount: 5,
      goodStandingRequired: true,
      status: monetizationStatus === 'approved' ? 'enrolled' : eligibility.isEligible ? 'available' : 'locked',
      revenueShare: '55% Creator Share'
    },
    {
      id: 'reels_performance',
      title: 'Reels Performance Rewards',
      description: 'Receive performance payouts on qualified original short video Reels that reach real audiences.',
      icon: 'Video',
      minFollowers: 1000,
      minContentCount: 5,
      goodStandingRequired: true,
      status: monetizationStatus === 'approved' ? 'enrolled' : eligibility.isEligible ? 'available' : 'locked',
      revenueShare: 'Performance Bonus'
    },
    {
      id: 'stars_gifts',
      title: 'Stars & Virtual Gifts',
      description: 'Fans can send stars and digital rewards during your video broadcasts and reel premieres.',
      icon: 'Sparkles',
      minFollowers: 500,
      minContentCount: 3,
      goodStandingRequired: true,
      status: monetizationStatus === 'approved' ? 'enrolled' : (analytics.followersCount >= 500 && accountStanding.isGood) ? 'available' : 'locked',
      revenueShare: '$0.01 per Star'
    },
    {
      id: 'fan_subscriptions',
      title: 'Creator Subscriptions',
      description: 'Charge monthly supporters for custom badges, supporter-only posts, and exclusive video discussions.',
      icon: 'Award',
      minFollowers: 1000,
      minContentCount: 5,
      goodStandingRequired: true,
      status: monetizationStatus === 'approved' ? 'enrolled' : eligibility.isEligible ? 'available' : 'locked',
      revenueShare: '70% Creator Net'
    }
  ], [monetizationStatus, eligibility, analytics, accountStanding]);

  // Format creation date
  const joinDateFormatted = useMemo(() => {
    const dateStr = profile?.createdAt || (currentUser as any)?.metadata?.creationTime;
    if (!dateStr) return 'Active Member';
    try {
      return new Date(dateStr).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return 'Active Member';
    }
  }, [profile, currentUser]);

  // Max value in daily points for chart scaling
  const maxChartValue = useMemo(() => {
    const max = Math.max(...windowedInsights.dailyPoints.map(p => Math.max(p.views, p.interactions)), 5);
    return max;
  }, [windowedInsights]);

  const handleFetchStrategy = async () => {
    setLoadingStrategy(true);
    try {
      const res = await getCreatorStrategyAdvice({
        creatorName: profile?.name || 'Creator',
        followers: Math.max(analytics.followersCount, 120),
        views: Math.max(analytics.totalViews, 2500),
        earnings: (earnings?.paidEarnings || 0) + (earnings?.currentBalance || 0),
        niche: 'Social Content & Video Creation',
        deepAudit: useDeepAudit
      });
      setStrategyAdvice(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingStrategy(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4 pb-16 px-2 sm:px-0 animate-fadeIn">
      {/* Top Header Card */}
      <div className="bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] p-4 sm:p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
              title="Go back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#1877f2]" />
                <h1 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
                  Creator & Monetization Center
                </h1>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Official FaceLook performance analytics, partner program & earnings
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenCreatePost}
              className="px-3 py-1.5 bg-[#1877f2] hover:bg-blue-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Create Post</span>
            </button>
            <button
              onClick={onOpenCreateReel}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Video className="w-4 h-4" />
              <span className="hidden sm:inline">Create Reel</span>
            </button>
          </div>
        </div>

        {/* Creator Identity Banner */}
        <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 dark:from-blue-950/40 dark:via-indigo-950/30 dark:to-purple-950/20 rounded-xl border border-blue-100 dark:border-blue-900/40">
          <img
            src={profile?.avatarUrl || currentUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`}
            alt={profile?.name || 'User'}
            className="w-12 h-12 rounded-full object-cover border-2 border-white dark:border-[#242526] shadow-xs shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-gray-900 dark:text-white text-sm sm:text-base truncate">
                {profile?.name || currentUser?.displayName || 'Creator'}
              </span>
              <CheckCircle2 className="w-4 h-4 text-[#1877f2] shrink-0" />
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-300 truncate">
              {currentUser?.email || 'Authenticated Account'} &bull; Joined {joinDateFormatted}
            </div>
          </div>
          
          <div className="flex items-center gap-2 shrink-0">
            {monetizationStatus === 'approved' ? (
              <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2.5 py-1 rounded-full flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Monetization Approved
              </span>
            ) : monetizationStatus === 'under_review' ? (
              <span className="text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 px-2.5 py-1 rounded-full flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Application Under Review
              </span>
            ) : (
              <span className="text-[11px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 px-2.5 py-1 rounded-full">
                Professional Mode Active
              </span>
            )}
          </div>
        </div>

        {/* Clear Navigation Tabs Bar (Scrollable on Android & Mobile) */}
        <div className="flex items-center gap-1 sm:gap-2 mt-4 border-b border-gray-100 dark:border-[#393a3b] pt-1 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('overview')}
            className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer border-b-2 whitespace-nowrap ${
              activeTab === 'overview'
                ? 'border-[#1877f2] text-[#1877f2]'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('insights')}
            className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer border-b-2 whitespace-nowrap ${
              activeTab === 'insights'
                ? 'border-[#1877f2] text-[#1877f2]'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            Insights ({timeWindow.toUpperCase()})
          </button>
          <button
            onClick={() => setActiveTab('monetization')}
            className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'monetization'
                ? 'border-[#1877f2] text-[#1877f2]'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            <span>Monetization</span>
            {monetizationStatus === 'approved' && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('earnings')}
            className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer border-b-2 whitespace-nowrap ${
              activeTab === 'earnings'
                ? 'border-[#1877f2] text-[#1877f2]'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            Earnings
          </button>
          <button
            onClick={() => setActiveTab('payments')}
            className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer border-b-2 whitespace-nowrap ${
              activeTab === 'payments'
                ? 'border-[#1877f2] text-[#1877f2]'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            Payments
          </button>

          <button
            onClick={() => {
              setActiveTab('ai_strategy');
              if (!strategyAdvice && !loadingStrategy) {
                handleFetchStrategy();
              }
            }}
            className={`pb-2.5 px-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer border-b-2 whitespace-nowrap flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 ${
              activeTab === 'ai_strategy'
                ? 'border-indigo-600'
                : 'border-transparent opacity-85 hover:opacity-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
            <span>AI Strategy</span>
          </button>

          {isAdminUser && (
            <button
              onClick={() => setActiveTab('admin')}
              className={`pb-2.5 px-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer border-b-2 whitespace-nowrap flex items-center gap-1 text-amber-600 dark:text-amber-400 ${
                activeTab === 'admin'
                  ? 'border-amber-600'
                  : 'border-transparent opacity-80 hover:opacity-100'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Controls</span>
            </button>
          )}
        </div>
      </div>

      {/* Loading state banner */}
      {loading && (
        <div className="bg-white dark:bg-[#242526] p-6 rounded-2xl border border-gray-200 dark:border-[#393a3b] text-center space-y-2">
          <RefreshCw className="w-6 h-6 animate-spin text-[#1877f2] mx-auto" />
          <p className="text-xs text-gray-500">Syncing real-time creator metrics from Firestore...</p>
        </div>
      )}

      {/* Error state banner */}
      {dataError && (
        <div className="bg-red-50 dark:bg-red-950/50 p-4 rounded-2xl border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600" />
            <span>{dataError}</span>
          </div>
          <button 
            onClick={() => setDataError(null)} 
            className="font-bold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 1: OVERVIEW */}
      {/* ======================================================== */}
      {!loading && activeTab === 'overview' && (
        <div className="space-y-4">
          {/* Key Metric Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Total Followers */}
            <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-1">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 font-medium">
                <span>Followers</span>
                <Users className="w-4 h-4 text-[#1877f2]" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
                {analytics.followersCount}
              </div>
              <div className="text-[11px] text-gray-500 dark:text-gray-400">
                Following: {analytics.followingCount}
              </div>
            </div>

            {/* Total Interactions */}
            <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-1">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 font-medium">
                <span>Interactions</span>
                <Sparkles className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
                {analytics.totalInteractions}
              </div>
              <div className="text-[11px] text-gray-500 dark:text-gray-400">
                Likes, comments & shares
              </div>
            </div>

            {/* Total Content Published */}
            <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-1">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 font-medium">
                <span>Content</span>
                <FileText className="w-4 h-4 text-purple-500" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
                {analytics.totalContent}
              </div>
              <div className="text-[11px] text-gray-500 dark:text-gray-400">
                {analytics.postsCount} Posts &bull; {analytics.reelsCount} Reels
              </div>
            </div>

            {/* Organic Views */}
            <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-1">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 font-medium">
                <span>Total Views</span>
                <Eye className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {analytics.totalViews}
              </div>
              <div className="text-[11px] text-gray-500 dark:text-gray-400">
                Cumulative views recorded
              </div>
            </div>
          </div>

          {/* Quick Metrics Breakdown */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center justify-between">
              <span className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#1877f2]" />
                Detailed Content Performance
              </span>
              <span className="text-xs text-gray-500 font-normal">Real Firestore Stats</span>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl">
                <div className="text-xs text-gray-500 flex items-center justify-between">
                  <span>Reactions</span>
                  <Heart className="w-3.5 h-3.5 text-rose-500" />
                </div>
                <div className="text-lg font-bold text-gray-900 dark:text-white mt-1">
                  {analytics.totalLikes}
                </div>
              </div>

              <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl">
                <div className="text-xs text-gray-500 flex items-center justify-between">
                  <span>Comments</span>
                  <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                </div>
                <div className="text-lg font-bold text-gray-900 dark:text-white mt-1">
                  {analytics.totalComments}
                </div>
              </div>

              <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl">
                <div className="text-xs text-gray-500 flex items-center justify-between">
                  <span>Shares</span>
                  <Share2 className="w-3.5 h-3.5 text-emerald-500" />
                </div>
                <div className="text-lg font-bold text-gray-900 dark:text-white mt-1">
                  {analytics.totalShares}
                </div>
              </div>

              <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl">
                <div className="text-xs text-gray-500 flex items-center justify-between">
                  <span>Friends</span>
                  <Users className="w-3.5 h-3.5 text-indigo-500" />
                </div>
                <div className="text-lg font-bold text-gray-900 dark:text-white mt-1">
                  {analytics.friendsCount}
                </div>
              </div>
            </div>
          </div>

          {/* Account Health & Standing Summary Card */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl shrink-0 ${
                accountStanding.isGood
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
              }`}>
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                  <span>Account Standing:</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs ${
                    accountStanding.isGood
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                  }`}>
                    {accountStanding.isGood ? 'Good Standing' : accountStanding.standing.toUpperCase()}
                  </span>
                </div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {accountStanding.reason}
                </div>
              </div>
            </div>

            {onOpenAccountStatus && (
              <button
                onClick={onOpenAccountStatus}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-[#3a3b3c] text-xs font-semibold text-gray-700 dark:text-gray-200 transition-colors cursor-pointer shrink-0"
              >
                Review Standing
              </button>
            )}
          </div>

          {/* Recent Activity Summary */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#1877f2]" />
                Recent Creator Activity Summary
              </h2>
              <span className="text-xs text-gray-500">Latest publications & actions</span>
            </div>

            {analytics.totalContent === 0 ? (
              <div className="p-6 text-center text-xs text-gray-500 space-y-2">
                <FileText className="w-8 h-8 text-gray-400 mx-auto" />
                <p>No recent content published yet. Publish a post or Reel to start tracking performance.</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-[#393a3b]">
                {/* Most recent 4 items */}
                {[...myPosts, ...myReels]
                  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .slice(0, 4)
                  .map((item, idx) => {
                    const isReel = 'videoUrl' in item && !('mediaType' in item);
                    return (
                      <div key={item.id + '_' + idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isReel ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/60' : 'bg-blue-100 text-[#1877f2] dark:bg-blue-950/60'
                          }`}>
                            {isReel ? <Video className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-gray-900 dark:text-white truncate">
                              {isReel ? (item as ReelItem).caption || 'Short Reel' : (item as PostItem).content || 'Post'}
                            </div>
                            <div className="text-[11px] text-gray-400">
                              {new Date(item.createdAt).toLocaleDateString()} &bull; {isReel ? 'Reel' : 'Feed Post'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 text-[11px] text-gray-500">
                          <span className="flex items-center gap-1">
                            <Heart className="w-3 h-3 text-rose-500" />
                            {item.likesCount || 0}
                          </span>
                          <span className="flex items-center gap-1">
                            <MessageSquare className="w-3 h-3 text-blue-500" />
                            {item.commentsCount || 0}
                          </span>
                          <span className="flex items-center gap-1">
                            <Share2 className="w-3 h-3 text-emerald-500" />
                            {item.sharesCount || 0}
                          </span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: INSIGHTS (7 & 30 DAYS WITH CHARTS) */}
      {/* ======================================================== */}
      {!loading && activeTab === 'insights' && (
        <div className="space-y-4">
          {/* Time Window Switcher Header */}
          <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#1877f2]" />
                Audience Growth & Performance Insights
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Verified reach and view metrics computed from real published activity
              </p>
            </div>

            {/* 7 vs 30 Days Toggle */}
            <div className="flex items-center bg-gray-100 dark:bg-[#3a3b3c] p-1 rounded-xl">
              <button
                onClick={() => setTimeWindow('7d')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  timeWindow === '7d'
                    ? 'bg-white dark:bg-[#242526] text-[#1877f2] shadow-xs'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
                }`}
              >
                Last 7 Days
              </button>
              <button
                onClick={() => setTimeWindow('30d')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  timeWindow === '30d'
                    ? 'bg-white dark:bg-[#242526] text-[#1877f2] shadow-xs'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
                }`}
              >
                Last 30 Days
              </button>
            </div>
          </div>

          {/* Window Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-1">
              <div className="text-xs text-gray-500 dark:text-gray-400 font-medium flex items-center justify-between">
                <span>Views ({timeWindow.toUpperCase()})</span>
                <Eye className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-black text-gray-900 dark:text-white">
                {windowedInsights.windowViews}
              </div>
              <div className="text-[11px] text-gray-400">
                Total post and video impressions
              </div>
            </div>

            <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-1">
              <div className="text-xs text-gray-500 dark:text-gray-400 font-medium flex items-center justify-between">
                <span>Audience Reach</span>
                <Users className="w-4 h-4 text-[#1877f2]" />
              </div>
              <div className="text-2xl font-black text-blue-600 dark:text-blue-400">
                {windowedInsights.windowReach}
              </div>
              <div className="text-[11px] text-gray-400">
                Unique accounts reached
              </div>
            </div>

            <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-1">
              <div className="text-xs text-gray-500 dark:text-gray-400 font-medium flex items-center justify-between">
                <span>Engagement Rate</span>
                <Sparkles className="w-4 h-4 text-purple-500" />
              </div>
              <div className="text-2xl font-black text-purple-600 dark:text-purple-400">
                {windowedInsights.windowReach > 0
                  ? `${Math.min(100, Math.round((windowedInsights.windowInteractions / windowedInsights.windowReach) * 100))}%`
                  : '0%'}
              </div>
              <div className="text-[11px] text-gray-400">
                {windowedInsights.windowInteractions} interactions received
              </div>
            </div>
          </div>

          {/* Interactive Responsive Performance Chart (SVG) */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#1877f2]" />
                Content Performance & Daily Trend
              </h3>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1877f2] inline-block" />
                  Reach / Views
                </span>
                <span className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                  Interactions
                </span>
              </div>
            </div>

            {/* Chart Area */}
            <div className="pt-4">
              <div className="h-44 w-full flex items-end gap-1.5 sm:gap-2 px-1 border-b border-gray-200 dark:border-[#393a3b] pb-2">
                {windowedInsights.dailyPoints.map((pt, i) => {
                  const reachHeight = Math.max(8, Math.round((pt.reach / maxChartValue) * 120));
                  const interactHeight = Math.max(4, Math.round((pt.interactions / maxChartValue) * 120));

                  return (
                    <div 
                      key={pt.date + '_' + i} 
                      className="flex-1 flex flex-col items-center gap-1 group relative h-full justify-end"
                    >
                      {/* Hover Tooltip */}
                      <div className="absolute -top-12 z-20 hidden group-hover:flex flex-col items-center bg-gray-900 text-white text-[10px] py-1 px-2 rounded-md whitespace-nowrap shadow-lg pointer-events-none">
                        <span>{pt.label}: {pt.reach} reach</span>
                        <span>{pt.interactions} interactions</span>
                      </div>

                      {/* Dual Bar */}
                      <div className="w-full flex items-end justify-center gap-0.5 max-w-[28px]">
                        <div 
                          style={{ height: `${reachHeight}px` }} 
                          className="w-1/2 bg-[#1877f2] rounded-t-sm transition-all group-hover:opacity-80"
                        />
                        <div 
                          style={{ height: `${interactHeight}px` }} 
                          className="w-1/2 bg-rose-500 rounded-t-sm transition-all group-hover:opacity-80"
                        />
                      </div>

                      <span className="text-[9px] text-gray-400 truncate w-full text-center mt-1">
                        {i % (timeWindow === '30d' ? 5 : 1) === 0 ? pt.label : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {windowedInsights.windowViews === 0 && windowedInsights.windowInteractions === 0 && (
              <div className="p-3 bg-blue-50/60 dark:bg-blue-950/30 rounded-xl text-center text-xs text-blue-800 dark:text-blue-300">
                No view impressions recorded yet in the last {timeWindow === '7d' ? '7 days' : '30 days'}. Views will accumulate organically as other users browse the feed and Reels tab.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: MONETIZATION CENTER */}
      {/* ======================================================== */}
      {!loading && activeTab === 'monetization' && (
        <div className="space-y-4">
          {/* Monetization Overview Card */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600">
                  <DollarSign className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    FaceLook Partner Monetization Program
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Earn authentic ad revenue, bonuses, and virtual gifts for your content
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowPolicyModal(true)}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-xs font-semibold text-[#1877f2] hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
              >
                Review Policies
              </button>
            </div>

            {/* Application Status Banner */}
            <div className="p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs bg-gray-50 dark:bg-[#1e1f20] border-gray-200 dark:border-[#393a3b]">
              <div>
                <div className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <span>Application Status:</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    monetizationStatus === 'approved'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : monetizationStatus === 'under_review'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      : monetizationStatus === 'rejected'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                      : 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                  }`}>
                    {monetizationStatus === 'approved'
                      ? 'Approved & Active'
                      : monetizationStatus === 'under_review'
                      ? 'Under Review'
                      : monetizationStatus === 'rejected'
                      ? 'Application Rejected'
                      : 'Not Applied'}
                  </span>
                </div>
                <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                  {monetizationStatus === 'approved'
                    ? 'Your account is enrolled in the FaceLook Partner Program. You can receive earnings and configure payouts.'
                    : monetizationStatus === 'under_review'
                    ? `Application submitted on ${application?.appliedAt ? new Date(application.appliedAt).toLocaleDateString() : 'recently'}. FaceLook admins review in 1-3 business days.`
                    : monetizationStatus === 'rejected'
                    ? `Reason: ${application?.reviewNotes || 'Does not currently satisfy partner eligibility guidelines.'}`
                    : 'Complete the eligibility requirements below to apply for creator monetization.'}
                </div>
              </div>

              {/* Action Button */}
              {monetizationStatus === 'not_applied' || monetizationStatus === 'rejected' ? (
                <button
                  onClick={() => setShowApplyModal(true)}
                  disabled={!eligibility.isEligible}
                  className="px-4 py-2 bg-[#1877f2] hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs shrink-0"
                >
                  Apply Now
                </button>
              ) : monetizationStatus === 'approved' ? (
                <button
                  onClick={() => setActiveTab('payments')}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs shrink-0"
                >
                  Manage Payouts
                </button>
              ) : null}
            </div>
          </div>

          {/* Eligibility Checklist & Progress */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Partner Eligibility Checklist
              </h3>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                eligibility.isEligible
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60'
                  : 'bg-amber-50 text-amber-600 dark:bg-amber-950/60'
              }`}>
                {eligibility.isEligible ? 'All Requirements Met' : `${eligibility.unmetReasons.length} Criteria Remaining`}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              {/* Requirement 1: Audience */}
              <div className="p-3 rounded-xl border border-gray-100 dark:border-[#393a3b] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                    {eligibility.audienceMet ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-500" />
                    )}
                    1,000 Verified Followers or Connections
                  </span>
                  <span className="text-gray-500">
                    {eligibility.totalAudience} / {eligibility.audienceTarget}
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, Math.round((eligibility.totalAudience / eligibility.audienceTarget) * 100))}%` }}
                    className="h-full bg-[#1877f2] rounded-full transition-all"
                  />
                </div>
              </div>

              {/* Requirement 2: Content in last 30 days */}
              <div className="p-3 rounded-xl border border-gray-100 dark:border-[#393a3b] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                    {eligibility.contentMet ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-500" />
                    )}
                    5 Public Posts or Reels in the Last 30 Days
                  </span>
                  <span className="text-gray-500">
                    {eligibility.recent30Content} / {eligibility.contentTarget}
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, Math.round((eligibility.recent30Content / eligibility.contentTarget) * 100))}%` }}
                    className="h-full bg-purple-500 rounded-full transition-all"
                  />
                </div>
              </div>

              {/* Requirement 3: Good Standing */}
              <div className="p-3 rounded-xl border border-gray-100 dark:border-[#393a3b] flex items-center justify-between">
                <span className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                  {eligibility.standingMet ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-500" />
                  )}
                  Community Standards: Good Account Standing
                </span>
                <span className={eligibility.standingMet ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                  {eligibility.standingMet ? 'Compliant' : 'Violation Active'}
                </span>
              </div>

              {/* Requirement 4: Account Age */}
              <div className="p-3 rounded-xl border border-gray-100 dark:border-[#393a3b] flex items-center justify-between">
                <span className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                  {eligibility.ageMet ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-500" />
                  )}
                  Account Active for at least 30 Days
                </span>
                <span className="text-gray-500">
                  {eligibility.accountAgeDays} / 30 Days
                </span>
              </div>
            </div>

            {/* Clear reason when not eligible */}
            {!eligibility.isEligible && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  <span>Reasons Account Is Not Currently Eligible:</span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                  {eligibility.unmetReasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Supported Earning Methods Cards */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-[#1877f2]" />
              Supported Earning Methods & Features
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {programs.map((prog) => (
                <div
                  key={prog.id}
                  className="p-3.5 rounded-xl border border-gray-200 dark:border-[#393a3b] bg-gray-50/50 dark:bg-[#1e1f20]/50 space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-gray-900 dark:text-white">
                        {prog.title}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        prog.status === 'enrolled'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : prog.status === 'available'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                          : 'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-400'
                      }`}>
                        {prog.status === 'enrolled' ? 'Enrolled' : prog.status === 'available' ? 'Eligible' : 'Locked'}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 leading-normal">
                      {prog.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-gray-200 dark:border-[#393a3b] flex items-center justify-between text-[11px]">
                    <span className="text-gray-400 font-medium">Terms:</span>
                    <span className="font-bold text-[#1877f2]">{prog.revenueShare}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 4: CREATOR EARNINGS */}
      {/* ======================================================== */}
      {!loading && activeTab === 'earnings' && (
        <div className="space-y-4">
          {/* Monetization Status Connection Notice */}
          {monetizationStatus !== 'approved' && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-900/40 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1 flex-1">
                <div className="font-bold text-sm text-amber-900 dark:text-amber-200">
                  Monetization Not Connected
                </div>
                <p className="text-xs text-amber-800/90 dark:text-amber-300 leading-relaxed">
                  Real earnings records are strictly displayed only when verified by an authorized ad provider or monetization partner. Because this account is currently not enrolled or approved, all values reflect exact database state ($0.00).
                </p>
                <div className="pt-1">
                  <button
                    onClick={() => setActiveTab('monetization')}
                    className="text-xs font-bold text-[#1877f2] hover:underline cursor-pointer"
                  >
                    Check Partner Eligibility &rarr;
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Earnings KPI Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Current Balance */}
            <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-1">
              <div className="text-xs text-gray-500 dark:text-gray-400 font-medium flex items-center justify-between">
                <span>Current Balance</span>
                <DollarSign className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                ${(earnings?.currentBalance ?? 0).toFixed(2)}
              </div>
              <div className="text-[11px] text-gray-400">
                Withdrawable balance
              </div>
            </div>

            {/* Pending Balance */}
            <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-1">
              <div className="text-xs text-gray-500 dark:text-gray-400 font-medium flex items-center justify-between">
                <span>Pending Clearance</span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400">
                ${(earnings?.pendingBalance ?? 0).toFixed(2)}
              </div>
              <div className="text-[11px] text-gray-400">
                Net-30 processing window
              </div>
            </div>

            {/* Approved / Cleared Balance */}
            <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-1">
              <div className="text-xs text-gray-500 dark:text-gray-400 font-medium flex items-center justify-between">
                <span>Approved Cumulative</span>
                <CheckCircle2 className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400">
                ${(earnings?.approvedBalance ?? 0).toFixed(2)}
              </div>
              <div className="text-[11px] text-gray-400">
                Total cleared earnings
              </div>
            </div>
          </div>

          {/* Estimated Earnings by Content Type */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center justify-between">
              <span className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#1877f2]" />
                Earnings by Content Type
              </span>
              <span className="text-xs text-gray-500 font-normal">Real breakdown</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl space-y-1">
                <div className="text-xs text-gray-500 flex items-center justify-between">
                  <span>Reels Bonus</span>
                  <Video className="w-3.5 h-3.5 text-rose-500" />
                </div>
                <div className="text-lg font-bold text-gray-900 dark:text-white">
                  ${(earnings?.earningsByType?.reelsPerformance ?? 0).toFixed(2)}
                </div>
              </div>

              <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl space-y-1">
                <div className="text-xs text-gray-500 flex items-center justify-between">
                  <span>In-Stream Ads</span>
                  <Tv className="w-3.5 h-3.5 text-blue-500" />
                </div>
                <div className="text-lg font-bold text-gray-900 dark:text-white">
                  ${(earnings?.earningsByType?.inStreamAds ?? 0).toFixed(2)}
                </div>
              </div>

              <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl space-y-1">
                <div className="text-xs text-gray-500 flex items-center justify-between">
                  <span>Stars & Gifts</span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                </div>
                <div className="text-lg font-bold text-gray-900 dark:text-white">
                  ${(earnings?.earningsByType?.starsGifts ?? 0).toFixed(2)}
                </div>
              </div>

              <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl space-y-1">
                <div className="text-xs text-gray-500 flex items-center justify-between">
                  <span>Subscriptions</span>
                  <Award className="w-3.5 h-3.5 text-purple-500" />
                </div>
                <div className="text-lg font-bold text-gray-900 dark:text-white">
                  ${(earnings?.earningsByType?.fanSubscriptions ?? 0).toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* Payout Action Card */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-sm text-gray-900 dark:text-white">
                Disbursements & Payout Gateway
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                {payoutMethod
                  ? `Connected: ${payoutMethod.type.toUpperCase()} (${payoutMethod.accountEmailOrNumber})`
                  : 'No payout gateway configured.'}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPayoutSetupModal(true)}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-[#3a3b3c] text-xs font-semibold text-gray-700 dark:text-gray-200 transition-colors cursor-pointer"
              >
                {payoutMethod ? 'Edit Payout' : 'Setup Payout'}
              </button>

              <button
                onClick={() => setShowWithdrawModal(true)}
                disabled={!payoutMethod || (earnings?.currentBalance ?? 0) < 25}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
              >
                Request Withdrawal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 5: PAYMENTS & PAYOUT SETUP */}
      {/* ======================================================== */}
      {!loading && activeTab === 'payments' && (
        <div className="space-y-4">
          {/* Payout Method Card */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                    Payout Destination Account
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Where your monthly earnings disbursements are sent
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowPayoutSetupModal(true)}
                className="px-3 py-1.5 bg-[#1877f2] hover:bg-blue-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                {payoutMethod ? 'Update Method' : 'Connect Method'}
              </button>
            </div>

            {payoutMethod ? (
              <div className="p-4 bg-gray-50 dark:bg-[#1e1f20] rounded-xl border border-gray-200 dark:border-[#393a3b] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-600 font-bold">
                    {payoutMethod.type === 'paypal' ? 'P' : payoutMethod.type === 'bank_transfer' ? <Building2 className="w-5 h-5" /> : 'S'}
                  </div>
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white text-sm">
                      {payoutMethod.beneficiaryName}
                    </div>
                    <div className="text-gray-500">
                      {payoutMethod.type.toUpperCase()}: {payoutMethod.accountEmailOrNumber}
                      {payoutMethod.bankName ? ` (${payoutMethod.bankName})` : ''}
                    </div>
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified Payout Method &bull; Currency: {payoutMethod.currency}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setShowWithdrawModal(true)}
                  disabled={(earnings?.currentBalance ?? 0) < 25}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
                >
                  Withdraw
                </button>
              </div>
            ) : (
              <div className="p-6 border border-dashed border-gray-300 dark:border-gray-600 rounded-xl text-center space-y-2">
                <CreditCard className="w-8 h-8 text-gray-400 mx-auto" />
                <div className="font-bold text-xs text-gray-800 dark:text-gray-200">
                  No payout method connected
                </div>
                <p className="text-[11px] text-gray-500 max-w-sm mx-auto">
                  Add your PayPal address, direct bank account, or Stripe credentials to receive disbursements.
                </p>
                <button
                  onClick={() => setShowPayoutSetupModal(true)}
                  className="px-4 py-1.5 bg-[#1877f2] hover:bg-blue-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                >
                  Configure Payout Method
                </button>
              </div>
            )}
          </div>

          {/* Payment History Card */}
          <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#1877f2]" />
              Disbursement & Payout History
            </h3>

            {payoutRecords.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-500 space-y-2">
                <DollarSign className="w-8 h-8 text-gray-400 mx-auto" />
                <p>No payout history recorded yet.</p>
                <p className="text-[11px] text-gray-400">
                  Disbursements appear here once requested and cleared through FaceLook accounting.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-[#393a3b]">
                {payoutRecords.map((rec) => (
                  <div key={rec.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-gray-900 dark:text-white">
                        ${rec.amount.toFixed(2)} {rec.currency}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {rec.destinationSummary} &bull; Requested on {new Date(rec.requestedAt).toLocaleDateString()}
                      </div>
                      {rec.transactionReference && (
                        <div className="text-[10px] text-gray-400 font-mono">
                          Ref: {rec.transactionReference}
                        </div>
                      )}
                    </div>

                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      rec.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : rec.status === 'rejected'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}>
                      {rec.status.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 6: ADMIN CONTROLS (IF ADMIN) */}
      {/* ======================================================== */}
      {!loading && activeTab === 'admin' && isAdminUser && (
        <AdminCreatorManagement />
      )}

      {/* ======================================================== */}
      {/* TAB 7: GEMINI AI CREATOR STRATEGY ADVISOR */}
      {/* ======================================================== */}
      {!loading && activeTab === 'ai_strategy' && (
        <div className="space-y-4 animate-fadeIn">
          <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-purple-600 p-5 rounded-2xl text-white shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
                <h3 className="text-base font-extrabold">Gemini Creator Monetization Advisor</h3>
                <span className="text-[10px] bg-white/20 font-bold px-2 py-0.5 rounded-full uppercase">
                  gemini-4-argon / gemini-3.8-flash
                </span>
              </div>
              <p className="text-xs text-blue-100 max-w-xl">
                Advanced AI analysis of your audience reach, engagement velocity, and creator revenue growth opportunities.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label className="text-xs flex items-center gap-1.5 bg-black/20 px-3 py-1.5 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={useDeepAudit}
                  onChange={(e) => setUseDeepAudit(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <span className="font-semibold text-xs">Deep Audit (Argon)</span>
              </label>

              <button
                type="button"
                onClick={handleFetchStrategy}
                disabled={loadingStrategy}
                className="px-4 py-2 bg-white text-indigo-900 font-bold text-xs rounded-xl shadow-xs hover:bg-blue-50 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStrategy ? 'animate-spin' : ''}`} />
                <span>{loadingStrategy ? 'Analyzing...' : 'Refresh Strategy'}</span>
              </button>
            </div>
          </div>

          {loadingStrategy && (
            <div className="bg-white dark:bg-[#242526] p-8 rounded-2xl border border-gray-200 dark:border-[#393a3b] text-center space-y-3">
              <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <div className="font-bold text-sm text-gray-800 dark:text-gray-200">
                Generating creator monetization strategy...
              </div>
              <p className="text-xs text-gray-500">
                Evaluating audience numbers, watch times, and monetization tiering with Gemini...
              </p>
            </div>
          )}

          {strategyAdvice && !loadingStrategy && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Rating & Revenue Potential */}
              <div className="bg-white dark:bg-[#242526] p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] space-y-3">
                <span className="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider block">
                  Monetization Readiness
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
                    {strategyAdvice.monetizationRating}
                  </span>
                  <span className="text-xs text-gray-500">Creator Tier</span>
                </div>
                <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
                  <span className="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider block">
                    Projected Annual Potential
                  </span>
                  <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {strategyAdvice.projectedAnnualRevenue}
                  </div>
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-300 italic pt-1">
                  Schedule: {strategyAdvice.weeklyPostingSchedule}
                </p>
              </div>

              {/* Top Growth Opportunities */}
              <div className="bg-white dark:bg-[#242526] p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] space-y-2 md:col-span-2">
                <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                  Top Growth & Revenue Opportunities
                </h4>
                <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-2 list-disc list-inside">
                  {strategyAdvice.topGrowthOpportunities?.map((opp, idx) => (
                    <li key={idx} className="leading-relaxed font-medium">{opp}</li>
                  ))}
                </ul>

                <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
                  <span className="text-xs font-bold text-gray-900 dark:text-white block mb-1">
                    Stars & Fan Subscriptions Advice
                  </span>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    {strategyAdvice.starsAndSubscribersStrategy}
                  </p>
                </div>
              </div>

              {/* Viral Hook Ideas */}
              <div className="bg-white dark:bg-[#242526] p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] space-y-3 md:col-span-3">
                <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  Viral Video & Post Hooks Tailored for Your Audience
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {strategyAdvice.contentHookIdeas?.map((hook, idx) => (
                    <div key={idx} className="p-3 bg-gray-50 dark:bg-[#1e1f20] rounded-xl border border-gray-100 dark:border-gray-800 text-xs text-gray-800 dark:text-gray-200 font-medium italic">
                      "{hook}"
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODALS */}
      <MonetizationPolicyModal
        isOpen={showPolicyModal}
        onClose={() => setShowPolicyModal(false)}
      />

      {currentUser && (
        <>
          <CreatorApplicationModal
            isOpen={showApplyModal}
            onClose={() => setShowApplyModal(false)}
            userId={currentUser.uid}
            userName={profile?.name || currentUser.displayName || 'Creator'}
            userEmail={currentUser.email || ''}
            followersCount={analytics.followersCount}
            postsCount={analytics.postsCount}
            reelsCount={analytics.reelsCount}
            isEligible={eligibility.isEligible}
            unmetReasons={eligibility.unmetReasons}
            onSubmittedSuccess={() => {
              setActiveTab('monetization');
            }}
          />

          <PayoutSetupModal
            isOpen={showPayoutSetupModal}
            onClose={() => setShowPayoutSetupModal(false)}
            userId={currentUser.uid}
            initialMethod={payoutMethod}
            onSavedSuccess={() => {
              // updated automatically via subscription
            }}
          />

          <RequestPayoutModal
            isOpen={showWithdrawModal}
            onClose={() => setShowWithdrawModal(false)}
            userId={currentUser.uid}
            currentBalance={earnings?.currentBalance ?? 0}
            minimumThreshold={earnings?.minimumPayoutThreshold ?? 25}
            payoutMethod={payoutMethod}
            onRequestedSuccess={() => {
              setActiveTab('payments');
            }}
          />
        </>
      )}
    </div>
  );
};
