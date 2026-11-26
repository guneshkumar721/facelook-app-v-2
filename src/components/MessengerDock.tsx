import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Minus, 
  Send, 
  ThumbsUp, 
  Image, 
  Phone, 
  Video, 
  MoreVertical,
  Mic,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MessageItem, CallSession } from '../types';
import { 
  getOrCreateConversation, 
  subscribeConversationMessages, 
  sendMessage 
} from '../services/messengerService';
import { initiateCallSession } from '../services/callsService';
import { getSmartReplies } from '../services/geminiService';
import { AudioTranscriberModal } from './AudioTranscriberModal';
import { CallModal } from './CallModal';

interface MessengerDockProps {
  chatUser: { id: string; name: string; avatarUrl?: string } | null;
  onClose: () => void;
}

export const MessengerDock: React.FC<MessengerDockProps> = ({ chatUser, onClose }) => {
  const { currentUser, profile } = useAuth();
  const [minimized, setMinimized] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [smartReplies, setSmartReplies] = useState<string[]>([]);
  const [activeCallSession, setActiveCallSession] = useState<CallSession | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const handleStartCall = async (type: 'audio' | 'video') => {
    if (!currentUser || !chatUser) return;
    try {
      const session = await initiateCallSession({
        callerId: currentUser.uid,
        callerName: profile?.name || currentUser.displayName || 'Member',
        callerAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
        receiverId: chatUser.id,
        receiverName: chatUser.name,
        receiverAvatar: chatUser.avatarUrl,
        callType: type
      });
      setActiveCallSession(session);
    } catch (err) {
      console.error('[MessengerDock] Call start error:', err);
    }
  };

  // Load smart replies when a new message arrives from the friend
  useEffect(() => {
    if (messages.length === 0 || !currentUser || !chatUser) return;
    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.senderId !== currentUser.uid && lastMsg.text && lastMsg.text !== '👍') {
      getSmartReplies(lastMsg.text, chatUser.name).then(setSmartReplies).catch(() => {});
    } else {
      setSmartReplies([]);
    }
  }, [messages, currentUser, chatUser]);

  // Initialize or find conversation
  useEffect(() => {
    if (!currentUser || !chatUser) return;

    let unsub: (() => void) | null = null;
    getOrCreateConversation(
      { id: currentUser.uid, name: profile?.name || currentUser.displayName || 'Member', avatarUrl: profile?.avatarUrl || currentUser.photoURL || undefined },
      { id: chatUser.id, name: chatUser.name, avatarUrl: chatUser.avatarUrl }
    ).then((convId) => {
      setConversationId(convId);
      unsub = subscribeConversationMessages(convId, setMessages);
    }).catch(console.error);

    return () => {
      if (unsub) unsub();
    };
  }, [currentUser, chatUser, profile]);

  // Scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!chatUser) return null;

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || inputText;
    if (!currentUser || !conversationId || !text.trim() || sending) return;

    setSending(true);
    try {
      await sendMessage({
        conversationId,
        senderId: currentUser.uid,
        senderName: profile?.name || currentUser.displayName || 'Member',
        senderAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
        text: text.trim()
      });
      if (!textToSend) setInputText('');
    } catch (e) {
      console.error(e);
    } finally {
      setSending(false);
    }
  };

  const handleSendThumbsUp = () => {
    handleSend('👍');
  };

  return (
    <div className="fixed bottom-0 right-4 sm:right-16 z-50 w-80 sm:w-84 bg-white dark:bg-[#242526] rounded-t-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col transition-all">
      {/* Header */}
      <div 
        onClick={() => setMinimized(!minimized)}
        className="p-3 bg-white dark:bg-[#242526] border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between cursor-pointer hover:bg-gray-50 dark:hover:bg-[#3a3b3c] transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <img 
              src={chatUser.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${chatUser.id}`} 
              alt={chatUser.name} 
              className="w-8 h-8 rounded-full object-cover" 
            />
            <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white dark:border-[#242526]" />
          </div>
          <div>
            <div className="font-bold text-xs text-gray-900 dark:text-white truncate max-w-[120px]">
              {chatUser.name}
            </div>
            <div className="text-[10px] text-green-600 dark:text-green-400 font-semibold">
              Active Now
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 text-gray-500" onClick={(e) => e.stopPropagation()}>
          <button 
            onClick={() => handleStartCall('audio')} 
            className="p-1 hover:bg-blue-100 dark:hover:bg-blue-950/40 text-[#1877f2] rounded-md cursor-pointer transition-colors"
            title="Start Voice Call"
          >
            <Phone className="w-4 h-4" />
          </button>
          <button 
            onClick={() => handleStartCall('video')} 
            className="p-1 hover:bg-blue-100 dark:hover:bg-blue-950/40 text-[#1877f2] rounded-md cursor-pointer transition-colors"
            title="Start Video Call"
          >
            <Video className="w-4 h-4" />
          </button>
          <button 
            onClick={() => setMinimized(!minimized)} 
            className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md cursor-pointer"
            title="Minimize"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button 
            onClick={onClose} 
            className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          {/* Messages Body */}
          <div className="h-72 overflow-y-auto p-3 space-y-2 bg-[#f0f2f5]/50 dark:bg-[#18191a]/50 text-xs">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-gray-400">
                <img 
                  src={chatUser.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${chatUser.id}`} 
                  alt={chatUser.name}
                  className="w-14 h-14 rounded-full mb-2 object-cover border" 
                />
                <span className="font-bold text-gray-700 dark:text-gray-300">{chatUser.name}</span>
                <span className="text-[11px]">Say hi to start the conversation!</span>
              </div>
            ) : (
              messages.map((m) => {
                const isMe = m.senderId === currentUser?.uid;
                return (
                  <div key={m.id} className={`flex items-end gap-1.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
                    {!isMe && (
                      <img 
                        src={m.senderAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${m.senderId}`} 
                        alt={m.senderName} 
                        className="w-6 h-6 rounded-full object-cover shrink-0" 
                      />
                    )}
                    <div 
                      className={`max-w-[75%] px-3 py-2 rounded-2xl break-words ${
                        isMe 
                          ? 'bg-[#1877f2] text-white rounded-br-xs' 
                          : 'bg-white dark:bg-[#3a3b3c] text-gray-900 dark:text-white rounded-bl-xs border border-gray-100 dark:border-transparent'
                      } ${m.text === '👍' ? 'text-2xl !bg-transparent !p-0 shadow-none' : ''}`}
                    >
                      {m.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Gemini Smart Quick Replies */}
          {smartReplies.length > 0 && !inputText.trim() && (
            <div className="px-2 py-1.5 bg-gray-50 dark:bg-[#1e1f20] border-t border-gray-100 dark:border-[#393a3b] flex items-center gap-1.5 overflow-x-auto text-[11px]">
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-extrabold shrink-0 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                AI:
              </span>
              {smartReplies.map((reply, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    handleSend(reply);
                    setSmartReplies([]);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white dark:bg-[#3a3b3c] hover:bg-blue-50 dark:hover:bg-blue-900/40 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700 whitespace-nowrap cursor-pointer transition-colors font-medium shadow-2xs"
                >
                  {reply}
                </button>
              ))}
            </div>
          )}

          {/* Message Input Box */}
          <div className="p-2 border-t border-gray-200 dark:border-[#393a3b] bg-white dark:bg-[#242526] flex items-center gap-1.5">
            {/* Microphone Voice Transcriber Button */}
            <button
              type="button"
              onClick={() => setShowVoiceModal(true)}
              className="text-red-500 hover:text-red-600 p-1 rounded-full hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
              title="Dictate with voice (gemini-3.5-transcribe)"
            >
              <Mic className="w-4 h-4" />
            </button>

            <input 
              type="text" 
              placeholder="Message (or tap 🎤 to speak)..." 
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              className="flex-1 bg-gray-100 dark:bg-[#3a3b3c] rounded-full px-3 py-1.5 text-xs text-gray-900 dark:text-white focus:outline-hidden"
            />
            {inputText.trim() ? (
              <button 
                onClick={() => handleSend()}
                disabled={sending}
                className="text-[#1877f2] p-1.5 hover:opacity-80"
                title="Send"
              >
                <Send className="w-4 h-4" />
              </button>
            ) : (
              <button 
                onClick={handleSendThumbsUp}
                className="text-[#1877f2] p-1.5 hover:scale-125 transition-transform"
                title="Send Thumbs Up"
              >
                <ThumbsUp className="w-4 h-4" />
              </button>
            )}
          </div>
        </>
      )}

      {/* Voice Dictation Modal for Messenger */}
      <AudioTranscriberModal
        isOpen={showVoiceModal}
        onClose={() => setShowVoiceModal(false)}
        onApplyTranscript={(transcribed) => {
          setInputText((prev) => (prev ? `${prev} ${transcribed}` : transcribed));
        }}
        title={`Voice Note to ${chatUser.name}`}
        applyButtonLabel="Insert into Chat"
      />

      {/* 1-on-1 Voice & Video Calling Modal */}
      <CallModal
        session={activeCallSession}
        onClose={() => setActiveCallSession(null)}
      />
    </div>
  );
};
