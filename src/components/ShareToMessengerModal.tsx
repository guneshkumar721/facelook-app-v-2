import React, { useState, useEffect } from 'react';
import { X, Send, Search, Star, Check, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FriendItem, ConversationItem } from '../types';
import { subscribeFriends, getAllUsersDirectory } from '../services/friendsService';
import { getOrCreateConversation, sendMessage, subscribeUserConversations } from '../services/messengerService';

export interface SharePayload {
  kind: 'post' | 'reel';
  id: string;
  authorName: string;
  previewText: string;
  mediaUrl?: string;
}

interface ShareToMessengerModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: SharePayload | null;
  onSentSuccess?: (recipient: { id: string; name: string; avatarUrl?: string }) => void;
  onOpenChatWithUser?: (user: { id: string; name: string; avatarUrl?: string }) => void;
}

export const ShareToMessengerModal: React.FC<ShareToMessengerModalProps> = ({
  isOpen,
  onClose,
  item,
  onSentSuccess,
  onOpenChatWithUser
}) => {
  const { currentUser, profile } = useAuth();
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [directoryFallback, setDirectoryFallback] = useState<{ id: string; name: string; avatarUrl?: string; isCloseFriend?: boolean }[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [note, setNote] = useState('');
  const [sendingToId, setSendingToId] = useState<string | null>(null);
  const [sentToIds, setSentToIds] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    setNote('');
    setSearchTerm('');
    setSentToIds({});
    setErrorMsg('');

    const unsubFriends = subscribeFriends(currentUser.uid, setFriends);
    const unsubConvs = subscribeUserConversations(currentUser.uid, setConversations);
    getAllUsersDirectory(currentUser.uid)
      .then((users) => {
        setDirectoryFallback(users.slice(0, 15).map((u) => ({
          id: u.id,
          name: u.name,
          avatarUrl: u.avatarUrl
        })));
      })
      .catch(() => {});

    return () => {
      unsubFriends();
      unsubConvs();
    };
  }, [isOpen, currentUser]);

  if (!isOpen || !item) return null;

  // Merge Friends (Close Friends first) + recent chat participants + directory fallback
  const mergedMap = new Map<string, { id: string; name: string; avatarUrl?: string; isCloseFriend?: boolean; isFriend?: boolean }>();

  friends.forEach((f) => {
    mergedMap.set(f.id, {
      id: f.id,
      name: f.name,
      avatarUrl: f.avatarUrl,
      isCloseFriend: f.isCloseFriend,
      isFriend: true
    });
  });

  conversations.forEach((conv) => {
    const otherId = conv.participantIds.find((id) => id !== currentUser?.uid);
    if (!otherId || mergedMap.has(otherId)) return;
    const details = conv.participantDetails?.[otherId];
    mergedMap.set(otherId, {
      id: otherId,
      name: details?.name || 'Member',
      avatarUrl: details?.avatarUrl
    });
  });

  if (mergedMap.size < 5) {
    directoryFallback.forEach((u) => {
      if (!mergedMap.has(u.id)) {
        mergedMap.set(u.id, u);
      }
    });
  }

  const recipients = Array.from(mergedMap.values())
    .sort((a, b) => {
      const aClose = a.isCloseFriend ? 2 : a.isFriend ? 1 : 0;
      const bClose = b.isCloseFriend ? 2 : b.isFriend ? 1 : 0;
      return bClose - aClose;
    })
    .filter((r) => !searchTerm.trim() || r.name.toLowerCase().includes(searchTerm.toLowerCase()));

  const handleSendToRecipient = async (recipient: { id: string; name: string; avatarUrl?: string }) => {
    if (!currentUser || sendingToId) return;
    setSendingToId(recipient.id);
    setErrorMsg('');

    try {
      const convId = await getOrCreateConversation(
        {
          id: currentUser.uid,
          name: profile?.name || currentUser.displayName || 'Member',
          avatarUrl: profile?.avatarUrl || currentUser.photoURL || ''
        },
        recipient
      );

      const label = item.kind === 'reel' ? '🎬 Shared a Reel' : '📌 Shared a Post';
      const snippet = item.previewText ? `"${item.previewText.slice(0, 140)}${item.previewText.length > 140 ? '...' : ''}"` : '';
      const shareUrl = `${window.location.origin}/?${item.kind}=${item.id}`;
      const composedText = [
        note.trim(),
        `${label} by ${item.authorName}${snippet ? `: ${snippet}` : ''}`,
        shareUrl
      ]
        .filter(Boolean)
        .join('\n');

      await sendMessage({
        conversationId: convId,
        senderId: currentUser.uid,
        senderName: profile?.name || currentUser.displayName || 'Member',
        senderAvatar: profile?.avatarUrl || currentUser.photoURL || '',
        text: composedText,
        mediaUrl: item.kind === 'post' ? item.mediaUrl || '' : ''
      });

      setSentToIds((prev) => ({ ...prev, [recipient.id]: true }));
      onSentSuccess?.(recipient);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not send message. Please try again.');
    } finally {
      setSendingToId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-[#242526] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-4 py-3 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950/60 text-[#1877f2] flex items-center justify-center">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                Send in Messenger
              </h3>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Share this {item.kind} privately with friends or your BFF
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] flex items-center justify-center text-gray-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Item Preview + Optional Note */}
        <div className="p-3.5 border-b border-gray-100 dark:border-[#393a3b] bg-gray-50/70 dark:bg-[#18191a]/60 space-y-2.5">
          <div className="flex items-center gap-2.5 bg-white dark:bg-[#242526] p-2.5 rounded-xl border border-gray-200 dark:border-gray-700">
            {item.mediaUrl && (
              <img
                src={item.mediaUrl}
                alt="Preview"
                className="w-11 h-11 rounded-lg object-cover shrink-0 bg-gray-100"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold text-[#1877f2] uppercase">
                {item.kind === 'reel' ? 'FACELOOK Reel' : 'FACELOOK Post'} &bull; {item.authorName}
              </div>
              <div className="text-xs text-gray-700 dark:text-gray-300 truncate">
                {item.previewText || 'Shared media content'}
              </div>
            </div>
          </div>

          <input
            type="text"
            placeholder="Write a personal note (optional)..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full bg-white dark:bg-[#242526] border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-xs text-gray-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#1877f2]"
          />

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search friends or people..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white dark:bg-[#242526] border border-gray-200 dark:border-gray-700 rounded-full pl-8 pr-3 py-1.5 text-xs text-gray-900 dark:text-white focus:outline-hidden"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="mx-3 mt-2 p-2 rounded-lg bg-red-50 dark:bg-red-950/60 text-xs text-red-600 dark:text-red-300 border border-red-200 dark:border-red-900">
            {errorMsg}
          </div>
        )}

        {/* Recipients List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {recipients.length === 0 ? (
            <div className="text-center py-8 text-xs text-gray-500">
              No matching contacts found. Add friends to message them faster!
            </div>
          ) : (
            recipients.map((rec) => {
              const isSent = Boolean(sentToIds[rec.id]);
              const isSending = sendingToId === rec.id;

              return (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={rec.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${rec.id}`}
                      alt={rec.name}
                      className="w-10 h-10 rounded-full object-cover border border-gray-200 dark:border-gray-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
                        <span>{rec.name}</span>
                        {rec.isCloseFriend && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded-full font-bold">
                            <Star className="w-2.5 h-2.5 fill-current" /> Close
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400">
                        {rec.isFriend ? 'Friend' : 'FACELOOK Member'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isSent ? (
                      <>
                        <span className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Sent
                        </span>
                        {onOpenChatWithUser && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenChatWithUser({ id: rec.id, name: rec.name, avatarUrl: rec.avatarUrl });
                              onClose();
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1877f2] hover:bg-[#166fe5] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Open
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(sendingToId)}
                        onClick={() => handleSendToRecipient(rec)}
                        className="px-3 py-1.5 rounded-lg bg-[#1877f2] hover:bg-[#166fe5] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3 h-3" />
                        <span>{isSending ? 'Sending...' : 'Send'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
