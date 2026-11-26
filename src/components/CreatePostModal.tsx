import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Image, 
  Video, 
  Smile, 
  Globe, 
  Users, 
  Lock, 
  Trash2, 
  Check,
  AlertCircle,
  Mic,
  Sparkles,
  Wand2,
  Radio,
  Star
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createNewPost } from '../services/postsService';
import { subscribeFriends } from '../services/friendsService';
import { uploadMediaFile } from '../lib/storage';
import { assistPostContent } from '../services/geminiService';
import { AudioTranscriberModal } from './AudioTranscriberModal';

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPostCreated?: () => void;
  onOpenLiveStudio?: () => void;
  initialContent?: string;
  initialMediaUrl?: string;
  initialMediaType?: 'none' | 'image' | 'video';
}

const FEELINGS_LIST = [
  { emoji: '😊', label: 'happy' },
  { emoji: '🥰', label: 'loved' },
  { emoji: '🙏', label: 'blessed' },
  { emoji: '🥳', label: 'celebrating' },
  { emoji: '⚡', label: 'excited' },
  { emoji: '🍕', label: 'eating' },
  { emoji: '✈️', label: 'traveling' },
  { emoji: '🎧', label: 'listening' },
  { emoji: '🤔', label: 'thinking' },
  { emoji: '💼', label: 'working' },
  { emoji: '🌴', label: 'relaxed' },
  { emoji: '😢', label: 'sad' },
];

export const CreatePostModal: React.FC<CreatePostModalProps> = ({
  isOpen,
  onClose,
  onPostCreated,
  onOpenLiveStudio,
  initialContent,
  initialMediaUrl,
  initialMediaType
}) => {
  const { currentUser, profile } = useAuth();
  const [content, setContent] = useState('');
  const [privacy, setPrivacy] = useState<'public' | 'friends' | 'close_friends' | 'only_me'>('public');
  const [closeFriendIds, setCloseFriendIds] = useState<string[]>([]);
  const [feeling, setFeeling] = useState<string>('');
  const [mediaType, setMediaType] = useState<'none' | 'image' | 'video'>('none');
  const [mediaUrl, setMediaUrl] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [showFeelingPicker, setShowFeelingPicker] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showVoiceTranscriber, setShowVoiceTranscriber] = useState(false);
  const [showAiAssist, setShowAiAssist] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialContent !== undefined) {
      setContent(initialContent);
    }
    if (initialMediaUrl) {
      setMediaUrl(initialMediaUrl);
      setMediaType(initialMediaType && initialMediaType !== 'none' ? initialMediaType : 'image');
      setSelectedFile(null);
    }
  }, [isOpen, initialContent, initialMediaUrl, initialMediaType]);

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    const unsub = subscribeFriends(currentUser.uid, (friends) => {
      setCloseFriendIds(friends.filter((f) => f.isCloseFriend).map((f) => f.id));
    });
    return () => unsub();
  }, [isOpen, currentUser]);

  const handleAiAction = async (task: 'enhance' | 'hashtags' | 'tone', tone?: string) => {
    if (!content.trim()) {
      setUploadError('Please write some post text first for Gemini to polish or add hashtags.');
      return;
    }
    setAiLoading(true);
    setUploadError('');
    try {
      const res = await assistPostContent(content, task, { tone });
      if (task === 'hashtags') {
        setContent((prev) => (prev ? `${prev}\n\n${res}` : res));
      } else {
        setContent(res);
      }
      setShowAiAssist(false);
    } catch (err: any) {
      setUploadError(err?.message || 'Gemini assistance failed');
    } finally {
      setAiLoading(false);
    }
  };

  if (!isOpen) return null;

  // Photo file handler from device
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file');
      return;
    }

    setSelectedFile(file);
    setMediaType('image');
    const localUrl = URL.createObjectURL(file);
    setMediaUrl(localUrl);
  };

  // Video file handler from device
  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('video/')) {
      setUploadError('Please select a valid video file (.mp4, .webm, .mov)');
      return;
    }

    setSelectedFile(file);
    setMediaType('video');
    const localUrl = URL.createObjectURL(file);
    setMediaUrl(localUrl);
  };

  const handleSubmit = async () => {
    setUploadError('');

    if (!currentUser) {
      setUploadError('You must be signed in to publish a post.');
      return;
    }

    if (!content.trim() && !mediaUrl && !selectedFile) {
      setUploadError('Please write something or attach a photo/video.');
      return;
    }

    setLoading(true);
    setUploadProgress(0);

    try {
      let finalMediaUrl = mediaUrl;

      // Upload media from device
      if (selectedFile) {
        setUploadProgress(5);
        console.log('[CreatePostModal] Uploading post media from device:', {
          fileName: selectedFile.name,
          fileSize: selectedFile.size,
          fileType: selectedFile.type,
          uid: currentUser.uid
        });

        try {
          const uploadResult = await uploadMediaFile(selectedFile, 'posts', (progress) => {
            setUploadProgress(progress);
          });
          finalMediaUrl = uploadResult.url;
          console.log('[CreatePostModal] Media upload successful:', uploadResult.url);
        } catch (storageErr: any) {
          console.error('[CreatePostModal Upload Error]:', storageErr);
          setUploadError(storageErr?.message || 'Media upload failed. Please try again.');
          return;
        }
      }

      console.log('[CreatePostModal] Saving post to Firestore...');
      try {
        const resolvedPrivacy: 'public' | 'friends' | 'only_me' =
          privacy === 'close_friends' ? 'only_me' : privacy;
        const allowedViewerIds =
          privacy === 'close_friends'
            ? Array.from(new Set([currentUser.uid, ...closeFriendIds]))
            : undefined;

        await createNewPost({
          authorId: currentUser.uid,
          authorName: profile?.name || currentUser.displayName || 'FACELOOK Member',
          authorAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
          content: content.trim(),
          mediaType,
          mediaUrl: finalMediaUrl || undefined,
          feeling: feeling || undefined,
          privacy: resolvedPrivacy,
          allowedViewerIds
        });
        console.log('[CreatePostModal] Post created in Firestore successfully!');
      } catch (firestoreErr: any) {
        console.error('[CreatePostModal Firestore Error]:', firestoreErr);
        setUploadError(firestoreErr?.message || 'Failed to save post to database.');
        return;
      }

      // ONLY reset and close after successful upload & write!
      setContent('');
      setMediaUrl('');
      setSelectedFile(null);
      setMediaType('none');
      setFeeling('');
      setUploadProgress(null);
      setUploadError('');
      if (onPostCreated) onPostCreated();
      onClose();
    } catch (err: any) {
      console.error("[CreatePostModal Unexpected Error]:", err);
      const errorMsg = err?.message || 'Failed to publish post';
      setUploadError(`Failed to publish: ${errorMsg}`);
    } finally {
      setLoading(false);
      setUploadProgress(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between">
          <div className="w-8" />
          <h2 className="text-base font-bold text-gray-900 dark:text-white">
            Create post
          </h2>
          <button 
            onClick={() => {
              if (!loading) onClose();
            }}
            disabled={loading}
            className="w-8 h-8 rounded-full bg-gray-100 dark:bg-[#3a3b3c] hover:bg-gray-200 dark:hover:bg-[#4e4f50] flex items-center justify-center text-gray-600 dark:text-gray-300 transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Info & Post Form */}
        <div className="p-4 overflow-y-auto flex-1 space-y-3.5">
          <div className="flex items-center gap-3">
            <img 
              src={profile?.avatarUrl || currentUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`} 
              alt={profile?.name || 'User'}
              className="w-11 h-11 rounded-full object-cover border border-gray-200 dark:border-gray-700" 
            />
            <div>
              <div className="font-semibold text-sm text-gray-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                <span>{profile?.name || currentUser?.displayName || 'You'}</span>
                {feeling && (
                  <span className="text-xs text-gray-500 font-normal">
                    is {feeling}
                  </span>
                )}
              </div>
              
              {/* Privacy Dropdown */}
              <div className="flex items-center gap-1 mt-0.5">
                <button 
                  type="button"
                  onClick={() => {
                    const cycle: ('public' | 'friends' | 'close_friends' | 'only_me')[] = ['public', 'friends', 'close_friends', 'only_me'];
                    const next = cycle[(cycle.indexOf(privacy) + 1) % cycle.length];
                    setPrivacy(next);
                  }}
                  disabled={loading}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                    privacy === 'close_friends'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-gray-100 dark:bg-[#3a3b3c] hover:bg-gray-200 dark:hover:bg-[#4e4f50] text-gray-700 dark:text-gray-200'
                  }`}
                  title="Click to switch post audience"
                >
                  {privacy === 'public' && <Globe className="w-3 h-3 text-blue-500" />}
                  {privacy === 'friends' && <Users className="w-3 h-3 text-green-500" />}
                  {privacy === 'close_friends' && <Star className="w-3 h-3 text-emerald-500 fill-current" />}
                  {privacy === 'only_me' && <Lock className="w-3 h-3 text-gray-500" />}
                  <span>
                    {privacy === 'close_friends'
                      ? `Close Friends (${closeFriendIds.length})`
                      : privacy === 'only_me'
                      ? 'Only Me'
                      : privacy === 'friends'
                      ? 'Friends'
                      : 'Public'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Text Area */}
          <textarea
            placeholder={`What's on your mind, ${profile?.name?.split(' ')[0] || 'friend'}?`}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={4}
            disabled={loading}
            className="w-full bg-transparent border-none focus:outline-hidden text-sm sm:text-base text-gray-900 dark:text-gray-100 placeholder-gray-500 resize-none disabled:opacity-50"
          />

          {/* Media Preview Box */}
          {mediaUrl && (
            <div className="relative rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-black/5 dark:bg-black/40">
              <div className="absolute top-2 right-2 flex gap-1.5 z-10">
                <button
                  type="button"
                  onClick={() => {
                    if (mediaType === 'image') fileInputRef.current?.click();
                    else videoInputRef.current?.click();
                  }}
                  disabled={loading}
                  className="bg-black/75 hover:bg-black text-white text-[11px] font-semibold px-2.5 py-1 rounded-full backdrop-blur-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <span>Change</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMediaUrl('');
                    setSelectedFile(null);
                    setMediaType('none');
                  }}
                  disabled={loading}
                  className="bg-black/75 hover:bg-red-600 text-white p-1 rounded-full backdrop-blur-xs cursor-pointer transition-colors disabled:opacity-50"
                  title="Remove"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {mediaType === 'image' ? (
                <img 
                  src={mediaUrl} 
                  alt="Post preview" 
                  className="w-full max-h-80 object-contain rounded-2xl bg-black" 
                />
              ) : (
                <video 
                  src={mediaUrl} 
                  controls 
                  playsInline
                  className="w-full max-h-80 rounded-2xl bg-black" 
                />
              )}

              {selectedFile && (
                <div className="p-2 bg-black/60 backdrop-blur-xs text-[11px] text-white flex items-center justify-between">
                  <span className="truncate max-w-[250px] font-medium flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    {selectedFile.name}
                  </span>
                  <span>{(selectedFile.size / (1024 * 1024)).toFixed(1)} MB</span>
                </div>
              )}
            </div>
          )}

          {/* Error Notice */}
          {uploadError && (
            <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 p-2.5 rounded-xl border border-red-200 dark:border-red-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">{uploadError}</div>
            </div>
          )}

          {/* Progress Indicator */}
          {uploadProgress !== null && (
            <div className="space-y-1.5 bg-gray-50 dark:bg-[#18191a] p-3 rounded-xl border border-gray-200 dark:border-gray-700">
              <div className="flex justify-between text-xs text-gray-700 dark:text-gray-300 font-semibold">
                <span>Uploading media to post...</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">{uploadProgress}%</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-[#1877f2] h-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Feelings Picker Grid */}
          {showFeelingPicker && (
            <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/60 rounded-xl space-y-2 border border-gray-200 dark:border-[#393a3b]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-600 dark:text-gray-300">
                  How are you feeling?
                </span>
                {feeling && (
                  <button
                    type="button"
                    onClick={() => setFeeling('')}
                    className="text-[11px] text-red-500 hover:underline font-semibold cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-36 overflow-y-auto">
                {FEELINGS_LIST.map((f, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setFeeling(f.emoji + ' ' + f.label);
                      setShowFeelingPicker(false);
                    }}
                    className={`p-2 text-left rounded-lg text-xs transition-colors flex items-center gap-1.5 cursor-pointer ${
                      feeling.includes(f.label)
                        ? 'bg-blue-100 dark:bg-blue-900/40 text-[#1877f2] font-bold'
                        : 'bg-white dark:bg-[#242526] hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-gray-700 dark:text-gray-200'
                    }`}
                  >
                    <span className="text-base">{f.emoji}</span>
                    <span className="capitalize truncate">{f.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Hidden File Inputs */}
          <input 
            type="file" 
            ref={fileInputRef} 
            accept="image/*" 
            className="hidden" 
            onChange={handleImageUpload} 
          />
          <input 
            type="file" 
            ref={videoInputRef} 
            accept="video/*" 
            className="hidden" 
            onChange={handleVideoUpload} 
          />

          {/* Add to Post Toolbar - Facebook Style */}
          <div className="border border-gray-200 dark:border-[#393a3b] rounded-xl p-3 flex items-center justify-between">
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
              Add to your post
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] flex items-center gap-1.5 text-green-600 transition-colors cursor-pointer text-xs font-semibold disabled:opacity-50"
                title="Add Photo"
              >
                <Image className="w-5 h-5" />
                <span className="hidden sm:inline">Photo</span>
              </button>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                disabled={loading}
                className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] flex items-center gap-1.5 text-red-500 transition-colors cursor-pointer text-xs font-semibold disabled:opacity-50"
                title="Add Video"
              >
                <Video className="w-5 h-5" />
                <span className="hidden sm:inline">Video</span>
              </button>

              {onOpenLiveStudio && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLiveStudio();
                  }}
                  disabled={loading}
                  className="p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-1.5 text-red-600 transition-colors cursor-pointer text-xs font-bold disabled:opacity-50"
                  title="Go Live (Open Live Studio)"
                >
                  <Radio className="w-5 h-5 text-red-600 animate-pulse" />
                  <span className="hidden sm:inline">Live</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowFeelingPicker(!showFeelingPicker)}
                disabled={loading}
                className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] flex items-center gap-1.5 text-yellow-500 transition-colors cursor-pointer text-xs font-semibold disabled:opacity-50"
                title="Feelings"
              >
                <Smile className="w-5 h-5" />
                <span className="hidden sm:inline">Feeling</span>
              </button>

              {/* Gemini Voice to Post Button */}
              <button
                type="button"
                onClick={() => setShowVoiceTranscriber(true)}
                disabled={loading}
                className="p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-1.5 text-red-600 dark:text-red-400 transition-colors cursor-pointer text-xs font-bold disabled:opacity-50"
                title="Voice Dictation (gemini-3.5-transcribe)"
              >
                <Mic className="w-5 h-5 text-red-500 animate-pulse" />
                <span className="hidden sm:inline">Voice</span>
              </button>

              {/* Gemini AI Content Assist Button */}
              <button
                type="button"
                onClick={() => setShowAiAssist(!showAiAssist)}
                disabled={loading}
                className="p-2 rounded-full hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-1.5 text-[#1877f2] dark:text-blue-400 transition-colors cursor-pointer text-xs font-bold disabled:opacity-50"
                title="Gemini AI Content Assist"
              >
                <Sparkles className="w-5 h-5" />
                <span className="hidden sm:inline">AI Assist</span>
              </button>
            </div>
          </div>

          {/* Gemini AI Assist Quick Action Popover */}
          {showAiAssist && (
            <div className="p-3 bg-gradient-to-r from-blue-50/70 to-indigo-50/70 dark:from-blue-950/40 dark:to-indigo-950/40 rounded-xl space-y-2 border border-blue-200 dark:border-blue-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  Gemini Smart Assistant
                </span>
                {aiLoading && (
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-blue-600">
                    <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <span>Working...</span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAiAction('enhance')}
                  disabled={aiLoading || !content.trim()}
                  className="p-2 bg-white dark:bg-[#242526] hover:bg-blue-100 dark:hover:bg-blue-900/40 text-gray-800 dark:text-gray-200 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Wand2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Polish Post</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAiAction('hashtags')}
                  disabled={aiLoading || !content.trim()}
                  className="p-2 bg-white dark:bg-[#242526] hover:bg-blue-100 dark:hover:bg-blue-900/40 text-gray-800 dark:text-gray-200 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <span>#️⃣ Add Tags</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAiAction('tone', 'inspiring')}
                  disabled={aiLoading || !content.trim()}
                  className="p-2 bg-white dark:bg-[#242526] hover:bg-blue-100 dark:hover:bg-blue-900/40 text-gray-800 dark:text-gray-200 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <span>✨ Inspiring</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAiAction('tone', 'casual')}
                  disabled={aiLoading || !content.trim()}
                  className="p-2 bg-white dark:bg-[#242526] hover:bg-blue-100 dark:hover:bg-blue-900/40 text-gray-800 dark:text-gray-200 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <span>😎 Casual</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Post Button */}
        <div className="p-4 border-t border-gray-200 dark:border-[#393a3b]">
          <button
            onClick={handleSubmit}
            disabled={(!content.trim() && !mediaUrl && !selectedFile) || loading}
            className="w-full py-2.5 bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold rounded-xl text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            {loading ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>{uploadProgress !== null ? `Sharing (${uploadProgress}%)...` : 'Posting...'}</span>
              </div>
            ) : (
              <span>Post</span>
            )}
          </button>
        </div>
      </div>

      {/* Voice to Text Dictation Modal powered by gemini-3.5-transcribe */}
      <AudioTranscriberModal
        isOpen={showVoiceTranscriber}
        onClose={() => setShowVoiceTranscriber(false)}
        onApplyTranscript={(transcript) => {
          setContent((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }}
        title="Voice Dictation to Post"
        applyButtonLabel="Insert into Post"
      />
    </div>
  );
};
