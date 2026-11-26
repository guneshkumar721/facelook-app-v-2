import React, { useState, useEffect } from 'react';
import { Plus, X, ChevronLeft, ChevronRight, Trash2, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { StoryItem } from '../types';
import { subscribeStories, deleteStory, seedInitialStoriesIfEmpty } from '../services/storiesService';
import { subscribeFriends } from '../services/friendsService';

interface StoriesStripProps {
  onOpenCreateStory: () => void;
}

export const StoriesStrip: React.FC<StoriesStripProps> = ({ onOpenCreateStory }) => {
  const { currentUser, profile } = useAuth();
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [closeFriendIds, setCloseFriendIds] = useState<Set<string>>(new Set());
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!currentUser) {
      setFriendIds([]);
      setCloseFriendIds(new Set());
      return;
    }
    const unsubFriends = subscribeFriends(currentUser.uid, (friends) => {
      setFriendIds(friends.map((f) => f.id));
      setCloseFriendIds(new Set(friends.filter((f) => f.isCloseFriend).map((f) => f.id)));
    });
    seedInitialStoriesIfEmpty(currentUser.uid, profile?.name || 'FACELOOK Member');
    return () => unsubFriends();
  }, [currentUser, profile]);

  const friendIdsKey = [...friendIds].sort().join(',');

  useEffect(() => {
    if (!currentUser) {
      setStories([]);
      return;
    }
    const friendsList = friendIdsKey ? friendIdsKey.split(',').filter(Boolean) : [];
    const unsub = subscribeStories(setStories, {
      viewerUid: currentUser.uid,
      friendIds: friendsList
    });
    return () => unsub();
  }, [currentUser, friendIdsKey]);

  const activeStory = activeStoryIndex !== null ? stories[activeStoryIndex] : null;

  return (
    <>
      <div className="flex gap-2 sm:gap-2.5 overflow-x-auto pb-3 scrollbar-none pt-1">
        {/* Create Story Card */}
        <div 
          onClick={onOpenCreateStory}
          className="relative w-28 sm:w-32 h-44 sm:h-48 rounded-xl overflow-hidden shadow-xs cursor-pointer group bg-white dark:bg-[#242526] border border-gray-200 dark:border-[#393a3b] shrink-0 flex flex-col justify-between"
        >
          <div className="h-32 sm:h-36 overflow-hidden">
            <img 
              src={profile?.avatarUrl || currentUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`} 
              alt="You" 
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
          
          <div className="absolute top-[112px] sm:top-[128px] left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#1877f2] border-4 border-white dark:border-[#242526] flex items-center justify-center text-white shadow-md">
            <Plus className="w-4 h-4 stroke-[3]" />
          </div>

          <div className="pb-2 text-center text-xs font-semibold text-gray-800 dark:text-gray-200">
            Create story
          </div>
        </div>

        {/* Stories List (Close Friends prioritized) */}
        {[...stories]
          .sort((a, b) => {
            const aClose = closeFriendIds.has(a.authorId) || (a.privacy === 'only_me' && (a.allowedViewerIds?.length || 0) > 1) ? 1 : 0;
            const bClose = closeFriendIds.has(b.authorId) || (b.privacy === 'only_me' && (b.allowedViewerIds?.length || 0) > 1) ? 1 : 0;
            return bClose - aClose;
          })
          .map((story) => {
            const index = stories.findIndex((s) => s.id === story.id);
            const isClose =
              closeFriendIds.has(story.authorId) ||
              (story.privacy === 'only_me' && (story.allowedViewerIds?.length || 0) > 1);
            return (
              <div
                key={story.id}
                onClick={() => setActiveStoryIndex(index)}
                className="relative w-28 sm:w-32 h-44 sm:h-48 rounded-xl overflow-hidden shadow-xs cursor-pointer group shrink-0 border border-gray-200 dark:border-[#393a3b]"
              >
                {story.mediaUrl ? (
                  <img 
                    src={story.mediaUrl} 
                    alt={story.authorName} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className={`w-full h-full bg-gradient-to-br ${story.backgroundGradient || 'from-blue-600 to-indigo-700'} p-3 flex items-center justify-center text-center text-xs font-bold text-white shadow-inner`}>
                    <span className="line-clamp-4">{story.text}</span>
                  </div>
                )}

                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60" />

                {/* Author Avatar Badge */}
                <div className={`absolute top-2.5 left-2.5 w-9 h-9 rounded-full ring-3 overflow-hidden shadow-md ${
                  isClose ? 'ring-emerald-400' : 'ring-[#1877f2]'
                }`}>
                  <img 
                    src={story.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${story.authorId}`} 
                    alt={story.authorName} 
                    className="w-full h-full object-cover"
                  />
                </div>

                {isClose && (
                  <span className="absolute top-2.5 right-2 bg-emerald-500 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-full shadow-xs flex items-center gap-0.5">
                    <Star className="w-2.5 h-2.5 fill-current" />
                  </span>
                )}

                {/* Story Text & Author Name */}
                <div className="absolute bottom-2 left-2 right-2 text-white">
                  <div className="text-xs font-bold truncate drop-shadow-sm">
                    {story.authorName}
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      {/* Story Viewer Modal */}
      {activeStory && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <button 
            onClick={() => setActiveStoryIndex(null)}
            className="absolute top-4 right-4 text-white hover:opacity-80 p-2 rounded-full bg-white/10 z-50"
          >
            <X className="w-6 h-6" />
          </button>

          {/* Navigation Controls */}
          {activeStoryIndex !== null && activeStoryIndex > 0 && (
            <button 
              onClick={() => setActiveStoryIndex(activeStoryIndex - 1)}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white bg-white/10 hover:bg-white/20 p-3 rounded-full hidden sm:block"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}

          {activeStoryIndex !== null && activeStoryIndex < stories.length - 1 && (
            <button 
              onClick={() => setActiveStoryIndex(activeStoryIndex + 1)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-white bg-white/10 hover:bg-white/20 p-3 rounded-full hidden sm:block"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}

          {/* Story Container */}
          <div className="relative w-full max-w-sm h-[80vh] rounded-2xl overflow-hidden shadow-2xl bg-black border border-white/10 flex flex-col justify-between">
            {/* Story Top Bar */}
            <div className="p-4 z-20 space-y-3 bg-gradient-to-b from-black/80 to-transparent">
              {/* Progress Line */}
              <div className="w-full h-1 bg-white/30 rounded-full overflow-hidden">
                <div className="h-full bg-white rounded-full animate-pulse w-full" />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img 
                    src={activeStory.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${activeStory.authorId}`} 
                    alt={activeStory.authorName} 
                    className="w-10 h-10 rounded-full object-cover border-2 border-[#1877f2]"
                  />
                  <div>
                    <div className="font-bold text-sm text-white">{activeStory.authorName}</div>
                    <div className="text-[11px] text-white/70">Active 24h Story</div>
                  </div>
                </div>
                {currentUser?.uid === activeStory.authorId && (
                  <button
                    onClick={async () => {
                      const storyIdToDelete = activeStory.id;
                      setActiveStoryIndex(null);
                      await deleteStory(storyIdToDelete).catch(() => {});
                    }}
                    title="Delete story"
                    className="p-2 rounded-full bg-white/10 hover:bg-red-600/80 text-white transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Story Content */}
            <div className="flex-1 flex items-center justify-center p-6 text-center">
              {activeStory.mediaUrl ? (
                <img 
                  src={activeStory.mediaUrl} 
                  alt="Story" 
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className={`w-full h-full rounded-xl bg-gradient-to-br ${activeStory.backgroundGradient || 'from-blue-600 to-indigo-800'} p-6 flex items-center justify-center text-xl font-bold text-white leading-relaxed`}>
                  {activeStory.text}
                </div>
              )}
            </div>

            {/* Bottom Caption if Photo Story has text */}
            {activeStory.text && activeStory.mediaUrl && (
              <div className="p-4 z-20 bg-gradient-to-t from-black/80 to-transparent text-white text-center font-medium text-sm">
                {activeStory.text}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
