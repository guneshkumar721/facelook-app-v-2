import React, { useState, useEffect } from 'react';
import { 
  X, 
  Smartphone, 
  Download, 
  Terminal, 
  Check, 
  Copy, 
  ShieldCheck, 
  ExternalLink, 
  Layers, 
  Zap,
  FolderArchive,
  Github
} from 'lucide-react';
import { downloadSourceZip } from '../lib/downloadHelper';

interface AndroidApkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AndroidApkModal: React.FC<AndroidApkModalProps> = ({ isOpen, onClose }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  if (!isOpen) return null;

  const [pwaMessage, setPwaMessage] = useState<string | null>(null);

  const handleInstallPWA = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      setPwaMessage("To install FACELOOK on your Android device: Tap your browser's menu (three dots at top right) and select 'Install app' or 'Add to Home screen'.");
      setTimeout(() => setPwaMessage(null), 6000);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const capacitorCommands = `# Native Android wrapper is already generated and synced in this project!
# To compile the debug APK on any system with Android SDK installed:

# 1. Build the APK using Gradle
cd android
./gradlew assembleDebug

# Your compiled debug APK will be created at:
# android/app/build/outputs/apk/debug/app-debug.apk

# 2. Or open directly in Android Studio:
npx cap open android
# Then click: Build -> Build Bundle(s) / APK(s) -> Build APK(s)`;

  const bubblewrapCommands = `# 1. Install Google Bubblewrap TWA CLI
npm i -g @bubblewrap/cli

# 2. Initialize TWA from Web Manifest
bubblewrap init --manifest="https://facelook.app/manifest.json"

# 3. Compile signed Android APK (.apk / .aab)
bubblewrap build`;

  const githubCommands = `# 1. Extract the downloaded ZIP:
unzip facelook-complete-source.zip -d facelook
cd facelook

# 2. Initialize Git repository and commit all files
git init
git add .
git commit -m "Initial commit of complete FaceLook web and Android source"
git branch -M main

# 3. Link your private repository and push (replace with your repo URL)
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
git push -u origin main`;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#242526] w-full max-w-2xl rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-xs">
              <FolderArchive className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">FaceLook Source & Android Export</h2>
              <p className="text-xs text-blue-100">Full Source ZIP &bull; Android Capacitor Wrapper &bull; GitHub Ready</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 text-sm text-gray-800 dark:text-gray-200">
          
          {/* PRIMARY ACTION: Download Complete Source ZIP */}
          <div className="bg-gradient-to-br from-emerald-500/10 via-blue-500/10 to-indigo-500/10 dark:from-emerald-950/40 dark:via-blue-950/40 dark:to-indigo-950/40 rounded-2xl p-5 border-2 border-emerald-500/30 dark:border-emerald-600/40 shadow-sm">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black uppercase tracking-wider">
                    Ready to Download
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">15.5 MB ZIP &bull; 122 Files</span>
                </div>
                <h3 className="font-black text-base text-gray-900 dark:text-white flex items-center gap-2">
                  <FolderArchive className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  Complete FaceLook Project Source Code
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-300 max-w-md leading-relaxed">
                  Includes all React UI components, Express backend (<code className="text-blue-600 font-mono">server.ts</code>), Firebase security rules, and the full native Android wrapper (<code className="text-blue-600 font-mono">android/</code>).
                </p>
              </div>

              <button
                onClick={(e) => {
                  e.preventDefault();
                  downloadSourceZip();
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-3 rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/20 shrink-0 transition-transform active:scale-95 text-center justify-center w-full sm:w-auto cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download ZIP (15.6 MB)</span>
              </button>
            </div>

            {/* Direct URL hint for phone users */}
            <div className="mt-3 pt-3 border-t border-emerald-500/20 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-gray-400">
              <span>Direct download link:</span>
              <a 
                href="/facelook-round94-source.zip" 
                download="facelook-round94-source.zip"
                target="_top"
                className="text-emerald-600 dark:text-emerald-400 font-mono hover:underline font-bold"
              >
                /facelook-round94-source.zip
              </a>
            </div>
          </div>

          {/* GitHub Upload Guide */}
          <div className="space-y-3 bg-gray-50 dark:bg-[#1e1f20] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                <Github className="w-4 h-4 text-gray-900 dark:text-white" />
                Upload to Private GitHub Repository
              </h3>
              <button
                onClick={() => copyToClipboard(githubCommands, 'gh')}
                className="text-xs text-[#1877f2] font-semibold flex items-center gap-1 hover:underline"
              >
                {copiedCode === 'gh' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode === 'gh' ? 'Copied' : 'Copy Commands'}</span>
              </button>
            </div>

            <ol className="text-xs text-gray-600 dark:text-gray-300 space-y-1.5 list-decimal list-inside">
              <li>Create a new private repo on <a href="https://github.com/new" target="_blank" rel="noreferrer" className="text-blue-600 font-semibold hover:underline">github.com/new</a> (leave uninitialized).</li>
              <li>Extract <code className="bg-gray-200 dark:bg-gray-700 px-1 py-0.5 rounded text-[11px]">facelook-complete-source.zip</code> on your phone or computer.</li>
              <li>Open terminal in the folder and execute the commands below:</li>
            </ol>

            <pre className="bg-[#18191a] text-gray-200 text-xs p-3.5 rounded-xl overflow-x-auto font-mono border border-gray-800">
              {githubCommands}
            </pre>

            <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-xl p-3.5 text-xs space-y-1">
              <div className="font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-blue-600" />
                Automated Cloud APK Build via GitHub Actions
              </div>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-[11px]">
                The project includes <code className="font-mono text-blue-600">.github/workflows/build-apk.yml</code>. As soon as you push to GitHub, GitHub Actions runs on Ubuntu with Java 17, builds the Capacitor Android app, and publishes the installable <code className="font-mono text-emerald-600">facelook-debug-apk</code> artifact for download under your repo's <strong>Actions</strong> tab.
              </p>
            </div>
          </div>

          {/* Android APK Configuration Specs */}
          <div className="space-y-2">
            <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Preconfigured Native Android Package Specs
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="bg-gray-100 dark:bg-[#3a3b3c] p-2.5 rounded-xl">
                <div className="text-gray-500 text-[10px] uppercase font-bold">App ID / Package</div>
                <div className="font-bold text-gray-900 dark:text-white truncate">com.facelook.app</div>
              </div>
              <div className="bg-gray-100 dark:bg-[#3a3b3c] p-2.5 rounded-xl">
                <div className="text-gray-500 text-[10px] uppercase font-bold">Min Android SDK</div>
                <div className="font-bold text-gray-900 dark:text-white">Android 8.0+ (API 26)</div>
              </div>
              <div className="bg-gray-100 dark:bg-[#3a3b3c] p-2.5 rounded-xl">
                <div className="text-gray-500 text-[10px] uppercase font-bold">Web Assets</div>
                <div className="font-bold text-emerald-600">Built & Synced</div>
              </div>
              <div className="bg-gray-100 dark:bg-[#3a3b3c] p-2.5 rounded-xl">
                <div className="text-gray-500 text-[10px] uppercase font-bold">Service Worker</div>
                <div className="font-bold text-emerald-600">Active (sw.js)</div>
              </div>
            </div>
          </div>

          {/* Quick Install Android Banner */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 rounded-2xl p-4 sm:p-5 border border-blue-200 dark:border-blue-900 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <div className="font-extrabold text-base text-gray-900 dark:text-white flex items-center gap-1.5 justify-center sm:justify-start">
                <Zap className="w-4 h-4 text-[#1877f2]" />
                Direct Android 1-Click Install
              </div>
              <p className="text-xs text-gray-600 dark:text-gray-300">
                Install FACELOOK directly onto your Android device as a standalone full-screen app with offline caching.
              </p>
            </div>

            <button
              onClick={handleInstallPWA}
              className="bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-md shrink-0 transition-transform active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>{installed ? 'Installed!' : 'Install on Device'}</span>
            </button>
          </div>

          {pwaMessage && (
            <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 rounded-xl text-xs">
              {pwaMessage}
            </div>
          )}

          {/* Method 1: Capacitor Native Build */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-500" />
                Compile Debug APK (Capacitor)
              </h3>
              <button
                onClick={() => copyToClipboard(capacitorCommands, 'cap')}
                className="text-xs text-[#1877f2] font-semibold flex items-center gap-1 hover:underline"
              >
                {copiedCode === 'cap' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode === 'cap' ? 'Copied' : 'Copy Commands'}</span>
              </button>
            </div>

            <pre className="bg-[#18191a] text-gray-200 text-xs p-3.5 rounded-xl overflow-x-auto font-mono border border-gray-800">
              {capacitorCommands}
            </pre>
          </div>

          {/* Method 2: Google Bubblewrap (TWA) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-500" />
                Method 2: Google Play TWA with Bubblewrap
              </h3>
              <button
                onClick={() => copyToClipboard(bubblewrapCommands, 'bw')}
                className="text-xs text-[#1877f2] font-semibold flex items-center gap-1 hover:underline"
              >
                {copiedCode === 'bw' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode === 'bw' ? 'Copied' : 'Copy Commands'}</span>
              </button>
            </div>

            <pre className="bg-[#18191a] text-gray-200 text-xs p-3.5 rounded-xl overflow-x-auto font-mono border border-gray-800">
              {bubblewrapCommands}
            </pre>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 dark:border-[#393a3b] bg-gray-50 dark:bg-[#242526] flex items-center justify-between">
          <a
            href="/facelook-round91-source.zip"
            download="facelook-round91-source.zip"
            target="_top"
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download ZIP</span>
          </a>
          <button
            onClick={onClose}
            className="bg-[#1877f2] text-white font-bold px-6 py-2 rounded-xl text-xs hover:bg-[#166fe5] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
