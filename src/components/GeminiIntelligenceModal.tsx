/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  X, 
  Sparkles, 
  Mic, 
  PenTool, 
  BarChart3, 
  TrendingUp, 
  Copy, 
  Check, 
  Send,
  Zap,
  Flame,
  ArrowRight,
  Bot
} from 'lucide-react';
import { 
  assistPostContent, 
  analyzePostContent, 
  getCreatorStrategyAdvice,
  askFaceLookAi,
  PostAnalysisResult,
  CreatorAdviceResult
} from '../services/geminiService';
import { AudioTranscriberModal } from './AudioTranscriberModal';

interface GeminiIntelligenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyPostText?: (text: string) => void;
  initialTab?: 'ask' | 'transcribe' | 'compose' | 'analyze' | 'strategy';
  initialAskPrompt?: string;
}

export const GeminiIntelligenceModal: React.FC<GeminiIntelligenceModalProps> = ({
  isOpen,
  onClose,
  onApplyPostText,
  initialTab = 'compose',
  initialAskPrompt = ''
}) => {
  const [activeTab, setActiveTab] = useState<'ask' | 'transcribe' | 'compose' | 'analyze' | 'strategy'>(initialTab);

  // Audio Transcriber
  const [showMicModal, setShowMicModal] = useState(false);

  // Compose State
  const [composeTopic, setComposeTopic] = useState('');
  const [composeTone, setComposeTone] = useState<'engaging' | 'casual' | 'professional' | 'funny' | 'inspiring'>('engaging');
  const [generatedDraft, setGeneratedDraft] = useState('');
  const [composing, setComposing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Analyze State
  const [analyzeInput, setAnalyzeInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<PostAnalysisResult | null>(null);

  // Strategy State
  const [creatorNiche, setCreatorNiche] = useState('Tech, Entertainment & Lifestyle');
  const [followerCount, setFollowerCount] = useState(2500);
  const [viewsCount, setViewsCount] = useState(65000);
  const [deepAudit, setDeepAudit] = useState(true);
  const [loadingStrategy, setLoadingStrategy] = useState(false);
  const [strategyResult, setStrategyResult] = useState<CreatorAdviceResult | null>(null);

  // Ask FaceLook AI State
  const [askQuestion, setAskQuestion] = useState('');
  const [askingAi, setAskingAi] = useState(false);
  const [askHistory, setAskHistory] = useState<Array<{ q: string; a: string }>>([]);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      if (initialAskPrompt && initialAskPrompt.trim()) {
        setAskQuestion(initialAskPrompt.trim());
      }
    }
  }, [isOpen, initialTab, initialAskPrompt]);

  if (!isOpen) return null;

  const handleAskAi = async (customPrompt?: string) => {
    const promptToAsk = (customPrompt ?? askQuestion).trim();
    if (!promptToAsk || askingAi) return;
    setAskingAi(true);
    setErrorMessage(null);
    try {
      const answer = await askFaceLookAi(promptToAsk);
      setAskHistory((prev) => [{ q: promptToAsk, a: answer }, ...prev]);
      if (!customPrompt) setAskQuestion('');
    } catch (e: any) {
      setErrorMessage(e?.message || 'FaceLook AI could not answer right now');
    } finally {
      setAskingAi(false);
    }
  };

  const handleGeneratePost = async (task: 'generate' | 'enhance' | 'hashtags' | 'tone') => {
    if (!composeTopic.trim()) return;
    setComposing(true);
    setErrorMessage(null);
    try {
      const res = await assistPostContent(composeTopic, task, {
        tone: composeTone,
        topic: composeTopic
      });
      setGeneratedDraft(res);
    } catch (e: any) {
      setErrorMessage(e?.message || 'Gemini generation failed');
    } finally {
      setComposing(false);
    }
  };

  const handleAnalyzePost = async () => {
    if (!analyzeInput.trim()) return;
    setAnalyzing(true);
    setErrorMessage(null);
    try {
      const res = await analyzePostContent(analyzeInput);
      setAnalysisResult(res);
    } catch (e: any) {
      setErrorMessage(e?.message || 'Gemini analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateStrategy = async () => {
    setLoadingStrategy(true);
    setErrorMessage(null);
    try {
      const res = await getCreatorStrategyAdvice({
        creatorName: 'FACELOOK Creator',
        followers: followerCount,
        views: viewsCount,
        earnings: Math.round(viewsCount * 0.008),
        niche: creatorNiche,
        deepAudit
      });
      setStrategyResult(res);
    } catch (e: any) {
      setErrorMessage(e?.message || 'Gemini strategy generation failed');
    } finally {
      setLoadingStrategy(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
        <div className="bg-white dark:bg-[#242526] w-full max-w-2xl rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="p-4 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white shadow-inner">
                <Sparkles className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  Gemini Intelligence Studio
                  <span className="text-[10px] bg-white/30 text-white px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                    AI Powered
                  </span>
                </h2>
                <p className="text-xs text-blue-100">
                  Multimodal intelligence with gemini-3.5-transcribe, gemini-3.8-flash & gemini-4-argon
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tab Navigation */}
          <div className="flex border-b border-gray-200 dark:border-[#393a3b] bg-gray-50 dark:bg-[#18191a] px-3 pt-2 gap-1 overflow-x-auto text-xs font-semibold">
            <button
              onClick={() => setActiveTab('ask')}
              className={`px-3.5 py-2.5 rounded-t-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'ask'
                  ? 'bg-white dark:bg-[#242526] text-[#1877f2] font-bold border-t-2 border-t-[#1877f2]'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <Bot className="w-4 h-4 text-indigo-500" />
              <span>Ask FaceLook AI</span>
              <span className="text-[9px] bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 px-1 py-0.2 rounded font-mono">Instant</span>
            </button>

            <button
              onClick={() => setActiveTab('compose')}
              className={`px-3.5 py-2.5 rounded-t-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'compose'
                  ? 'bg-white dark:bg-[#242526] text-[#1877f2] font-bold border-t-2 border-t-[#1877f2]'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <PenTool className="w-4 h-4" />
              <span>Smart Composer</span>
              <span className="text-[9px] bg-blue-100 dark:bg-blue-900/40 text-[#1877f2] px-1 py-0.2 rounded font-mono">3.1 / 3.8</span>
            </button>

            <button
              onClick={() => setActiveTab('transcribe')}
              className={`px-3.5 py-2.5 rounded-t-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'transcribe'
                  ? 'bg-white dark:bg-[#242526] text-[#1877f2] font-bold border-t-2 border-t-[#1877f2]'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <Mic className="w-4 h-4 text-red-500" />
              <span>Voice Transcribe</span>
              <span className="text-[9px] bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-300 px-1 py-0.2 rounded font-mono">3.5</span>
            </button>

            <button
              onClick={() => setActiveTab('analyze')}
              className={`px-3.5 py-2.5 rounded-t-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'analyze'
                  ? 'bg-white dark:bg-[#242526] text-[#1877f2] font-bold border-t-2 border-t-[#1877f2]'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-4 h-4 text-emerald-500" />
              <span>Post Insights</span>
              <span className="text-[9px] bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300 px-1 py-0.2 rounded font-mono">3.8</span>
            </button>

            <button
              onClick={() => setActiveTab('strategy')}
              className={`px-3.5 py-2.5 rounded-t-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'strategy'
                  ? 'bg-white dark:bg-[#242526] text-[#1877f2] font-bold border-t-2 border-t-[#1877f2]'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <TrendingUp className="w-4 h-4 text-amber-500" />
              <span>Creator Monetization</span>
              <span className="text-[9px] bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300 px-1 py-0.2 rounded font-mono">4-Argon</span>
            </button>
          </div>

          {/* Content Body */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            {errorMessage && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-xl text-xs flex justify-between items-center">
                <span>{errorMessage}</span>
                <button onClick={() => setErrorMessage(null)} className="font-bold ml-2 text-xs">Dismiss</button>
              </div>
            )}

            {/* TAB 0: ASK FACELOOK AI */}
            {activeTab === 'ask' && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-indigo-950/30 dark:to-blue-950/30 border border-indigo-200/70 dark:border-indigo-900/60">
                  <div className="flex items-center gap-2 font-bold text-xs text-indigo-900 dark:text-indigo-200 mb-1">
                    <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Ask FaceLook AI anything &mdash; get instant answers</span>
                  </div>
                  <p className="text-[11px] text-gray-600 dark:text-gray-300">
                    Ask about hobbies, thrift finds, local ideas, recipes, coding tips, or Reel hooks.
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAskAi();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={askQuestion}
                    onChange={(e) => setAskQuestion(e.target.value)}
                    placeholder="Ask anything... e.g. Best weekend thrift spots or Reel hook ideas"
                    className="flex-1 p-3 bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
                  />
                  <button
                    type="submit"
                    disabled={askingAi || !askQuestion.trim()}
                    className="px-4 py-3 bg-gradient-to-r from-[#1877f2] to-indigo-600 hover:opacity-95 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span>{askingAi ? 'Thinking...' : 'Ask'}</span>
                  </button>
                </form>

                {/* Starter Prompts */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Best thrift shopping tips for vintage tech',
                    '3 quick Reels ideas for food creators',
                    'How to take better outdoor portrait photos',
                    'Healthy 15-minute dinner ideas'
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => {
                        setAskQuestion(prompt);
                        handleAskAi(prompt);
                      }}
                      className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-[#3a3b3c] hover:bg-blue-50 dark:hover:bg-blue-950/40 text-[11px] font-semibold text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 cursor-pointer transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                {askingAi && (
                  <div className="p-5 bg-indigo-50/60 dark:bg-indigo-950/20 rounded-xl border border-indigo-200 dark:border-indigo-900 flex items-center justify-center gap-3">
                    <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                      Getting your instant answer...
                    </span>
                  </div>
                )}

                {askHistory.length > 0 && (
                  <div className="space-y-3">
                    {askHistory.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-4 bg-gray-50 dark:bg-[#18191a] rounded-xl border border-gray-200 dark:border-gray-700 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-extrabold text-[#1877f2]">
                            Q: {item.q}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(item.a)}
                            className="text-gray-500 hover:text-[#1877f2] text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>Copy</span>
                          </button>
                        </div>
                        <div className="text-xs sm:text-sm text-gray-800 dark:text-gray-100 whitespace-pre-wrap bg-white dark:bg-[#242526] p-3 rounded-lg border border-gray-200 dark:border-gray-800 leading-relaxed">
                          {item.a}
                        </div>
                        {onApplyPostText && (
                          <button
                            type="button"
                            onClick={() => {
                              onApplyPostText(item.a);
                              onClose();
                            }}
                            className="w-full py-2 bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <span>Share Answer as Post</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 1: SMART COMPOSER */}
            {activeTab === 'compose' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                    What would you like to write about?
                  </label>
                  <textarea
                    value={composeTopic}
                    onChange={(e) => setComposeTopic(e.target.value)}
                    rows={3}
                    className="w-full p-3 bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
                    placeholder="E.g., An exciting update about my new tech setup, travel adventure, or helpful tips for creators..."
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">Tone:</span>
                  {(['engaging', 'casual', 'professional', 'funny', 'inspiring'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setComposeTone(t)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-all cursor-pointer ${
                        composeTone === t
                          ? 'bg-[#1877f2] text-white shadow-xs'
                          : 'bg-gray-100 dark:bg-[#3a3b3c] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#4e4f50]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleGeneratePost('generate')}
                    disabled={composing || !composeTopic.trim()}
                    className="py-2.5 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Draft</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleGeneratePost('enhance')}
                    disabled={composing || !composeTopic.trim()}
                    className="py-2.5 px-3 bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] dark:hover:bg-[#4e4f50] text-gray-800 dark:text-gray-200 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    <span>Polish & Format</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleGeneratePost('hashtags')}
                    disabled={composing || !composeTopic.trim()}
                    className="py-2.5 px-3 bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] dark:hover:bg-[#4e4f50] text-gray-800 dark:text-gray-200 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Flame className="w-3.5 h-3.5 text-rose-500" />
                    <span>Viral Hashtags</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleGeneratePost('tone')}
                    disabled={composing || !composeTopic.trim()}
                    className="py-2.5 px-3 bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] dark:hover:bg-[#4e4f50] text-gray-800 dark:text-gray-200 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <PenTool className="w-3.5 h-3.5 text-purple-500" />
                    <span>Apply Tone</span>
                  </button>
                </div>

                {/* Generated Output */}
                {composing && (
                  <div className="p-6 bg-blue-50/60 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-900 flex items-center justify-center gap-3">
                    <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-semibold text-blue-800 dark:text-blue-200">
                      Gemini is generating your content...
                    </span>
                  </div>
                )}

                {generatedDraft && !composing && (
                  <div className="p-4 bg-gray-50 dark:bg-[#18191a] rounded-xl border border-gray-200 dark:border-gray-700 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                        <Check className="w-4 h-4 text-emerald-500" />
                        AI Generated Result
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(generatedDraft)}
                        className="text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    <div className="text-sm text-gray-800 dark:text-gray-100 whitespace-pre-wrap bg-white dark:bg-[#242526] p-3 rounded-lg border border-gray-200 dark:border-gray-800">
                      {generatedDraft}
                    </div>

                    {onApplyPostText && (
                      <button
                        type="button"
                        onClick={() => {
                          onApplyPostText(generatedDraft);
                          onClose();
                        }}
                        className="w-full py-2 bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <span>Use This in Post Composer</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: VOICE TRANSCRIBE */}
            {activeTab === 'transcribe' && (
              <div className="space-y-4 text-center py-6">
                <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 mx-auto flex items-center justify-center shadow-inner">
                  <Mic className="w-8 h-8" />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <h3 className="font-bold text-base text-gray-900 dark:text-white">
                    Speech-to-Text Transcription with Gemini
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Use model <code className="bg-gray-100 dark:bg-[#3a3b3c] px-1 py-0.5 rounded font-mono font-bold text-red-600">gemini-3.5-transcribe</code> to convert your spoken words or voice recordings into accurate verbatim post text.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowMicModal(true)}
                    className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-sm rounded-xl transition-all shadow-md hover:scale-105 active:scale-95 cursor-pointer inline-flex items-center gap-2"
                  >
                    <Mic className="w-5 h-5" />
                    <span>Open Microphone Transcriber</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: POST CONTENT INSIGHTS */}
            {activeTab === 'analyze' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                    Paste any post to analyze sentiment, key themes & virality potential
                  </label>
                  <textarea
                    value={analyzeInput}
                    onChange={(e) => setAnalyzeInput(e.target.value)}
                    rows={3}
                    className="w-full p-3 bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                    placeholder="Enter post text to analyze with Gemini 3.8 Flash..."
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAnalyzePost}
                  disabled={analyzing || !analyzeInput.trim()}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>{analyzing ? 'Analyzing with Gemini 3.8...' : 'Run Content Intelligence Analysis'}</span>
                </button>

                {analysisResult && (
                  <div className="p-4 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-900 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-500 dark:text-gray-400">Tone:</span>
                        <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200">
                          {analysisResult.sentiment}
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                        Engagement Score: {analysisResult.engagementScore}/100
                      </div>
                    </div>

                    <div>
                      <p className="text-xs text-gray-700 dark:text-gray-300 font-medium">
                        {analysisResult.summary}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {analysisResult.keyThemes?.map((theme, i) => (
                        <span key={i} className="text-[11px] bg-white dark:bg-[#242526] px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-900 font-semibold text-emerald-700 dark:text-emerald-300">
                          #{theme}
                        </span>
                      ))}
                    </div>

                    {analysisResult.engagementTips && (
                      <div className="bg-white dark:bg-[#242526] p-3 rounded-lg border border-gray-200 dark:border-gray-800 space-y-1">
                        <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">
                          Recommendations to boost comments:
                        </span>
                        <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-0.5 list-disc list-inside">
                          {analysisResult.engagementTips.map((tip, idx) => (
                            <li key={idx}>{tip}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: CREATOR MONETIZATION & GROWTH STRATEGY */}
            {activeTab === 'strategy' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Content Niche
                    </label>
                    <input
                      type="text"
                      value={creatorNiche}
                      onChange={(e) => setCreatorNiche(e.target.value)}
                      className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-medium text-gray-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Monthly Views
                    </label>
                    <input
                      type="number"
                      value={viewsCount}
                      onChange={(e) => setViewsCount(Number(e.target.value))}
                      className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-medium text-gray-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 bg-amber-50/50 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-900">
                  <div>
                    <span className="text-xs font-bold text-gray-900 dark:text-white block">
                      Use Complex Deep Audit Model (gemini-4-argon)
                    </span>
                    <span className="text-[11px] text-gray-500 dark:text-gray-400">
                      Performs 90-day viral trajectory & monetization breakdown
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={deepAudit}
                    onChange={(e) => setDeepAudit(e.target.checked)}
                    className="w-4 h-4 text-amber-600 rounded cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleGenerateStrategy}
                  disabled={loadingStrategy}
                  className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <TrendingUp className="w-4 h-4" />
                  <span>{loadingStrategy ? 'Generating Strategy...' : 'Generate 90-Day Creator Roadmap'}</span>
                </button>

                {strategyResult && (
                  <div className="p-4 bg-white dark:bg-[#18191a] rounded-xl border border-amber-200 dark:border-amber-900 space-y-3.5">
                    <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 pb-2">
                      <div>
                        <span className="text-[11px] text-gray-500 uppercase tracking-wider block font-semibold">
                          Monetization Tier
                        </span>
                        <span className="text-base font-extrabold text-amber-600 dark:text-amber-400">
                          {strategyResult.monetizationRating}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] text-gray-500 uppercase tracking-wider block font-semibold">
                          Projected Annual Potential
                        </span>
                        <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                          {strategyResult.projectedAnnualRevenue}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block">
                        Top Growth Opportunities
                      </span>
                      <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-1 list-disc list-inside">
                        {strategyResult.topGrowthOpportunities?.map((opp, idx) => (
                          <li key={idx}>{opp}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block">
                        Viral Video Hook Ideas
                      </span>
                      <div className="space-y-1">
                        {strategyResult.contentHookIdeas?.map((hook, idx) => (
                          <div key={idx} className="p-2 bg-gray-50 dark:bg-[#242526] rounded-lg text-xs font-medium text-gray-800 dark:text-gray-200 italic border border-gray-100 dark:border-gray-800">
                            "{hook}"
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Microphone Voice Transcriber Modal */}
      <AudioTranscriberModal
        isOpen={showMicModal}
        onClose={() => setShowMicModal(false)}
        onApplyTranscript={(text) => {
          setShowMicModal(false);
          if (onApplyPostText) {
            onApplyPostText(text);
            onClose();
          } else {
            setComposeTopic(text);
            setActiveTab('compose');
          }
        }}
      />
    </>
  );
};
