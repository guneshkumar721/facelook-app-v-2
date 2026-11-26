export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  coverUrl?: string;
  bio?: string;
  work?: string;
  education?: string;
  location?: string;
  relationshipStatus?: string;
  website?: string;
  friendsCount?: number;
  followersCount?: number;
  followingCount?: number;
  savedPostIds?: string[];
  hiddenPostIds?: string[];
  preferredTopics?: string[];
  mutedTopics?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export type PostReactionType = 'like' | 'love' | 'haha' | 'wow';
export type ReactionType = 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad' | 'angry';

export interface ReactionCounts {
  like: number;
  love: number;
  haha: number;
  wow: number;
}

export interface ReactionItem {
  userId: string;
  userName: string;
  userAvatar?: string;
  reactionType: ReactionType;
  createdAt: string;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  content: string;
  mediaType: 'none' | 'image' | 'video';
  mediaUrl?: string;
  videoUrl?: string;
  feeling?: string;
  privacy: 'public' | 'friends' | 'only_me';
  allowedViewerIds?: string[];
  topic?: string;
  likesCount: number;
  likeCount?: number;
  loveCount?: number;
  hahaCount?: number;
  wowCount?: number;
  reactionCounts?: ReactionCounts;
  commentsCount: number;
  sharesCount: number;
  viewsCount?: number;
  createdAt: string;
  updatedAt?: string;
  userReaction?: ReactionType | null;
}

export interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  createdAt: string;
}

export interface ReelItem {
  id: string;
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
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  viewsCount?: number;
  createdAt: string;
  userLiked?: boolean;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  mediaUrl?: string;
  text?: string;
  backgroundGradient?: string;
  privacy?: 'public' | 'friends' | 'only_me';
  allowedViewerIds?: string[];
  createdAt: string;
}

export interface MessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  mediaUrl?: string;
  createdAt: string;
}

export interface ConversationItem {
  id: string;
  participantIds: string[];
  participantDetails?: Record<string, { name: string; avatarUrl?: string }>;
  lastMessage?: string;
  lastSenderId?: string;
  updatedAt: string;
}

export interface FriendItem {
  id: string;
  name: string;
  avatarUrl?: string;
  bio?: string;
  location?: string;
  isFriend?: boolean;
  isCloseFriend?: boolean;
  hasPendingRequest?: boolean;
  isFollowing?: boolean;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  type: 'like' | 'comment' | 'friend_request' | 'friend_accept' | 'share' | 'follow' | 'reply';
  title: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export type AccountStanding = 'good' | 'under_review' | 'restricted';

export interface ModerationRecord {
  id: string;
  userId: string;
  standing: AccountStanding;
  violationReason?: string;
  policyCategory?: 'spam' | 'scams' | 'harassment' | 'impersonation' | 'copyright' | 'harmful_content' | 'other';
  affectedContentType?: 'post' | 'reel' | 'profile' | 'comment' | 'message';
  affectedContentId?: string;
  affectedContentSnippet?: string;
  actionTaken?: string;
  appealable: boolean;
  appealStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt?: string;
}

export type ReportCategory = 
  | 'spam'
  | 'scam_fraud'
  | 'harassment_hate'
  | 'impersonation'
  | 'copyright'
  | 'harmful_violence'
  | 'misinformation'
  | 'other';

export interface ReportItem {
  id: string;
  reporterId: string;
  reporterName?: string;
  targetType: 'user' | 'post' | 'reel';
  targetId: string;
  targetAuthorId?: string;
  targetAuthorName?: string;
  targetContentPreview?: string;
  category: ReportCategory;
  details?: string;
  status: 'submitted' | 'under_review' | 'resolved' | 'action_taken' | 'dismissed';
  resolutionNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface BlockedUserItem {
  id: string;
  name: string;
  avatarUrl?: string;
  blockedAt: string;
}

export interface AppealItem {
  id: string;
  userId: string;
  recordId: string;
  reason: string;
  explanation: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedAt?: string;
  reviewNotes?: string;
  createdAt: string;
}

// ==========================================
// Creator Dashboard & Monetization Center Types
// ==========================================

export type MonetizationStatus = 'not_applied' | 'under_review' | 'approved' | 'rejected';

export type MonetizationProgramId = 
  | 'in_stream_ads'
  | 'reels_performance'
  | 'stars_gifts'
  | 'fan_subscriptions'
  | 'brand_partnerships';

export interface MonetizationProgram {
  id: MonetizationProgramId;
  title: string;
  description: string;
  icon: string;
  minFollowers: number;
  minContentCount: number;
  goodStandingRequired: boolean;
  status: 'available' | 'locked' | 'enrolled';
  revenueShare: string;
}

export interface CreatorApplication {
  id: string; // Document ID (typically userId or generated)
  userId: string;
  userName: string;
  userEmail: string;
  creatorAvatar?: string;
  legalName: string;
  category: string;
  country: string;
  status: 'under_review' | 'approved' | 'rejected';
  programsRequested: MonetizationProgramId[];
  appliedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNotes?: string;
  followersCount: number;
  postsCount: number;
  reelsCount: number;
}

export type PayoutMethodType = 
  | 'bank_transfer' 
  | 'jazzcash' 
  | 'payoneer' 
  | 'easypaisa' 
  | 'paypal' 
  | 'stripe';

export interface PayoutMethod {
  id: string; // userId
  userId: string;
  type: PayoutMethodType;
  beneficiaryName: string;
  accountEmailOrNumber: string; // Stored masked or sanitized
  bankName?: string;
  iban?: string; // 24-character Pakistani IBAN or international IBAN
  routingNumber?: string; // Stored masked
  mobileWalletNumber?: string; // E.g. JazzCash / Easypaisa 03xx-xxxxxxx
  currency: string;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatorEarnings {
  id: string; // userId
  userId: string;
  isConnected: boolean;
  currency: 'USD' | 'PKR';
  currentBalance: number; // Verified withdrawable balance
  pendingBalance: number; // Verified pending clearance (holding window)
  approvedBalance: number; // Cumulative cleared earnings
  paidEarnings: number; // Cumulative total paid out
  totalPaidOut?: number; // Backward compatibility alias
  estimatedEarnings: number; // Projected ad earnings based on real views (strictly marked non-withdrawable)
  minimumPayoutThreshold: number; // e.g. 25 USD or 7000 PKR
  earningsByType: {
    reelsPerformance: number;
    inStreamAds: number;
    starsGifts: number;
    fanSubscriptions: number;
    brandPartnerships: number;
  };
  lastPayoutDate?: string;
  updatedAt: string;
}

export type PayoutRecordStatus = 'pending' | 'processing' | 'completed' | 'rejected';

export interface PayoutRecord {
  id: string;
  userId: string;
  amount: number;
  currency: 'USD' | 'PKR' | string;
  status: PayoutRecordStatus;
  payoutMethodType: PayoutMethodType;
  destinationSummary: string; // e.g. "Meezan Bank (PK•• •••• 4821)" or "JazzCash (0300•••4321)"
  requestedAt: string;
  processedAt?: string;
  transactionReference?: string;
  notes?: string;
  rejectionReason?: string;
}

export interface DailyInsightPoint {
  date: string;
  label: string;
  views: number;
  reach: number;
  interactions: number;
  postsCount: number;
  reelsCount: number;
}

export interface EligibilityConfig {
  minFollowers: number;
  minContentCount: number;
  minAccountAgeDays: number;
  requireCleanStanding: boolean;
  defaultRevenueShare: string;
  starsRevenueShare: string;
  subscriptionRevenueShare: string;
  platformFeePercent: number;
  minimumPayoutThresholdUSD: number;
  minimumPayoutThresholdPKR: number;
  allowedCountries: string[];
  updatedAt?: string;
  updatedBy?: string;
}

export type TransactionType = 
  | 'stars_gift' 
  | 'subscription' 
  | 'brand_deal' 
  | 'ad_revenue' 
  | 'payout_withdrawal' 
  | 'platform_adjustment';

export type TransactionStatus = 'verified' | 'pending' | 'completed' | 'failed' | 'reversed' | 'sandbox_test';

export interface TransactionRecord {
  id: string;
  creatorId: string;
  creatorName?: string;
  senderId?: string;
  senderName?: string;
  type: TransactionType;
  grossAmount: number;
  platformFee: number;
  paymentFee: number;
  netAmount: number;
  currency: 'USD' | 'PKR';
  status: TransactionStatus;
  source: 'stars' | 'subscription' | 'brand_deal' | 'ad_network' | 'payout';
  description: string;
  targetContentId?: string; // postId or reelId if stars gift
  targetContentType?: 'post' | 'reel';
  referenceId: string;
  gatewayTransactionId?: string;
  isSandbox?: boolean;
  createdAt: string;
}

export interface BrandPartnership {
  id: string;
  brandId: string;
  brandName: string;
  brandEmail?: string;
  creatorId: string;
  creatorName: string;
  campaignTitle: string;
  deliverables: string; // e.g. "1 Reel + 1 Feed Post promoting new app release"
  budgetAmount: number;
  currency: 'USD' | 'PKR';
  deadline: string;
  status: 'inquiry' | 'funded_escrow' | 'accepted' | 'completed' | 'declined';
  escrowStatus: 'unfunded' | 'funded' | 'released_to_creator' | 'refunded';
  escrowReference?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GatewayConfigStatus {
  jazzcash: {
    configured: boolean;
    mode: 'sandbox' | 'production' | 'unconfigured';
    supportedMethods: string[];
  };
  stripe: {
    configured: boolean;
    mode: 'test' | 'live' | 'unconfigured';
  };
  sandboxModeEnabled: boolean;
  platformFeePercent: number;
  supportedCurrencies: string[];
}

export interface TrendingTopicItem {
  id: string;
  topic: string;
  category: string;
  postCount: string;
  summary: string;
  isHot?: boolean;
}

export interface MarketplaceProduct {
  id: string;
  title: string;
  description?: string;
  price: number;
  currency?: 'USD' | 'PKR';
  category: string;
  condition?: 'New' | 'Used - Like New' | 'Used - Good' | 'Used - Fair';
  location: string;
  imageUrl: string;
  sellerId: string;
  sellerName: string;
  sellerAvatar?: string;
  status: 'available' | 'pending' | 'sold';
  createdAt: string;
  updatedAt?: string;
}

export interface GroupCommunity {
  id: string;
  name: string;
  description: string;
  category: string;
  privacy: 'Public' | 'Private';
  coverUrl: string;
  creatorId: string;
  creatorName: string;
  membersCount: number;
  memberIds?: string[];
  createdAt: string;
}

export interface MarketplaceInquiry {
  id: string;
  itemId: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  message: string;
  offerPrice?: number;
  status: 'open' | 'accepted' | 'declined';
  createdAt: string;
}

export interface GroupJoinRequest {
  id: string;
  groupId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface GroupPostItem {
  id: string;
  groupId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  content: string;
  mediaUrl?: string;
  likesCount: number;
  commentsCount: number;
  createdAt: string;
}

export interface BusinessPage {
  id: string;
  name: string;
  category: string;
  bio: string;
  avatarUrl?: string;
  coverUrl?: string;
  website?: string;
  contactEmail?: string;
  contactPhone?: string;
  location?: string;
  ownerId: string;
  ownerName: string;
  followersCount: number;
  followerIds?: string[];
  verifiedBadge?: boolean;
  createdAt: string;
}

export interface AdCampaign {
  id: string;
  advertiserId: string;
  advertiserName: string;
  pageId?: string;
  pageName?: string;
  pageAvatar?: string;
  headline: string;
  primaryText: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  destinationUrl: string;
  ctaButton: 'Learn More' | 'Shop Now' | 'Sign Up' | 'Contact Us' | 'Install App';
  targetAudience: string;
  budget: number;
  spent: number;
  impressions: number;
  clicks: number;
  status: 'active' | 'paused' | 'completed';
  createdAt: string;
}

export interface CallSession {
  id: string;
  callerId: string;
  callerName: string;
  callerAvatar?: string;
  receiverId: string;
  receiverName: string;
  receiverAvatar?: string;
  callType: 'audio' | 'video';
  status: 'ringing' | 'connected' | 'ended' | 'declined';
  startedAt: string;
  endedAt?: string;
  durationSeconds?: number;
  offer?: {
    type: 'offer';
    sdp: string;
  };
  answer?: {
    type: 'answer';
    sdp: string;
  };
}

export interface IceCandidateItem {
  id?: string;
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
  usernameFragment?: string | null;
  createdAt: string;
}


