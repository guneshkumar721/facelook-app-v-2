import React, { useState, useEffect } from 'react';
import { 
  UserPlus, 
  UserCheck, 
  Users, 
  MessageCircle, 
  Trash2, 
  ShieldCheck, 
  Search, 
  Check, 
  Clock,
  Star
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth } from '../lib/firebase';
import { UserProfile, FriendItem } from '../types';
import { 
  getAllUsersDirectory, 
  subscribeFriends, 
  subscribeFriendRequests, 
  sendFriendRequest, 
  cancelFriendRequest,
  rejectFriendRequest,
  acceptFriendRequest, 
  removeFriend,
  getMutualFriends,
  toggleCloseFriend
} from '../services/friendsService';

interface FriendsViewProps {
  onOpenProfile: (userId: string) => void;
  onOpenChatWithUser: (user: { id: string; name: string; avatarUrl?: string }) => void;
}

export const FriendsView: React.FC<FriendsViewProps> = ({ onOpenProfile, onOpenChatWithUser }) => {
  const { currentUser, profile } = useAuth();
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [friendRequests, setFriendRequests] = useState<any[]>([]);
  const [sentRequests, setSentRequests] = useState<Record<string, boolean>>({});
  const [mutualFriendsMap, setMutualFriendsMap] = useState<Record<string, FriendItem[]>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'requests' | 'suggestions' | 'friends'>('suggestions');
  const [closeFriendsOnly, setCloseFriendsOnly] = useState(false);

  useEffect(() => {
    if (!currentUser) return;

    getAllUsersDirectory(currentUser.uid).then(async (users) => {
      setAllUsers(users);
      // Fetch mutual friends for suggestions
      const map: Record<string, FriendItem[]> = {};
      for (const u of users) {
        try {
          const mutual = await getMutualFriends(currentUser.uid, u.id);
          if (mutual.length > 0) {
            map[u.id] = mutual;
          }
        } catch {}
      }
      setMutualFriendsMap(map);
    }).catch(() => {});

    const unsubFriends = subscribeFriends(currentUser.uid, setFriends);
    let unsubRequests: (() => void) | null = null;
    
    if (auth.currentUser) {
      unsubRequests = subscribeFriendRequests(currentUser.uid, setFriendRequests);
    }

    return () => {
      unsubFriends();
      if (unsubRequests) unsubRequests();
    };
  }, [currentUser]);

  const handleSendRequest = async (targetUser: UserProfile) => {
    if (!currentUser) return;
    setSentRequests(prev => ({ ...prev, [targetUser.id]: true }));
    await sendFriendRequest({
      currentUserId: currentUser.uid,
      currentUserName: profile?.name || currentUser.displayName || 'Member',
      currentUserAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
      targetUserId: targetUser.id
    });
  };

  const handleCancelRequest = async (targetUserId: string) => {
    if (!currentUser) return;
    setSentRequests(prev => ({ ...prev, [targetUserId]: false }));
    await cancelFriendRequest(currentUser.uid, targetUserId);
  };

  const handleAccept = async (req: any) => {
    if (!currentUser) return;
    await acceptFriendRequest({
      currentUserId: currentUser.uid,
      currentUserName: profile?.name || currentUser.displayName || 'Member',
      currentUserAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
      senderId: req.senderId,
      senderName: req.senderName,
      senderAvatar: req.senderAvatar
    });
  };

  const handleRejectRequest = async (senderId: string) => {
    if (!currentUser) return;
    await rejectFriendRequest(currentUser.uid, senderId);
  };

  const handleRemoveFriend = async (friendId: string) => {
    if (!currentUser) return;
    if (window.confirm("Remove this friend?")) {
      await removeFriend(currentUser.uid, friendId);
    }
  };

  const handleToggleCloseFriend = async (friend: FriendItem) => {
    if (!currentUser) return;
    try {
      await toggleCloseFriend(currentUser.uid, friend.id, !friend.isCloseFriend);
    } catch (e) {
      console.error('Close friend toggle error:', e);
    }
  };

  const filteredUsers = allUsers.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.location && u.location.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="max-w-5xl mx-auto w-full p-3 sm:p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#242526] p-4 sm:p-6 rounded-2xl shadow-xs border border-gray-200 dark:border-[#393a3b]">
        <div>
          <h2 className="text-2xl font-black text-gray-900 dark:text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-[#1877f2]" />
            Friends & Community
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Connect with real registered users, accept requests, and start 1-on-1 Messenger chats.
          </p>
        </div>

        {/* Search People Input */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search people..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full sm:w-64 bg-gray-100 dark:bg-[#3a3b3c] rounded-full pl-9 pr-4 py-2 text-xs text-gray-900 dark:text-white placeholder-gray-500 focus:outline-hidden"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex border-b border-gray-200 dark:border-[#393a3b] gap-2">
        <button
          onClick={() => setActiveTab('suggestions')}
          className={`py-2 px-4 text-sm font-bold border-b-2 transition-colors ${
            activeTab === 'suggestions'
              ? 'border-[#1877f2] text-[#1877f2]'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          People You May Know ({filteredUsers.length})
        </button>

        <button
          onClick={() => setActiveTab('requests')}
          className={`py-2 px-4 text-sm font-bold border-b-2 transition-colors relative ${
            activeTab === 'requests'
              ? 'border-[#1877f2] text-[#1877f2]'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          Friend Requests
          {friendRequests.length > 0 && (
            <span className="ml-1.5 bg-red-500 text-white text-[10px] px-1.5 py-0.2 rounded-full">
              {friendRequests.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('friends')}
          className={`py-2 px-4 text-sm font-bold border-b-2 transition-colors ${
            activeTab === 'friends'
              ? 'border-[#1877f2] text-[#1877f2]'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          All Friends ({friends.length})
        </button>
      </div>

      {/* Tab 1: Friend Requests */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          {friendRequests.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] text-gray-500">
              <Clock className="w-10 h-10 mx-auto mb-2 text-gray-400" />
              <div className="font-bold text-base text-gray-800 dark:text-gray-200">No pending friend requests</div>
              <div className="text-xs mt-1">When someone sends you a request, it will appear here.</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {friendRequests.map((req) => (
                <div key={req.senderId} className="bg-white dark:bg-[#242526] rounded-2xl overflow-hidden shadow-xs border border-gray-200 dark:border-[#393a3b] p-4 flex flex-col justify-between">
                  <div className="flex items-center gap-3 mb-3">
                    <img
                      src={req.senderAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${req.senderId}`}
                      alt={req.senderName}
                      className="w-14 h-14 rounded-full object-cover border"
                    />
                    <div>
                      <div className="font-bold text-sm text-gray-900 dark:text-white">{req.senderName}</div>
                      <div className="text-xs text-gray-500">Sent a request</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAccept(req)}
                      className="flex-1 bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold py-1.5 rounded-xl text-xs transition-colors"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => handleRejectRequest(req.senderId)}
                      className="flex-1 bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-semibold py-1.5 rounded-xl text-xs transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Suggestions / Global Directory */}
      {activeTab === 'suggestions' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
          {filteredUsers.length === 0 ? (
            <div className="col-span-full p-12 text-center bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] text-gray-500">
              No registered members found matching your search.
            </div>
          ) : (
            filteredUsers.map((user) => {
              const isFriend = friends.some(f => f.id === user.id);
              const requestSent = !!sentRequests[user.id];
              const mutuals = mutualFriendsMap[user.id] || [];

              return (
                <div
                  key={user.id}
                  className="bg-white dark:bg-[#242526] rounded-2xl overflow-hidden shadow-xs border border-gray-200 dark:border-[#393a3b] flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div 
                    onClick={() => onOpenProfile(user.id)}
                    className="h-36 sm:h-40 overflow-hidden cursor-pointer relative bg-gray-100 dark:bg-gray-800"
                  >
                    <img
                      src={user.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.id}`}
                      alt={user.name}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                    <div onClick={() => onOpenProfile(user.id)} className="cursor-pointer">
                      <div className="font-bold text-sm text-gray-900 dark:text-white truncate hover:underline">
                        {user.name}
                      </div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        {user.location || user.work || 'FACELOOK Member'}
                      </div>
                      {mutuals.length > 0 && (
                        <div className="text-[10px] text-[#1877f2] font-semibold mt-0.5 truncate flex items-center gap-1">
                          <Users className="w-3 h-3 inline shrink-0" />
                          <span>{mutuals.length} mutual friend{mutuals.length > 1 ? 's' : ''}</span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 pt-1">
                      {isFriend ? (
                        <button
                          onClick={() => onOpenChatWithUser({ id: user.id, name: user.name, avatarUrl: user.avatarUrl })}
                          className="w-full bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-semibold py-1.5 rounded-xl text-xs flex items-center justify-center gap-1.5 hover:bg-blue-100 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Message</span>
                        </button>
                      ) : requestSent ? (
                        <button
                          onClick={() => handleCancelRequest(user.id)}
                          className="w-full bg-gray-100 hover:bg-rose-50 hover:text-rose-600 dark:bg-[#3a3b3c] dark:hover:bg-rose-950/40 text-gray-700 dark:text-gray-300 font-semibold py-1.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors group cursor-pointer"
                          title="Click to cancel friend request"
                        >
                          <Check className="w-3.5 h-3.5 group-hover:hidden text-[#1877f2]" />
                          <span className="group-hover:hidden">Requested</span>
                          <span className="hidden group-hover:inline">Cancel Request</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => handleSendRequest(user)}
                          className="w-full bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold py-1.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Add Friend</span>
                        </button>
                      )}

                      <button
                        onClick={() => onOpenProfile(user.id)}
                        className="w-full border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-[#3a3b3c] text-gray-700 dark:text-gray-300 font-semibold py-1 rounded-xl text-xs transition-colors cursor-pointer"
                      >
                        View Profile
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 3: All Friends */}
      {activeTab === 'friends' && (
        <div className="space-y-4">
          {friends.length > 0 && (
            <div className="flex items-center justify-between flex-wrap gap-2 bg-white dark:bg-[#242526] p-3 rounded-xl border border-gray-200 dark:border-[#393a3b]">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCloseFriendsOnly(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    !closeFriendsOnly
                      ? 'bg-[#1877f2] text-white'
                      : 'bg-gray-100 dark:bg-[#3a3b3c] text-gray-700 dark:text-gray-300'
                  }`}
                >
                  All Friends ({friends.length})
                </button>
                <button
                  onClick={() => setCloseFriendsOnly(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                    closeFriendsOnly
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span>Close Friends ({friends.filter(f => f.isCloseFriend).length})</span>
                </button>
              </div>
              <span className="text-[11px] text-gray-500 dark:text-gray-400">
                Star friends to prioritize their updates & share Close-Friends-only posts
              </span>
            </div>
          )}

          {friends.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] text-gray-500">
              <Users className="w-10 h-10 mx-auto mb-2 text-gray-400" />
              <div className="font-bold text-base text-gray-800 dark:text-gray-200">No friends added yet</div>
              <div className="text-xs mt-1">Browse "People You May Know" and add friends to chat!</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {friends
                .filter((f) => !closeFriendsOnly || f.isCloseFriend)
                .map((friend) => (
                <div key={friend.id} className="bg-white dark:bg-[#242526] rounded-2xl p-4 border border-gray-200 dark:border-[#393a3b] flex items-center justify-between gap-2">
                  <div 
                    onClick={() => onOpenProfile(friend.id)}
                    className="flex items-center gap-3 cursor-pointer min-w-0"
                  >
                    <img
                      src={friend.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${friend.id}`}
                      alt={friend.name}
                      className={`w-12 h-12 rounded-full object-cover border-2 shrink-0 ${
                        friend.isCloseFriend ? 'border-emerald-500' : 'border-gray-200 dark:border-gray-700'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-gray-900 dark:text-white hover:underline truncate">{friend.name}</div>
                      <div className={`text-xs font-medium flex items-center gap-1 ${
                        friend.isCloseFriend ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-green-600 dark:text-green-400'
                      }`}>
                        {friend.isCloseFriend ? (
                          <>
                            <Star className="w-3 h-3 fill-current" />
                            <span>Close Friend</span>
                          </>
                        ) : (
                          <span>Friend</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleToggleCloseFriend(friend)}
                      className={`p-2 rounded-full transition-colors cursor-pointer ${
                        friend.isCloseFriend
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                          : 'hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-gray-400 hover:text-emerald-600'
                      }`}
                      title={friend.isCloseFriend ? 'Remove from Close Friends' : 'Add to Close Friends'}
                    >
                      <Star className={`w-4 h-4 ${friend.isCloseFriend ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      onClick={() => onOpenChatWithUser({ id: friend.id, name: friend.name, avatarUrl: friend.avatarUrl })}
                      className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-[#1877f2] cursor-pointer"
                      title="Open Chat"
                    >
                      <MessageCircle className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => handleRemoveFriend(friend.id)}
                      className="p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-950/40 text-red-500 cursor-pointer"
                      title="Unfriend"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
