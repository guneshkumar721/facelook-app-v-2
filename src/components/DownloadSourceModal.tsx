import React, { useState } from 'react';
import { 
  X, 
  Download, 
  FolderArchive, 
  Copy, 
  Check, 
  ExternalLink, 
  Terminal, 
  Smartphone,
  ShieldCheck,
  FileCheck
} from 'lucide-react';
import { downloadSourceZip } from '../lib/downloadHelper';

interface DownloadSourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAndroidModal?: () => void;
}

export const DownloadSourceModal: React.FC<DownloadSourceModalProps> = ({ 
  isOpen, 
  onClose,
  onOpenAndroidModal 
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string>('Ready to download');
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const directZipUrl = `${origin}/facelook-final-production-source.zip`;
  const standaloneDownloadUrl = `${origin}/download`;
  const curlCommand = `curl -LO "${directZipUrl}"`;

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleStartDownload = async () => {
    setIsProcessing(true);
    setDownloadStatus('Starting download...');
    try {
      const ok = await downloadSourceZip((msg) => setDownloadStatus(msg));
      if (!ok) {
        setDownloadStatus('Triggering direct browser fallback...');
        window.location.href = '/facelook-final-production-source.zip';
      }
    } catch {
      window.location.href = '/facelook-final-production-source.zip';
    } finally {
      setTimeout(() => setIsProcessing(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#242526] w-full max-w-xl rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between bg-gradient-to-r from-emerald-600 to-teal-600 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-xs">
              <FolderArchive className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">Download FaceLook Source Code</h2>
              <p className="text-xs text-emerald-100 font-medium">Final Production Release ZIP &bull; Complete Platform</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 space-y-5 text-sm text-gray-800 dark:text-gray-200">
          {/* Main Action Card */}
          <div className="bg-emerald-50/80 dark:bg-emerald-950/30 rounded-2xl p-5 border border-emerald-200 dark:border-emerald-800/60 space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold uppercase tracking-wider">
                Ready for Download
              </span>
              <span className="text-xs text-gray-500 dark:text-gray-400 font-semibold">164 Files &bull; 15.67 MB</span>
            </div>

            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              Contains the complete verified project: React 19 SPA, Express Live Streaming backend (<code className="text-emerald-700 dark:text-emerald-400 font-mono">server.ts</code>), Capacitor Native Android wrapper (<code className="text-emerald-700 dark:text-emerald-400 font-mono">android/</code>), and Firebase rules.
            </p>

            {/* Big Trigger Button */}
            <button
              onClick={handleStartDownload}
              disabled={isProcessing}
              className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold py-3.5 px-5 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-75"
            >
              <Download className="w-4 h-4" />
              <span>{isProcessing ? 'Downloading...' : 'Click Here to Download ZIP (15.6 MB)'}</span>
            </button>

            {/* Status indicator */}
            <div className="text-[11px] text-center text-gray-500 dark:text-gray-400 font-medium">
              Status: <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{downloadStatus}</span>
            </div>
          </div>

          {/* Iframe Download Fallbacks */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-500" />
              Direct Links (If Iframe Blocks Automatic Download)
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Top-Level Standalone Page */}
              <a
                href="/download"
                target="_top"
                className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-[#1e1f20] hover:bg-gray-100 dark:hover:bg-[#2c2d2e] border border-gray-200 dark:border-gray-800 text-xs font-semibold text-gray-900 dark:text-white transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-blue-500" />
                  <span>Open Download Page</span>
                </div>
                <span className="text-[10px] text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-200">New Tab</span>
              </a>

              {/* Direct Anchor Download */}
              <a
                href="/facelook-final-production-source.zip"
                download="facelook-final-production-source.zip"
                target="_top"
                className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-[#1e1f20] hover:bg-gray-100 dark:hover:bg-[#2c2d2e] border border-gray-200 dark:border-gray-800 text-xs font-semibold text-gray-900 dark:text-white transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <FileCheck className="w-4 h-4 text-emerald-500" />
                  <span>Direct File Link</span>
                </div>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">.ZIP</span>
              </a>
            </div>

            {/* Copy Download URL */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-[#1e1f20] border border-gray-200 dark:border-gray-800 text-xs">
              <div className="min-w-0 flex-1 pr-3">
                <span className="block text-[10px] text-gray-500 dark:text-gray-400 font-semibold uppercase">Direct URL:</span>
                <span className="font-mono text-gray-800 dark:text-gray-300 truncate block text-[11px]">{directZipUrl}</span>
              </div>
              <button
                onClick={() => copyText(directZipUrl, 'url')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 font-bold text-xs shrink-0 cursor-pointer"
              >
                {copiedKey === 'url' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'url' ? 'Copied!' : 'Copy Link'}</span>
              </button>
            </div>

            {/* Terminal Command */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-gray-900 text-gray-100 text-xs font-mono">
              <div className="flex items-center gap-2 min-w-0 pr-3">
                <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{curlCommand}</span>
              </div>
              <button
                onClick={() => copyText(curlCommand, 'curl')}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-300 text-[11px] shrink-0 cursor-pointer"
              >
                {copiedKey === 'curl' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'curl' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Android APK Link */}
          {onOpenAndroidModal && (
            <div className="pt-2 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between text-xs">
              <span className="text-gray-500 dark:text-gray-400">Looking for Android Studio project & APK?</span>
              <button
                onClick={() => {
                  onClose();
                  onOpenAndroidModal();
                }}
                className="text-blue-600 dark:text-blue-400 hover:underline font-bold flex items-center gap-1 cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Android Export Instructions</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
