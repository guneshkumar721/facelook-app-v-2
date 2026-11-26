import React, { useState } from 'react';
import { 
  X, 
  Sparkles, 
  Wand2, 
  Image as ImageIcon, 
  Sticker, 
  Download, 
  Send, 
  Loader2, 
  Check, 
  AlertTriangle
} from 'lucide-react';
import { generateAiStudioImage, generateAiSticker } from '../services/geminiService';

interface AiStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUseInPost?: (imageUrl: string, promptText: string) => void;
}

export const AiStudioModal: React.FC<AiStudioModalProps> = ({
  isOpen,
  onClose,
  onUseInPost
}) => {
  const [mode, setMode] = useState<'image' | 'sticker'>('image');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<'photorealistic' | 'anime' | '3d' | 'cyberpunk'>('photorealistic');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16'>('1:1');
  const [stickerMood, setStickerMood] = useState('happy');
  const [loading, setLoading] = useState(false);
  const [generatedResult, setGeneratedResult] = useState<{
    url: string;
    prompt: string;
    model?: string;
    actualAiGenerated?: boolean;
    fallbackUsed?: boolean;
    notice?: string;
    storageProvider?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setLoading(true);
    setError(null);

    try {
      if (mode === 'image') {
        const res = await generateAiStudioImage(prompt.trim(), style, aspectRatio);
        setGeneratedResult({
          url: res.imageUrl,
          prompt: res.prompt,
          model: res.model,
          actualAiGenerated: res.actualAiGenerated,
          fallbackUsed: res.fallbackUsed,
          notice: res.notice,
          storageProvider: res.storageProvider,
        });
      } else {
        const res = await generateAiSticker(prompt.trim(), stickerMood);
        setGeneratedResult({
          url: res.stickerUrl,
          prompt: res.prompt,
          model: res.model,
          actualAiGenerated: res.actualAiGenerated,
          fallbackUsed: res.fallbackUsed,
          notice: res.notice,
          storageProvider: res.storageProvider,
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to generate visual asset. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!generatedResult) return;
    const extMatch = generatedResult.url.match(/\.(svg|png|jpg|jpeg|webp)(\?|$)/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : (mode === 'image' ? 'png' : 'png');
    const a = document.createElement('a');
    a.href = generatedResult.url;
    a.download = mode === 'image' ? `facelook-artwork.${ext}` : `facelook-sticker.${ext}`;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white dark:bg-[#242526] w-full max-w-2xl rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-xs">
              <Sparkles className="w-5 h-5 text-yellow-300" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">FaceLook AI Studio</h2>
              <p className="text-xs text-blue-100">Gemini &amp; Imagen Studio &bull; Artwork &bull; Social Stickers</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="p-3 bg-gray-50 dark:bg-[#18191a] border-b border-gray-200 dark:border-[#393a3b] flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setMode('image'); setGeneratedResult(null); }}
            className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
              mode === 'image' 
                ? 'bg-blue-600 text-white shadow-sm' 
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-[#2d2e2f]'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>AI Artwork Generator</span>
          </button>
          <button
            type="button"
            onClick={() => { setMode('sticker'); setGeneratedResult(null); }}
            className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
              mode === 'sticker' 
                ? 'bg-purple-600 text-white shadow-sm' 
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-[#2d2e2f]'
            }`}
          >
            <Sticker className="w-4 h-4" />
            <span>AI Social Sticker Creator</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm text-gray-800 dark:text-gray-200">
          <form onSubmit={handleGenerate} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                {mode === 'image' ? 'Describe the image you want to create' : 'Describe your custom sticker'}
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  mode === 'image' 
                    ? 'e.g., A cybernetic samurai standing on a neon rooftop overlooking Tokyo at twilight...' 
                    : 'e.g., A cute cat wearing astronaut helmet giving a thumbs up...'
                }
                rows={3}
                className="w-full p-3 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>

            {mode === 'image' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Visual Style
                  </label>
                  <select
                    value={style}
                    onChange={(e: any) => setStyle(e.target.value)}
                    className="w-full p-2 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-lg text-xs"
                  >
                    <option value="photorealistic">Photorealistic High Detail</option>
                    <option value="3d">3D Digital Render (Pixar / Clay)</option>
                    <option value="anime">Anime & Manga Art</option>
                    <option value="cyberpunk">Futuristic Cyberpunk</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Aspect Ratio
                  </label>
                  <select
                    value={aspectRatio}
                    onChange={(e: any) => setAspectRatio(e.target.value)}
                    className="w-full p-2 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-lg text-xs"
                  >
                    <option value="1:1">Square 1:1 (Feed Post)</option>
                    <option value="16:9">Widescreen 16:9 (Cover / Desktop)</option>
                    <option value="9:16">Vertical 9:16 (Story / Reel)</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                  Sticker Emotion / Expression
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {['happy', 'celebrating', 'cool', 'surprised', 'crying', 'loving'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setStickerMood(m)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                        stickerMood === m 
                          ? 'bg-purple-600 text-white' 
                          : 'bg-gray-100 dark:bg-[#2d2e2f] text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-bold rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Synthesizing with AI Studio...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>Generate {mode === 'image' ? 'Artwork' : 'Sticker'}</span>
                </>
              )}
            </button>
          </form>

          {/* Result Preview */}
          {generatedResult && (
            <div className="bg-gray-50 dark:bg-[#18191a] p-4 rounded-2xl border border-gray-200 dark:border-gray-800 space-y-4">
              <div className="flex items-center justify-between gap-2">
                {generatedResult.actualAiGenerated && !generatedResult.fallbackUsed ? (
                  <span className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-emerald-500" />
                    Generated AI Asset
                  </span>
                ) : (
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    Fallback Placeholder (Not AI-Generated)
                  </span>
                )}
                <span className="text-[10px] text-gray-500 font-mono">
                  {generatedResult.model || 'unknown'}
                </span>
              </div>

              {generatedResult.notice && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
                  {generatedResult.notice}
                </div>
              )}

              <div className="flex justify-center bg-black/10 dark:bg-black/30 rounded-xl p-2 overflow-hidden">
                <img
                  src={generatedResult.url}
                  alt={generatedResult.prompt}
                  className="max-h-72 object-contain rounded-lg shadow-md"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                {onUseInPost && (
                  <button
                    type="button"
                    onClick={() => {
                      onUseInPost(generatedResult.url, generatedResult.prompt);
                      onClose();
                    }}
                    className="flex-1 bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <Send className="w-4 h-4" />
                    <span>Share as Post</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownload}
                  className="bg-gray-200 dark:bg-[#2d2e2f] hover:bg-gray-300 text-gray-800 dark:text-gray-200 font-bold py-2.5 px-4 rounded-xl text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
