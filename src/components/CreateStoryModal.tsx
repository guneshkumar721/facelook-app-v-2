import React, { useState, useRef, useEffect } from 'react';
import { X, Image, Type, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createNewStory } from '../services/storiesService';
import { subscribeFriends } from '../services/friendsService';

interface CreateStoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GRADIENTS = [
  'from-blue-600 via-indigo-600 to-purple-700',
  'from-rose-500 via-pink-600 to-purple-600',
  'from-amber-500 via-orange-600 to-red-600',
  'from-emerald-500 via-teal-600 to-cyan-600',
  'from-fuchsia-600 via-purple-600 to-blue-600',
];

export const CreateStoryModal: React.FC<CreateStoryModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, profile } = useAuth();
  const [mode, setMode] = useState<'text' | 'photo'>('text');
  const [text, setText] = useState('');
  const [selectedGradient, setSelectedGradient] = useState(GRADIENTS[0]);
  const [photoUrl, setPhotoUrl] = useState('');
  const [privacy, setPrivacy] = useState<'public' | 'friends' | 'close_friends' | 'only_me'>('friends');
  const [closeFriendIds, setCloseFriendIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    const unsub = subscribeFriends(currentUser.uid, (friends) => {
      setCloseFriendIds(friends.filter((f) => f.isCloseFriend).map((f) => f.id));
    });
    return () => unsub();
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setPhotoUrl(event.target?.result as string);
      setMode('photo');
    };
    reader.readAsDataURL(file);
  };

  const handleShareStory = async () => {
    if (!currentUser) return;
    if (mode === 'text' && !text.trim()) return;
    if (mode === 'photo' && !photoUrl) return;

    setLoading(true);
    try {
      const resolvedPrivacy: 'public' | 'friends' | 'only_me' =
        privacy === 'close_friends' ? 'only_me' : privacy;
      const allowedViewerIds =
        privacy === 'close_friends'
          ? Array.from(new Set([currentUser.uid, ...closeFriendIds]))
          : undefined;

      await createNewStory({
        authorId: currentUser.uid,
        authorName: profile?.name || currentUser.displayName || 'Member',
        authorAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
        text: text.trim(),
        mediaUrl: mode === 'photo' ? photoUrl : undefined,
        backgroundGradient: mode === 'text' ? selectedGradient : undefined,
        privacy: resolvedPrivacy,
        allowedViewerIds
      });
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between">
          <h3 className="font-bold text-base text-gray-900 dark:text-white">Create a Story</h3>
          <button 
            onClick={onClose}
            className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-gray-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Story Type Selector */}
        <div className="flex border-b border-gray-200 dark:border-[#393a3b]">
          <button
            onClick={() => setMode('text')}
            className={`flex-1 py-3 text-xs font-bold flex items-center justify-center gap-2 border-b-2 transition-colors ${
              mode === 'text' ? 'border-[#1877f2] text-[#1877f2]' : 'border-transparent text-gray-500'
            }`}
          >
            <Type className="w-4 h-4" />
            <span>Text Story</span>
          </button>
          <button
            onClick={() => {
              setMode('photo');
              if (!photoUrl) fileInputRef.current?.click();
            }}
            className={`flex-1 py-3 text-xs font-bold flex items-center justify-center gap-2 border-b-2 transition-colors ${
              mode === 'photo' ? 'border-[#1877f2] text-[#1877f2]' : 'border-transparent text-gray-500'
            }`}
          >
            <Image className="w-4 h-4" />
            <span>Photo Story</span>
          </button>
        </div>

        {/* Story Preview & Editor */}
        <div className="p-6 flex flex-col items-center">
          <div className="w-64 h-96 rounded-2xl overflow-hidden shadow-xl border border-white/20 relative flex items-center justify-center p-6 text-center">
            {mode === 'text' ? (
              <div className={`absolute inset-0 bg-gradient-to-br ${selectedGradient} flex items-center justify-center p-4`}>
                <textarea
                  placeholder="Start typing your story..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={250}
                  className="w-full bg-transparent border-none text-white font-bold text-center placeholder-white/60 focus:outline-hidden resize-none text-lg"
                  rows={5}
                />
              </div>
            ) : (
              <div className="absolute inset-0 bg-black flex items-center justify-center">
                {photoUrl ? (
                  <img src={photoUrl} alt="Story upload" className="w-full h-full object-cover" />
                ) : (
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="text-white flex flex-col items-center gap-2 text-xs"
                  >
                    <Image className="w-8 h-8 text-blue-400" />
                    <span>Click to pick a photo</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <input 
            type="file" 
            ref={fileInputRef} 
            accept="image/*" 
            className="hidden" 
            onChange={handleImageUpload} 
          />

          {/* Color Palettes for Text Story */}
          {mode === 'text' && (
            <div className="flex items-center gap-2.5 mt-4">
              {GRADIENTS.map((grad, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedGradient(grad)}
                  className={`w-7 h-7 rounded-full bg-gradient-to-br ${grad} border-2 ${
                    selectedGradient === grad ? 'border-blue-500 scale-110' : 'border-transparent'
                  } transition-transform shadow-xs`}
                />
              ))}
            </div>
          )}

          {mode === 'photo' && photoUrl && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 text-xs text-[#1877f2] font-semibold hover:underline"
            >
              Change Photo
            </button>
          )}

          {/* Story Privacy Selector */}
          <div className="mt-4 w-full max-w-xs flex items-center justify-between gap-2 bg-gray-50 dark:bg-[#18191a] px-3 py-2 rounded-xl border border-gray-200 dark:border-[#393a3b]">
            <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-300">Audience</span>
            <select
              value={privacy}
              onChange={(e) => setPrivacy(e.target.value as 'public' | 'friends' | 'close_friends' | 'only_me')}
              className="text-xs font-bold bg-transparent text-gray-900 dark:text-white focus:outline-hidden cursor-pointer"
            >
              <option value="friends">Friends Only</option>
              <option value="close_friends">Close Friends ({closeFriendIds.length})</option>
              <option value="public">Public</option>
              <option value="only_me">Only Me</option>
            </select>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 dark:border-[#393a3b] flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2 rounded-xl border border-gray-300 dark:border-[#393a3b] text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]"
          >
            Discard
          </button>
          <button
            onClick={handleShareStory}
            disabled={loading || (mode === 'text' && !text.trim()) || (mode === 'photo' && !photoUrl)}
            className="flex-1 py-2 rounded-xl bg-[#1877f2] text-white text-xs font-bold hover:bg-[#166fe5] disabled:opacity-50 transition-colors"
          >
            {loading ? 'Sharing...' : 'Share to story'}
          </button>
        </div>
      </div>
    </div>
  );
};
