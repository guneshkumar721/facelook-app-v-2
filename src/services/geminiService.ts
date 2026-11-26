/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TrendingTopicItem } from '../types';
import { auth } from '../lib/firebase';
import { getApiUrl } from '../lib/api';

async function getGeminiHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  } catch {
    // Unauthenticated callers will be rejected cleanly by server-side auth middleware
  }
  return headers;
}

export interface PostAnalysisResult {
  sentiment: string;
  summary: string;
  keyThemes: string[];
  engagementScore: number;
  engagementTips: string[];
  starterQuestion: string;
}

export interface CreatorAdviceResult {
  monetizationRating: string;
  projectedAnnualRevenue: string;
  topGrowthOpportunities: string[];
  contentHookIdeas: string[];
  starsAndSubscribersStrategy: string;
  weeklyPostingSchedule: string;
}

/**
 * Transcribe microphone recorded audio using server-side Gemini 3.5 Transcribe
 */
export async function transcribeAudioWithGemini(audioBlob: Blob): Promise<string> {
  // Convert blob to base64
  const base64Audio = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result as string;
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(audioBlob);
  });

  const headers = await getGeminiHeaders();
  const response = await fetch(getApiUrl('/api/gemini/transcribe'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      audioBase64: base64Audio,
      mimeType: audioBlob.type || 'audio/webm',
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Transcription failed');
  }

  const data = await response.json();
  return data.transcript || '';
}

/**
 * Enhance post content, generate viral hashtags, or adjust tone using Gemini 3.1 Flash Lite / 3.8 Flash
 */
export async function assistPostContent(
  text: string, 
  task: 'enhance' | 'hashtags' | 'tone' | 'generate' | 'ask', 
  options?: { tone?: string; topic?: string }
): Promise<string> {
  const headers = await getGeminiHeaders();
  const response = await fetch(getApiUrl('/api/gemini/assist-content'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text,
      task,
      tone: options?.tone,
      topic: options?.topic,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to generate assistance');
  }

  const data = await response.json();
  return data.result || '';
}

export async function askFaceLookAi(question: string, context?: string): Promise<string> {
  return assistPostContent(question, 'ask', { topic: context });
}

/**
 * Analyze a feed post for sentiment, key themes, audience response, and engagement tips using Gemini 3.8 Flash
 */
export async function analyzePostContent(
  postText: string, 
  authorName?: string, 
  mediaType?: string
): Promise<PostAnalysisResult> {
  const headers = await getGeminiHeaders();
  const response = await fetch(getApiUrl('/api/gemini/analyze-post'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      postText,
      authorName,
      mediaType,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to analyze post');
  }

  const data = await response.json();
  return data.analysis;
}

/**
 * Fetch smart quick replies for Messenger chat using Gemini 3.1 Flash Lite
 */
export async function getSmartReplies(lastMessage: string, friendName?: string): Promise<string[]> {
  try {
    const headers = await getGeminiHeaders();
    const response = await fetch(getApiUrl('/api/gemini/smart-replies'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        lastMessage,
        friendName,
      }),
    });

    if (!response.ok) return ['Sounds great! 👍', 'Got it!', 'Talk soon!'];
    const data = await response.json();
    return data.replies || ['Sounds great! 👍', 'Got it!', 'Talk soon!'];
  } catch {
    return ['Sounds great! 👍', 'Got it!', 'Talk soon!'];
  }
}

/**
 * Fetch creator monetization and growth strategy advice using Gemini 3.8 Flash / Gemini 4 Argon
 */
export async function getCreatorStrategyAdvice(params: {
  creatorName: string;
  followers: number;
  views: number;
  earnings: number;
  niche?: string;
  deepAudit?: boolean;
}): Promise<CreatorAdviceResult> {
  const headers = await getGeminiHeaders();
  const response = await fetch(getApiUrl('/api/gemini/creator-advice'), {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to load creator advice');
  }

  const data = await response.json();
  return data.advice;
}

/**
 * Fetch AI-analyzed trending topics based on recent public feed activity using Gemini 3.8 Flash
 */
export async function fetchTrendingTopics(
  recentPosts?: Array<{ id?: string; content?: string }>,
  refresh: boolean = false
): Promise<TrendingTopicItem[]> {
  const headers = await getGeminiHeaders();
  const response = await fetch(getApiUrl('/api/gemini/trending-topics'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      posts: recentPosts,
      refresh
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to fetch trending topics');
  }

  const data = await response.json();
  return data.topics || [];
}

export interface AiGeneratedAssetResult {
  prompt: string;
  model?: string;
  actualAiGenerated?: boolean;
  fallbackUsed?: boolean;
  notice?: string;
  storageProvider?: string;
}

/**
 * AI Studio: Generate High-Resolution Image using available Gemini/Imagen models on server
 */
export async function generateAiStudioImage(
  prompt: string, 
  style: 'photorealistic' | 'anime' | '3d' | 'cyberpunk' = 'photorealistic',
  aspectRatio: '1:1' | '16:9' | '9:16' = '1:1'
): Promise<AiGeneratedAssetResult & { imageUrl: string }> {
  const headers = await getGeminiHeaders();
  const response = await fetch(getApiUrl('/api/gemini/generate-image'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ prompt, style, aspectRatio }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'AI image generation failed');
  }

  const data = await response.json();
  return {
    imageUrl: data.imageUrl,
    prompt: data.prompt,
    model: data.model,
    actualAiGenerated: Boolean(data.actualAiGenerated),
    fallbackUsed: Boolean(data.fallbackUsed),
    notice: data.notice,
    storageProvider: data.storageProvider,
  };
}

/**
 * AI Studio: Generate Social Sticker using available Gemini/Imagen models on server
 */
export async function generateAiSticker(
  prompt: string, 
  mood: string = 'happy'
): Promise<AiGeneratedAssetResult & { stickerUrl: string }> {
  const headers = await getGeminiHeaders();
  const response = await fetch(getApiUrl('/api/gemini/generate-sticker'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ prompt, mood }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'AI sticker generation failed');
  }

  const data = await response.json();
  return {
    stickerUrl: data.stickerUrl,
    prompt: data.prompt,
    model: data.model,
    actualAiGenerated: Boolean(data.actualAiGenerated),
    fallbackUsed: Boolean(data.fallbackUsed),
    notice: data.notice,
    storageProvider: data.storageProvider,
  };
}

