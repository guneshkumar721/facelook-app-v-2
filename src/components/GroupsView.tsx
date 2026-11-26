import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Plus, 
  ShieldCheck, 
  Lock, 
  Globe, 
  MessageSquare, 
  Check, 
  X, 
  Image as ImageIcon,
  Send,
  Loader2,
  Heart,
  ArrowLeft
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GroupCommunity, GroupPostItem, GroupJoinRequest } from '../types';
import { 
  subscribeGroups, 
  createGroup, 
  toggleGroupMembership, 
  subscribeGroupPosts, 
  createGroupPost, 
  seedInitialGroupsIfEmpty,
  requestGroupJoin,
  subscribeGroupJoinRequests,
  reviewGroupJoinRequest
} from '../services/groupsService';

export const GroupsView: React.FC<{ onOpenCreatePost?: () => void }> = () => {
  const { currentUser, profile } = useAuth();
  const [groups, setGroups] = useState<GroupCommunity[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<GroupCommunity | null>(null);
  const [groupPosts, setGroupPosts] = useState<GroupPostItem[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Group creation form
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState('Technology & Code');
  const [newPrivacy, setNewPrivacy] = useState<'Public' | 'Private'>('Public');
  const [newCover, setNewCover] = useState('https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800');
  const [creating, setCreating] = useState(false);

  // Post creation in group & private join request workflow
  const [newPostContent, setNewPostContent] = useState('');
  const [posting, setPosting] = useState(false);
  const [joinRequests, setJoinRequests] = useState<GroupJoinRequest[]>([]);
  const [requestSentIds, setRequestSentIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!currentUser) {
      setGroups([]);
      return;
    }
    seedInitialGroupsIfEmpty();
    const unsub = subscribeGroups(setGroups, currentUser.uid);
    return () => unsub();
  }, [currentUser]);

  // Subscribe to posts ONLY if group is Public OR current user is an active member
  useEffect(() => {
    if (!selectedGroup) {
      setGroupPosts([]);
      return;
    }
    const isMember = Boolean(currentUser && selectedGroup.memberIds?.includes(currentUser.uid));
    if (selectedGroup.privacy === 'Private' && !isMember) {
      setGroupPosts([]);
      return;
    }
    const unsub = subscribeGroupPosts(selectedGroup.id, setGroupPosts);
    return () => unsub();
  }, [selectedGroup, currentUser]);

  // Subscribe to pending join requests for group creators
  useEffect(() => {
    if (!selectedGroup || !currentUser || selectedGroup.creatorId !== currentUser.uid) {
      setJoinRequests([]);
      return;
    }
    const unsub = subscribeGroupJoinRequests(selectedGroup.id, setJoinRequests);
    return () => unsub();
  }, [selectedGroup, currentUser]);

  const handleToggleJoin = async (group: GroupCommunity) => {
    if (!currentUser) return;
    const isMember = Boolean(group.memberIds?.includes(currentUser.uid));
    try {
      if (group.privacy === 'Private' && !isMember) {
        await requestGroupJoin(group.id, {
          uid: currentUser.uid,
          name: profile?.name || currentUser.displayName || 'FaceLook Member',
          avatarUrl: profile?.avatarUrl || currentUser.photoURL || undefined
        });
        setRequestSentIds((prev) => ({ ...prev, [group.id]: true }));
        return;
      }

      await toggleGroupMembership(group.id, currentUser.uid, !isMember);
      if (selectedGroup?.id === group.id) {
        setSelectedGroup({
          ...selectedGroup,
          membersCount: isMember ? selectedGroup.membersCount - 1 : selectedGroup.membersCount + 1,
          memberIds: isMember 
            ? selectedGroup.memberIds?.filter(id => id !== currentUser.uid)
            : [...(selectedGroup.memberIds || []), currentUser.uid]
        });
      }
    } catch (err) {
      console.error('Group membership error:', err);
    }
  };

  const handleReviewJoinRequest = async (req: GroupJoinRequest, approve: boolean) => {
    if (!selectedGroup) return;
    try {
      await reviewGroupJoinRequest(selectedGroup.id, req.userId, approve);
      if (approve) {
        setSelectedGroup({
          ...selectedGroup,
          membersCount: selectedGroup.membersCount + 1,
          memberIds: [...(selectedGroup.memberIds || []), req.userId]
        });
      }
    } catch (err) {
      console.error('Review join request error:', err);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !newName.trim()) return;

    setCreating(true);
    try {
      await createGroup({
        name: newName.trim(),
        description: newDesc.trim() || 'A community for FaceLook members.',
        category: newCategory,
        privacy: newPrivacy,
        coverUrl: newCover,
        creatorId: currentUser.uid,
        creatorName: profile?.name || currentUser.displayName || 'Community Host'
      });
      setShowCreateModal(false);
      setNewName('');
      setNewDesc('');
    } catch (err) {
      console.error('Create group error:', err);
    } finally {
      setCreating(false);
    }
  };

  const handlePostInGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedGroup || !newPostContent.trim()) return;

    setPosting(true);
    try {
      await createGroupPost(selectedGroup.id, {
        groupId: selectedGroup.id,
        authorId: currentUser.uid,
        authorName: profile?.name || currentUser.displayName || 'Member',
        authorAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
        content: newPostContent.trim()
      });
      setNewPostContent('');
    } catch (err) {
      console.error('Post in group error:', err);
    } finally {
      setPosting(false);
    }
  };

  // Group Detail View
  if (selectedGroup) {
    const isMember = Boolean(currentUser && selectedGroup.memberIds?.includes(currentUser.uid));
    return (
      <div className="max-w-4xl mx-auto w-full p-3 sm:p-6 space-y-6">
        {/* Back navigation */}
        <button
          onClick={() => setSelectedGroup(null)}
          className="flex items-center gap-2 text-xs font-bold text-gray-600 dark:text-gray-300 hover:text-[#1877f2] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Groups</span>
        </button>

        {/* Group Header Card */}
        <div className="bg-white dark:bg-[#242526] rounded-2xl shadow-xs border border-gray-200 dark:border-[#393a3b] overflow-hidden">
          <div className="h-48 sm:h-64 w-full relative">
            <img src={selectedGroup.coverUrl} alt={selectedGroup.name} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            
            <div className="absolute bottom-4 left-4 right-4 text-white">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300">
                {selectedGroup.privacy === 'Public' ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{selectedGroup.privacy} Group &bull; {selectedGroup.category}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black mt-1">{selectedGroup.name}</h1>
              <p className="text-xs text-gray-200 mt-1 max-w-2xl">{selectedGroup.description}</p>
            </div>
          </div>

          <div className="p-4 flex items-center justify-between border-t border-gray-200 dark:border-[#393a3b]">
            <div className="text-xs text-gray-600 dark:text-gray-300 font-semibold">
              <span className="font-bold text-gray-900 dark:text-white text-sm">{selectedGroup.membersCount.toLocaleString()}</span> members
            </div>

            <button
              onClick={() => handleToggleJoin(selectedGroup)}
              disabled={selectedGroup.privacy === 'Private' && !isMember && Boolean(requestSentIds[selectedGroup.id])}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                isMember 
                  ? 'bg-gray-100 dark:bg-[#3a3b3c] text-gray-700 dark:text-gray-200 hover:bg-gray-200' 
                  : 'bg-[#1877f2] hover:bg-[#166fe5] text-white shadow-sm'
              }`}
            >
              {isMember
                ? 'Joined Community'
                : selectedGroup.privacy === 'Private'
                  ? requestSentIds[selectedGroup.id]
                    ? 'Join Request Pending'
                    : 'Request to Join Private Group'
                  : 'Join Group'}
            </button>
          </div>
        </div>

        {/* Pending Join Requests (Creator Only) */}
        {currentUser && selectedGroup.creatorId === currentUser.uid && joinRequests.length > 0 && (
          <div className="bg-white dark:bg-[#242526] p-4 rounded-2xl shadow-xs border border-blue-200 dark:border-blue-900 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#1877f2]" />
                <span>Pending Join Requests ({joinRequests.length})</span>
              </h3>
            </div>
            <div className="space-y-2">
              {joinRequests.map((req) => (
                <div key={req.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50 dark:bg-[#18191a]">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={req.userAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${req.userId}`}
                      alt={req.userName}
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                    <span className="text-xs font-bold text-gray-900 dark:text-white truncate">{req.userName}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleReviewJoinRequest(req, true)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Approve</span>
                    </button>
                    <button
                      onClick={() => handleReviewJoinRequest(req, false)}
                      className="px-2.5 py-1 rounded-lg bg-gray-200 dark:bg-[#3a3b3c] hover:bg-gray-300 text-gray-800 dark:text-gray-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Post Creator Inside Group */}
        {isMember ? (
          <div className="bg-white dark:bg-[#242526] p-4 rounded-2xl shadow-xs border border-gray-200 dark:border-[#393a3b]">
            <form onSubmit={handlePostInGroup} className="space-y-3">
              <div className="flex items-center gap-2.5">
                <img
                  src={profile?.avatarUrl || currentUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`}
                  alt="Profile"
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
                <input
                  type="text"
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  placeholder={`Write something to ${selectedGroup.name}...`}
                  className="flex-1 bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-[#393a3b] rounded-full px-4 py-2 text-xs focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
                />
                <button
                  type="submit"
                  disabled={posting || !newPostContent.trim()}
                  className="bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold p-2 rounded-full cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="bg-blue-50 dark:bg-blue-950/30 p-4 rounded-2xl border border-blue-200 dark:border-blue-900 text-center text-xs text-blue-900 dark:text-blue-300">
            Join this group to participate in discussions and post updates.
          </div>
        )}

        {/* Group Discussions Feed */}
        <div className="space-y-4">
          <h3 className="font-bold text-sm text-gray-900 dark:text-white">Community Discussions</h3>
          {groupPosts.length === 0 ? (
            <div className="bg-white dark:bg-[#242526] p-8 rounded-2xl border border-gray-200 dark:border-[#393a3b] text-center text-xs text-gray-500">
              No discussions in this group yet. Start the conversation!
            </div>
          ) : (
            groupPosts.map((post) => (
              <div
                key={post.id}
                className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-3"
              >
                <div className="flex items-center gap-2.5">
                  <img
                    src={post.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.authorId}`}
                    alt={post.authorName}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div>
                    <h4 className="font-bold text-xs text-gray-900 dark:text-white">{post.authorName}</h4>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400">
                      {new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-gray-800 dark:text-gray-200 leading-relaxed">
                  {post.content}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // Groups Catalog View
  return (
    <div className="max-w-5xl mx-auto w-full p-3 sm:p-6 space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-[#242526] p-4 sm:p-6 rounded-2xl shadow-xs border border-gray-200 dark:border-[#393a3b] flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-gray-900 dark:text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-[#1877f2]" />
            FACELOOK Groups & Communities
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Connect with people who share your passions, professions, hobbies, and interests.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-sm transition-transform active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Create New Group</span>
        </button>
      </div>

      {/* Grid of Groups */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {groups.map((group) => {
          const isMember = Boolean(currentUser && group.memberIds?.includes(currentUser.uid));
          return (
            <div
              key={group.id}
              className="bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow"
            >
              <div>
                <div className="h-36 w-full relative overflow-hidden bg-gray-100 dark:bg-gray-800">
                  <img src={group.coverUrl} alt={group.name} className="w-full h-full object-cover" />
                  <span className="absolute top-2.5 right-2.5 bg-black/70 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1">
                    {group.privacy === 'Public' ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    <span>{group.privacy}</span>
                  </span>
                </div>

                <div className="p-4 space-y-2">
                  <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                    {group.category}
                  </span>
                  <h3 
                    onClick={() => setSelectedGroup(group)}
                    className="font-black text-base text-gray-900 dark:text-white hover:text-[#1877f2] cursor-pointer transition-colors"
                  >
                    {group.name}
                  </h3>
                  <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-2">
                    {group.description}
                  </p>
                  <div className="text-[11px] text-gray-500 font-medium">
                    {group.membersCount.toLocaleString()} members
                  </div>
                </div>
              </div>

              <div className="p-4 pt-0 flex items-center gap-2">
                <button
                  onClick={() => setSelectedGroup(group)}
                  className="flex-1 py-2 bg-gray-100 dark:bg-[#3a3b3c] hover:bg-gray-200 dark:hover:bg-[#4e4f50] text-gray-800 dark:text-gray-200 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>View Group Feed</span>
                </button>

                <button
                  onClick={() => handleToggleJoin(group)}
                  disabled={group.privacy === 'Private' && !isMember && Boolean(requestSentIds[group.id])}
                  className={`py-2 px-4 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                    isMember 
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800' 
                      : 'bg-[#1877f2] hover:bg-[#166fe5] text-white'
                  }`}
                >
                  {isMember
                    ? 'Joined'
                    : group.privacy === 'Private'
                      ? requestSentIds[group.id]
                        ? 'Requested'
                        : 'Request'
                      : 'Join'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Group Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-4 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between">
              <h3 className="font-bold text-gray-900 dark:text-white text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-[#1877f2]" />
                Create New Community Group
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateGroup} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Karachi Tech Enthusiasts & Builders"
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                  >
                    <option value="Technology & Code">Technology & Code</option>
                    <option value="Creativity & Media">Creativity & Media</option>
                    <option value="Business & Startups">Business & Startups</option>
                    <option value="Travel & Outdoors">Travel & Outdoors</option>
                    <option value="Food & Cooking">Food & Cooking</option>
                    <option value="Gaming & Esports">Gaming & Esports</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Privacy
                  </label>
                  <select
                    value={newPrivacy}
                    onChange={(e: any) => setNewPrivacy(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                  >
                    <option value="Public">Public (Anyone can view)</option>
                    <option value="Private">Private (Members only)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Description & Purpose
                </label>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="What is this community about? What are the discussion guidelines?"
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Cover Photo URL
                </label>
                <input
                  type="url"
                  value={newCover}
                  onChange={(e) => setNewCover(e.target.value)}
                  placeholder="https://..."
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full py-3 bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-50"
              >
                {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Create Community Group</span>}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
