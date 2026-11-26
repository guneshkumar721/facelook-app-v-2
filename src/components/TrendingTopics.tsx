import React, { useState, useEffect, useCallback } from 'react';
import { 
  TrendingUp, 
  Sparkles, 
  RotateCw, 
  Flame, 
  Hash, 
  ChevronRight, 
  ChevronDown, 
  ChevronUp,
  MessageSquare,
  Check
} from 'lucide-react';
import { TrendingTopicItem, PostItem } from '../types';
import { fetchTrendingTopics } from '../services/geminiService';
import { subscribeFeedPosts } from '../services/postsService';
import { useAuth } from '../context/AuthContext';

interface TrendingTopicsProps {
  onSelectTopic?: (topic: string) => void;
  className?: string;
}

export const TrendingTopics: React.FC<TrendingTopicsProps> = ({ 
  onSelectTopic, 
  className = '' 
}) => {
  const { currentUser } = useAuth();
  const [topics, setTopics] = useState<TrendingTopicItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [recentPosts, setRecentPosts] = useState<PostItem[]>([]);
  const [expanded, setExpanded] = useState<boolean>(false);
  const [copiedTopic, setCopiedTopic] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Subscribe to real-time feed posts for live activity sampling
  useEffect(() => {
    if (!currentUser) {
      setRecentPosts([]);
      return;
    }
    const unsubscribe = subscribeFeedPosts((posts) => {
      setRecentPosts(posts.slice(0, 20));
    }, 20, { viewerUid: currentUser.uid });

    return () => unsubscribe();
  }, [currentUser]);

  const loadTrends = useCallback(async (isManualRefresh: boolean = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      // Pass recent post text samples to Gemini analyzer
      const postSamples = recentPosts.map(p => ({
        id: p.id,
        content: p.content
      }));

      const results = await fetchTrendingTopics(postSamples, isManualRefresh);
      if (results && results.length > 0) {
        setTopics(results);
      }
    } catch (err: any) {
      console.warn('Failed to load trending topics:', err);
      setError('Unable to analyze current trends. Click retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [recentPosts]);

  // Initial load once recent posts are available or after brief timeout
  useEffect(() => {
    loadTrends(false);
  }, [loadTrends]);

  const handleTopicClick = (topicName: string) => {
    if (onSelectTopic) {
      onSelectTopic(topicName);
    } else {
      // Copy hashtag/topic to clipboard as a helpful fallback
      navigator.clipboard.writeText(topicName).then(() => {
        setCopiedTopic(topicName);
        setTimeout(() => setCopiedTopic(null), 2000);
      }).catch(() => {});
    }
  };

  const displayedTopics = expanded ? topics : topics.slice(0, 4);

  return (
    <div className={`bg-white dark:bg-[#242526] rounded-2xl p-3 border border-gray-200/80 dark:border-[#393a3b] shadow-xs text-gray-900 dark:text-gray-100 transition-all ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-[#393a3b]">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-linear-to-tr from-amber-500/20 to-orange-500/20 flex items-center justify-center text-orange-500">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-bold text-xs tracking-tight">Trending Topics</h3>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/50 dark:border-blue-800/40">
                <Sparkles className="w-2.5 h-2.5" />
                Gemini
              </span>
            </div>
            <p className="text-[10px] text-gray-500 dark:text-gray-400">Live feed activity</p>
          </div>
        </div>

        <button
          onClick={() => loadTrends(true)}
          disabled={loading || refreshing}
          title="Refresh trends with Gemini"
          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] transition-colors disabled:opacity-40 cursor-pointer"
        >
          <RotateCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#1877f2]' : ''}`} />
        </button>
      </div>

      {/* Content */}
      <div className="mt-2.5 space-y-1">
        {loading && topics.length === 0 ? (
          // Skeleton loading state
          <div className="space-y-2 py-1 animate-pulse">
            {[1, 2, 3].map((n) => (
              <div key={n} className="p-2 rounded-xl bg-gray-50 dark:bg-[#2c2d2e] space-y-1.5">
                <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full w-20" />
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-full w-36" />
                <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full w-28" />
              </div>
            ))}
          </div>
        ) : error && topics.length === 0 ? (
          // Error state
          <div className="py-4 text-center space-y-2">
            <p className="text-[11px] text-gray-500 dark:text-gray-400">{error}</p>
            <button
              onClick={() => loadTrends(true)}
              className="text-[11px] font-semibold text-[#1877f2] hover:underline"
            >
              Retry
            </button>
          </div>
        ) : topics.length === 0 ? (
          <div className="py-4 text-center text-gray-400 text-[11px]">
            No trending topics identified yet.
          </div>
        ) : (
          displayedTopics.map((item, idx) => {
            const isCopied = copiedTopic === item.topic;
            return (
              <div
                key={item.id || idx}
                onClick={() => handleTopicClick(item.topic)}
                className="group relative p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-[#303133] transition-all cursor-pointer border border-transparent hover:border-gray-200/50 dark:hover:border-gray-700/50"
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0 flex-1">
                    {/* Category & Rank */}
                    <div className="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-gray-400 mb-0.5">
                      <span className="font-semibold text-gray-400">#{idx + 1}</span>
                      <span>&bull;</span>
                      <span className="truncate">{item.category}</span>
                      {item.isHot && (
                        <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-bold text-[9px]">
                          <Flame className="w-2.5 h-2.5 fill-rose-500 text-rose-500" />
                          Hot
                        </span>
                      )}
                    </div>

                    {/* Topic Name */}
                    <div className="font-bold text-xs text-gray-900 dark:text-white group-hover:text-[#1877f2] transition-colors truncate flex items-center gap-1">
                      {item.topic.startsWith('#') ? (
                        <Hash className="w-3 h-3 text-[#1877f2] shrink-0" />
                      ) : null}
                      <span className="truncate">{item.topic.replace(/^#/, '')}</span>
                    </div>

                    {/* Summary */}
                    {item.summary && (
                      <p className="text-[10px] text-gray-500 dark:text-gray-400 line-clamp-1 mt-0.5">
                        {item.summary}
                      </p>
                    )}

                    {/* Post Count */}
                    <div className="flex items-center gap-1 text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
                      <MessageSquare className="w-2.5 h-2.5" />
                      <span>{item.postCount}</span>
                    </div>
                  </div>

                  {/* Action status / arrow */}
                  <div className="shrink-0 pt-1 text-gray-400 group-hover:text-[#1877f2] transition-colors">
                    {isCopied ? (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                        <Check className="w-3 h-3" />
                      </span>
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Show More / Show Less Toggle */}
      {topics.length > 4 && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full mt-2 pt-2 border-t border-gray-100 dark:border-[#393a3b] text-center text-[11px] font-semibold text-[#1877f2] hover:text-[#166fe5] flex items-center justify-center gap-1 cursor-pointer transition-colors"
        >
          <span>{expanded ? 'Show Less' : `Show More (${topics.length - 4} more)`}</span>
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      )}
    </div>
  );
};
