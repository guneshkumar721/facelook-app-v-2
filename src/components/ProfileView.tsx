import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  Edit3, 
  MapPin, 
  Briefcase, 
  GraduationCap, 
  Heart, 
  Globe, 
  Calendar, 
  Plus, 
  MessageCircle, 
  UserPlus, 
  UserCheck,
  UserMinus,
  Check, 
  X,
  Share2,
  Sparkles,
  Upload,
  BarChart3,
  UserX,
  Users,
  ShieldAlert,
  Flag
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserProfile, PostItem, FriendItem, BlockedUserItem } from '../types';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { subscribeFeedPosts } from '../services/postsService';
import { 
  checkFriendStatus, 
  sendFriendRequest, 
  cancelFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  removeFriend, 
  followUser, 
  unfollowUser, 
  checkFollowStatus,
  subscribeFriends,
  getMutualFriends
} from '../services/friendsService';
import { subscribeBlockedUsers, blockUser, unblockUser } from '../services/moderationService';
import { PostCard } from './PostCard';
import { ReportModal } from './ReportModal';

interface ProfileViewProps {
  userId?: string;
  onOpenCreatePost: () => void;
  onOpenCreateStory: () => void;
  onOpenChatWithUser: (user: { id: string; name: string; avatarUrl?: string }) => void;
  onOpenDashboard?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  userId,
  onOpenCreatePost,
  onOpenCreateStory,
  onOpenChatWithUser,
  onOpenDashboard
}) => {
  const { currentUser, profile, updateProfileData } = useAuth();
  const [viewedProfile, setViewedProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [activeTab, setActiveTab] = useState<'posts' | 'about' | 'friends' | 'photos'>('posts');
  const [friendsList, setFriendsList] = useState<FriendItem[]>([]);

  // Social connection states
  const [friendStatus, setFriendStatus] = useState<{ isFriend: boolean; hasSentRequest: boolean; hasReceivedRequest: boolean }>({
    isFriend: false,
    hasSentRequest: false,
    hasReceivedRequest: false
  });
  const [isFollowing, setIsFollowing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Moderation: Block & Report states
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserItem[]>([]);
  const [showReportModal, setShowReportModal] = useState(false);
  const [blockActionLoading, setBlockActionLoading] = useState(false);
  const [blockStatusMessage, setBlockStatusMessage] = useState('');

  // Edit Profile Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editWork, setEditWork] = useState('');
  const [editEducation, setEditEducation] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editRelationship, setEditRelationship] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [editCoverUrl, setEditCoverUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const isMe = !userId || userId === currentUser?.uid;
  const targetUid = isMe ? currentUser?.uid : userId;

  // Load profile data
  useEffect(() => {
    if (isMe) {
      setViewedProfile(profile);
      setLoading(false);
    } else if (userId) {
      setLoading(true);
      getDoc(doc(db, 'users', userId)).then((snap) => {
        if (snap.exists()) {
          setViewedProfile(snap.data() as UserProfile);
        }
        setLoading(false);
      }).catch(console.error);
    }
  }, [userId, isMe, profile]);

  // Load social connection status when viewing someone else
  useEffect(() => {
    if (!isMe && currentUser && userId) {
      checkFriendStatus(currentUser.uid, userId).then(setFriendStatus);
      checkFollowStatus(currentUser.uid, userId).then(setIsFollowing);
    }
  }, [isMe, currentUser, userId]);

  // Load friends list for profile
  useEffect(() => {
    if (!targetUid) return;
    const unsub = subscribeFriends(targetUid, setFriendsList);
    return () => unsub();
  }, [targetUid]);

  // Load posts for profile
  useEffect(() => {
    if (!currentUser || !targetUid) return;
    const unsub = subscribeFeedPosts((allPosts) => {
      setPosts(
        allPosts.filter((p) => {
          if (p.authorId !== targetUid) return false;
          if (isMe) return true;
          if (!p.privacy || p.privacy === 'public') return true;
          if (p.privacy === 'friends') return friendStatus.isFriend;
          if (p.privacy === 'only_me' && currentUser?.uid && p.allowedViewerIds?.includes(currentUser.uid)) return true;
          return false;
        })
      );
    }, 25, {
      viewerUid: currentUser.uid,
      authorId: targetUid,
      isFriend: isMe || friendStatus.isFriend
    });
    return () => unsub();
  }, [currentUser, targetUid, isMe, friendStatus]);

  // Load blocked users
  useEffect(() => {
    if (!currentUser) return;
    const unsub = subscribeBlockedUsers(currentUser.uid, setBlockedUsers);
    return () => unsub();
  }, [currentUser]);

  const isBlocked = Boolean(userId && blockedUsers.some(b => b.id === userId));

  const handleToggleBlock = async () => {
    if (!currentUser || !userId || !currentProf) return;
    setBlockActionLoading(true);
    setBlockStatusMessage('');
    try {
      if (isBlocked) {
        await unblockUser(currentUser.uid, userId);
        setBlockStatusMessage('User unblocked successfully.');
      } else {
        await blockUser(currentUser.uid, {
          id: userId,
          name: currentProf.name,
          avatarUrl: currentProf.avatarUrl
        });
        setBlockStatusMessage('User blocked successfully.');
      }
      setTimeout(() => setBlockStatusMessage(''), 3000);
    } catch (err: any) {
      console.error('[ProfileView] Block toggle error:', err);
    } finally {
      setBlockActionLoading(false);
    }
  };

  const openEditModal = () => {
    if (!profile) return;
    setEditName(profile.name || '');
    setEditBio(profile.bio || '');
    setEditWork(profile.work || '');
    setEditEducation(profile.education || '');
    setEditLocation(profile.location || '');
    setEditRelationship(profile.relationshipStatus || 'Single');
    setEditWebsite(profile.website || '');
    setEditAvatarUrl(profile.avatarUrl || '');
    setEditCoverUrl(profile.coverUrl || '');
    setShowEditModal(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, field: 'avatar' | 'cover') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = field === 'avatar' ? 400 : 1200;
        let w = img.width;
        let h = img.height;
        if (w > h) {
          if (w > maxDim) {
            h *= maxDim / w;
            w = maxDim;
          }
        } else {
          if (h > maxDim) {
            w *= maxDim / h;
            h = maxDim;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.8);
          if (field === 'avatar') {
            setEditAvatarUrl(compressed);
          } else {
            setEditCoverUrl(compressed);
          }
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfileData({
        name: editName.trim(),
        bio: editBio.trim(),
        work: editWork.trim(),
        education: editEducation.trim(),
        location: editLocation.trim(),
        relationshipStatus: editRelationship.trim(),
        website: editWebsite.trim(),
        avatarUrl: editAvatarUrl.trim() || undefined,
        coverUrl: editCoverUrl.trim() || undefined
      });
      setShowEditModal(false);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  // Mutual friends state
  const [mutualFriends, setMutualFriends] = useState<FriendItem[]>([]);

  // Load mutual friends
  useEffect(() => {
    if (!isMe && currentUser && userId) {
      getMutualFriends(currentUser.uid, userId).then(setMutualFriends).catch(() => {});
    } else {
      setMutualFriends([]);
    }
  }, [isMe, currentUser, userId]);

  const handleFriendAction = async () => {
    if (!currentUser || !userId || !currentProf || actionLoading) return;
    setActionLoading(true);
    try {
      if (friendStatus.isFriend) {
        if (window.confirm(`Unfriend ${currentProf.name}?`)) {
          await removeFriend(currentUser.uid, userId);
          setFriendStatus({ isFriend: false, hasSentRequest: false, hasReceivedRequest: false });
        }
      } else if (friendStatus.hasSentRequest) {
        // Cancel sent request
        await cancelFriendRequest(currentUser.uid, userId);
        setFriendStatus({ isFriend: false, hasSentRequest: false, hasReceivedRequest: false });
      } else if (friendStatus.hasReceivedRequest) {
        // Accept request
        await acceptFriendRequest({
          currentUserId: currentUser.uid,
          currentUserName: profile?.name || 'Member',
          currentUserAvatar: profile?.avatarUrl || '',
          senderId: userId,
          senderName: currentProf.name || 'Member',
          senderAvatar: currentProf.avatarUrl || ''
        });
        setFriendStatus({ isFriend: true, hasSentRequest: false, hasReceivedRequest: false });
      } else {
        await sendFriendRequest({
          currentUserId: currentUser.uid,
          currentUserName: profile?.name || 'Member',
          currentUserAvatar: profile?.avatarUrl || '',
          targetUserId: userId
        });
        setFriendStatus(prev => ({ ...prev, hasSentRequest: true }));
      }
    } catch (err) {
      console.error("Friend action error:", err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectFriendRequest = async () => {
    if (!currentUser || !userId || actionLoading) return;
    setActionLoading(true);
    try {
      await rejectFriendRequest(currentUser.uid, userId);
      setFriendStatus({ isFriend: false, hasSentRequest: false, hasReceivedRequest: false });
    } catch (err) {
      console.error("Reject friend request error:", err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!currentUser || !userId || actionLoading) return;
    setActionLoading(true);
    try {
      if (isFollowing) {
        await unfollowUser(currentUser.uid, userId);
        setIsFollowing(false);
      } else {
        await followUser(
          currentUser.uid, 
          userId, 
          profile?.name || currentUser.displayName || 'Member',
          profile?.avatarUrl || currentUser.photoURL || undefined
        );
        setIsFollowing(true);
      }
    } catch (err) {
      console.error("Follow error:", err);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16">
        <div className="w-8 h-8 border-3 border-[#1877f2] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const currentProf = isMe ? profile : viewedProfile;

  return (
    <div className="max-w-5xl mx-auto w-full pb-12">
      {/* Cover Banner & Header Card */}
      <div className="bg-white dark:bg-[#242526] shadow-xs border-b border-gray-200 dark:border-[#393a3b] rounded-b-2xl overflow-hidden">
        {/* Cover Photo */}
        <div className="relative h-48 sm:h-72 md:h-80 w-full bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800">
          {currentProf?.coverUrl && (
            <img 
              src={currentProf.coverUrl} 
              alt="Cover" 
              className="w-full h-full object-cover" 
            />
          )}
          {isMe && (
            <button
              onClick={openEditModal}
              className="absolute bottom-4 right-4 bg-white/90 dark:bg-black/70 hover:bg-white dark:hover:bg-black text-gray-800 dark:text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 backdrop-blur-xs transition-colors shadow-md cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span className="hidden sm:inline">Edit Cover Photo</span>
            </button>
          )}
        </div>

        {/* Profile Info Bar */}
        <div className="px-4 sm:px-8 pb-4">
          <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between -mt-16 sm:-mt-20 gap-4">
            {/* Avatar & Name */}
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4 text-center sm:text-left">
              <div className="relative group">
                <img 
                  src={currentProf?.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentProf?.id}`} 
                  alt={currentProf?.name} 
                  className="w-32 sm:w-40 h-32 sm:h-40 rounded-full border-4 border-white dark:border-[#242526] object-cover shadow-lg bg-white" 
                />
                {isMe && (
                  <button
                    onClick={openEditModal}
                    className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 flex items-center justify-center text-gray-700 dark:text-gray-200 shadow-md cursor-pointer"
                    title="Change Profile Photo"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="mb-2">
                <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                  {currentProf?.name || 'FACELOOK Member'}
                </h1>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-1.5 flex-wrap justify-center sm:justify-start">
                  <span>{friendsList.length || currentProf?.friendsCount || 0} friends</span>
                  <span>&bull;</span>
                  <span>{currentProf?.followersCount || 0} followers</span>
                  {!isMe && mutualFriends.length > 0 && (
                    <>
                      <span>&bull;</span>
                      <span className="text-[#1877f2] font-semibold flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {mutualFriends.length} mutual friend{mutualFriends.length > 1 ? 's' : ''}
                      </span>
                    </>
                  )}
                </p>
                {currentProf?.bio && (
                  <p className="text-xs text-gray-700 dark:text-gray-300 mt-1 max-w-md">
                    {currentProf.bio}
                  </p>
                )}
              </div>
            </div>

            {/* Profile Action Buttons */}
            <div className="flex items-center gap-2 mb-2 w-full sm:w-auto justify-center flex-wrap">
              {isMe ? (
                <>
                  <button
                    onClick={onOpenCreateStory}
                    className="bg-[#1877f2] hover:bg-[#166fe5] text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add to story</span>
                  </button>
                  <button
                    onClick={openEditModal}
                    className="bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] dark:hover:bg-[#4e4f50] text-gray-800 dark:text-gray-200 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Edit profile</span>
                  </button>

                  {onOpenDashboard && (
                    <button
                      onClick={onOpenDashboard}
                      className="bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-[#1877f2] dark:text-blue-300 border border-blue-200/60 dark:border-blue-900/60 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <BarChart3 className="w-4 h-4" />
                      <span>Professional dashboard</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      if (currentProf) {
                        onOpenChatWithUser({
                          id: currentProf.id,
                          name: currentProf.name,
                          avatarUrl: currentProf.avatarUrl
                        });
                      }
                    }}
                    className="bg-[#1877f2] hover:bg-[#166fe5] text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Message</span>
                  </button>

                  {/* Add Friend / Accept / Cancel / Unfriend Real Buttons */}
                  {friendStatus.hasReceivedRequest ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={handleFriendAction}
                        disabled={actionLoading}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-[#1877f2] hover:bg-[#166fe5] text-white transition-colors cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>Confirm Request</span>
                      </button>
                      <button
                        onClick={handleRejectFriendRequest}
                        disabled={actionLoading}
                        className="px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 transition-colors cursor-pointer"
                      >
                        <span>Delete</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleFriendAction}
                      disabled={actionLoading}
                      className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer group ${
                        friendStatus.isFriend
                          ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900'
                          : friendStatus.hasSentRequest
                          ? 'bg-amber-50 text-amber-700 hover:bg-rose-50 hover:text-rose-600 border border-amber-200 hover:border-rose-300 dark:bg-amber-950/40 dark:border-amber-900'
                          : 'bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] text-gray-800 dark:text-gray-200'
                      }`}
                    >
                      {friendStatus.isFriend ? (
                        <>
                          <UserMinus className="w-4 h-4" />
                          <span>Unfriend</span>
                        </>
                      ) : friendStatus.hasSentRequest ? (
                        <>
                          <UserCheck className="w-4 h-4 group-hover:hidden" />
                          <span className="group-hover:hidden">Request Sent</span>
                          <span className="hidden group-hover:inline">Cancel Request</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4 text-[#1877f2]" />
                          <span>Add Friend</span>
                        </>
                      )}
                    </button>
                  )}

                  {/* Follow / Unfollow Real Button */}
                  <button
                    onClick={handleFollowToggle}
                    disabled={actionLoading}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 border transition-colors cursor-pointer ${
                      isFollowing
                        ? 'bg-blue-50 text-[#1877f2] border-blue-300 dark:bg-blue-950/40 dark:border-blue-800'
                        : 'bg-white dark:bg-[#242526] text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Check className={`w-3.5 h-3.5 ${isFollowing ? 'inline' : 'hidden'}`} />
                    <span>{isFollowing ? 'Following' : 'Follow'}</span>
                  </button>

                  {/* Report Profile Button */}
                  <button
                    onClick={() => setShowReportModal(true)}
                    className="px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#242526] text-gray-700 dark:text-gray-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-300 transition-colors cursor-pointer"
                    title="Report Profile"
                  >
                    <ShieldAlert className="w-4 h-4 text-rose-500" />
                    <span>Report</span>
                  </button>

                  {/* Block / Unblock Button */}
                  <button
                    onClick={handleToggleBlock}
                    disabled={blockActionLoading}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isBlocked
                        ? 'bg-rose-100 text-rose-700 border border-rose-300 dark:bg-rose-950 dark:text-rose-300'
                        : 'border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#242526] text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]'
                    }`}
                    title={isBlocked ? 'Unblock user' : 'Block user'}
                  >
                    <UserX className={`w-4 h-4 ${isBlocked ? 'text-rose-600' : 'text-gray-500'}`} />
                    <span>{blockActionLoading ? '...' : isBlocked ? 'Unblock' : 'Block'}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Block Status Banner */}
          {isBlocked && (
            <div className="mt-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserX className="w-4 h-4 text-rose-600 shrink-0" />
                <span>You have blocked this profile. Their posts and interactions are hidden.</span>
              </div>
              <button
                onClick={handleToggleBlock}
                disabled={blockActionLoading}
                className="font-bold underline hover:no-underline ml-2 cursor-pointer shrink-0"
              >
                {blockActionLoading ? 'Unblocking...' : 'Unblock'}
              </button>
            </div>
          )}

          {blockStatusMessage && (
            <div className="mt-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
              {blockStatusMessage}
            </div>
          )}

          {/* Profile Navigation Tabs */}
          <div className="flex border-t border-gray-200 dark:border-[#393a3b] mt-4 pt-1 gap-2">
            <button
              onClick={() => setActiveTab('posts')}
              className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'posts' ? 'border-[#1877f2] text-[#1877f2]' : 'border-transparent text-gray-500'
              }`}
            >
              Posts ({posts.length})
            </button>
            <button
              onClick={() => setActiveTab('about')}
              className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'about' ? 'border-[#1877f2] text-[#1877f2]' : 'border-transparent text-gray-500'
              }`}
            >
              About
            </button>
            <button
              onClick={() => setActiveTab('friends')}
              className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'friends' ? 'border-[#1877f2] text-[#1877f2]' : 'border-transparent text-gray-500'
              }`}
            >
              Friends ({friendsList.length})
            </button>
          </div>
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Left Side Info Card */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#242526] p-4 rounded-xl shadow-xs border border-gray-200 dark:border-[#393a3b] space-y-3">
            <h3 className="font-black text-base text-gray-900 dark:text-white">Intro</h3>
            
            {currentProf?.bio && (
              <p className="text-xs text-center text-gray-700 dark:text-gray-300 py-2 border-b border-gray-100 dark:border-[#393a3b]">
                {currentProf.bio}
              </p>
            )}

            <div className="space-y-2.5 text-xs text-gray-600 dark:text-gray-300">
              {currentProf?.work && (
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>Works as <strong className="text-gray-900 dark:text-white">{currentProf.work}</strong></span>
                </div>
              )}

              {currentProf?.education && (
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>Studied at <strong className="text-gray-900 dark:text-white">{currentProf.education}</strong></span>
                </div>
              )}

              {currentProf?.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>Lives in <strong className="text-gray-900 dark:text-white">{currentProf.location}</strong></span>
                </div>
              )}

              {currentProf?.relationshipStatus && (
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{currentProf.relationshipStatus}</span>
                </div>
              )}

              {currentProf?.website && (
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-blue-500 shrink-0" />
                  <a href={currentProf.website} target="_blank" rel="noreferrer" className="text-[#1877f2] hover:underline truncate">
                    {currentProf.website}
                  </a>
                </div>
              )}

              <div className="flex items-center gap-2 text-gray-400 pt-1">
                <Calendar className="w-4 h-4 shrink-0" />
                <span>Joined FACELOOK in 2026</span>
              </div>
            </div>

            {isMe && (
              <button
                onClick={openEditModal}
                className="w-full mt-2 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] dark:hover:bg-[#4e4f50] rounded-xl text-xs font-bold text-gray-800 dark:text-gray-200 transition-colors cursor-pointer"
              >
                Edit Bio & Details
              </button>
            )}
          </div>

          {/* Friends Preview Box */}
          <div className="bg-white dark:bg-[#242526] p-4 rounded-xl shadow-xs border border-gray-200 dark:border-[#393a3b] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-base text-gray-900 dark:text-white">Friends</h3>
                <span className="text-xs text-gray-500">{friendsList.length} mutual and connected</span>
              </div>
              <button 
                onClick={() => setActiveTab('friends')} 
                className="text-xs text-[#1877f2] font-semibold hover:underline"
              >
                See all
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {friendsList.length === 0 ? (
                <div className="col-span-3 text-center py-4 text-xs text-gray-400">
                  No friends added yet.
                </div>
              ) : (
                friendsList.slice(0, 6).map((f) => (
                  <div key={f.id} className="text-center group cursor-pointer">
                    <img
                      src={f.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${f.id}`}
                      alt={f.name}
                      className="w-full aspect-square rounded-xl object-cover mb-1 group-hover:opacity-90 border border-gray-200 dark:border-gray-700"
                    />
                    <div className="text-[10px] font-semibold text-gray-800 dark:text-gray-200 truncate">
                      {f.name}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right 2 Columns: Feed / Tab Content */}
        <div className="md:col-span-2 space-y-4">
          {activeTab === 'posts' && (
            <>
              {isMe && (
                <div className="bg-white dark:bg-[#242526] rounded-xl p-3 sm:p-4 shadow-xs border border-gray-200 dark:border-[#393a3b] flex items-center gap-3">
                  <img
                    src={profile?.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`}
                    alt="You"
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <button
                    onClick={onOpenCreatePost}
                    className="flex-1 bg-[#f0f2f5] dark:bg-[#3a3b3c] hover:bg-gray-200 dark:hover:bg-[#4e4f50] rounded-full py-2.5 px-4 text-xs sm:text-sm text-gray-500 dark:text-gray-300 text-left transition-colors cursor-pointer"
                  >
                    What's on your mind?
                  </button>
                </div>
              )}

              {posts.length === 0 ? (
                <div className="bg-white dark:bg-[#242526] rounded-xl p-8 text-center text-gray-500 border border-gray-200 dark:border-[#393a3b] space-y-2">
                  <Sparkles className="w-8 h-8 text-[#1877f2] mx-auto animate-pulse" />
                  <div className="font-bold text-base text-gray-800 dark:text-gray-200">No posts shared yet</div>
                  <p className="text-xs">Posts published by {currentProf?.name} will appear here.</p>
                </div>
              ) : (
                posts.map(post => (
                  <PostCard 
                    key={post.id} 
                    post={post} 
                    onOpenProfile={() => {}} 
                  />
                ))
              )}
            </>
          )}

          {activeTab === 'about' && (
            <div className="bg-white dark:bg-[#242526] rounded-xl p-6 shadow-xs border border-gray-200 dark:border-[#393a3b] space-y-4 text-sm">
              <h3 className="font-black text-lg text-gray-900 dark:text-white border-b pb-2 border-gray-100 dark:border-[#393a3b]">
                About {currentProf?.name}
              </h3>
              <div className="space-y-3 text-xs sm:text-sm">
                <div>
                  <span className="font-bold text-gray-500 block mb-0.5">Bio</span>
                  <p className="text-gray-800 dark:text-gray-200">{currentProf?.bio || 'No bio provided'}</p>
                </div>
                <div>
                  <span className="font-bold text-gray-500 block mb-0.5">Workplace</span>
                  <p className="text-gray-800 dark:text-gray-200">{currentProf?.work || 'Not specified'}</p>
                </div>
                <div>
                  <span className="font-bold text-gray-500 block mb-0.5">Education</span>
                  <p className="text-gray-800 dark:text-gray-200">{currentProf?.education || 'Not specified'}</p>
                </div>
                <div>
                  <span className="font-bold text-gray-500 block mb-0.5">Location</span>
                  <p className="text-gray-800 dark:text-gray-200">{currentProf?.location || 'Not specified'}</p>
                </div>
                <div>
                  <span className="font-bold text-gray-500 block mb-0.5">Relationship</span>
                  <p className="text-gray-800 dark:text-gray-200">{currentProf?.relationshipStatus || 'Single'}</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'friends' && (
            <div className="bg-white dark:bg-[#242526] rounded-xl p-4 sm:p-6 shadow-xs border border-gray-200 dark:border-[#393a3b] space-y-4">
              <h3 className="font-black text-lg text-gray-900 dark:text-white border-b pb-2 border-gray-100 dark:border-[#393a3b]">
                All Friends ({friendsList.length})
              </h3>
              {friendsList.length === 0 ? (
                <div className="text-center py-8 text-xs text-gray-400">
                  No friends added yet. Connect with members across FACELOOK!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {friendsList.map(f => (
                    <div key={f.id} className="p-2 border border-gray-100 dark:border-gray-700 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <img 
                          src={f.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${f.id}`} 
                          alt={f.name}
                          className="w-12 h-12 rounded-xl object-cover" 
                        />
                        <div>
                          <div className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white">{f.name}</div>
                          <div className="text-[11px] text-gray-500">Connected Friend</div>
                        </div>
                      </div>
                      <button
                        onClick={() => onOpenChatWithUser({ id: f.id, name: f.name, avatarUrl: f.avatarUrl })}
                        className="p-2 bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] rounded-lg hover:bg-blue-100"
                        title="Chat"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Edit Profile Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl p-6 border border-gray-200 dark:border-[#393a3b] space-y-4 my-8">
            <div className="flex items-center justify-between border-b pb-3 border-gray-200 dark:border-[#393a3b]">
              <h3 className="font-bold text-base text-gray-900 dark:text-white">Edit Profile Details</h3>
              <button onClick={() => setShowEditModal(false)} className="text-gray-500 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              {/* Photo Upload Section */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl border border-gray-200 dark:border-[#393a3b]">
                <div>
                  <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">Avatar Image</label>
                  <input
                    type="file"
                    ref={avatarInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'avatar')}
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="w-full py-2 px-2 bg-white dark:bg-[#242526] border border-gray-300 dark:border-gray-600 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-gray-100"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#1877f2]" />
                    <span>Upload Avatar</span>
                  </button>
                </div>

                <div>
                  <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">Cover Image</label>
                  <input
                    type="file"
                    ref={coverInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'cover')}
                  />
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="w-full py-2 px-2 bg-white dark:bg-[#242526] border border-gray-300 dark:border-gray-600 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-gray-100"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#1877f2]" />
                    <span>Upload Cover</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-[#3a3b3c] border border-gray-300 dark:border-gray-600 rounded-xl p-2.5 text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">Bio</label>
                <textarea
                  rows={2}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  placeholder="Describe yourself to friends..."
                  className="w-full bg-gray-50 dark:bg-[#3a3b3c] border border-gray-300 dark:border-gray-600 rounded-xl p-2.5 text-gray-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">Workplace / Job</label>
                  <input
                    type="text"
                    value={editWork}
                    onChange={(e) => setEditWork(e.target.value)}
                    placeholder="e.g. Lead Engineer"
                    className="w-full bg-gray-50 dark:bg-[#3a3b3c] border border-gray-300 dark:border-gray-600 rounded-xl p-2 text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">Education</label>
                  <input
                    type="text"
                    value={editEducation}
                    onChange={(e) => setEditEducation(e.target.value)}
                    placeholder="e.g. Stanford University"
                    className="w-full bg-gray-50 dark:bg-[#3a3b3c] border border-gray-300 dark:border-gray-600 rounded-xl p-2 text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">City / Location</label>
                  <input
                    type="text"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    placeholder="e.g. San Francisco, CA"
                    className="w-full bg-gray-50 dark:bg-[#3a3b3c] border border-gray-300 dark:border-gray-600 rounded-xl p-2 text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">Relationship</label>
                  <select
                    value={editRelationship}
                    onChange={(e) => setEditRelationship(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-[#3a3b3c] border border-gray-300 dark:border-gray-600 rounded-xl p-2 text-gray-900 dark:text-white"
                  >
                    <option value="Single">Single</option>
                    <option value="In a relationship">In a relationship</option>
                    <option value="Engaged">Engaged</option>
                    <option value="Married">Married</option>
                    <option value="It's complicated">It's complicated</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">Website URL</label>
                <input
                  type="url"
                  value={editWebsite}
                  onChange={(e) => setEditWebsite(e.target.value)}
                  placeholder="https://yourwebsite.com"
                  className="w-full bg-gray-50 dark:bg-[#3a3b3c] border border-gray-300 dark:border-gray-600 rounded-xl p-2.5 text-gray-900 dark:text-white"
                />
              </div>

              <div className="pt-3 border-t border-gray-200 dark:border-[#393a3b] flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 py-2 rounded-xl border border-gray-300 dark:border-gray-600 font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2 rounded-xl bg-[#1877f2] text-white font-bold hover:bg-[#166fe5] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report User Modal */}
      {currentProf && !isMe && (
        <ReportModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          targetType="user"
          targetId={currentProf.id}
          targetAuthorId={currentProf.id}
          targetAuthorName={currentProf.name}
          onBlockedSuccess={() => setBlockStatusMessage('User has been blocked.')}
        />
      )}
    </div>
  );
};
