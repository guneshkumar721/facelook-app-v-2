import React, { useState, useEffect } from 'react';
import { 
  Home, 
  Users, 
  Tv, 
  Store, 
  Bookmark, 
  Calendar, 
  Smartphone, 
  Moon, 
  Sun,
  Clock,
  Sparkles,
  BarChart3,
  Shield,
  ShieldCheck,
  FolderArchive,
  Building2,
  Wand2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { downloadSourceZip } from '../lib/downloadHelper';
import { checkIsAdmin } from '../services/monetizationService';

interface LeftSidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenProfile: () => void;
  onOpenAndroidModal: () => void;
  onOpenDownloadSource?: () => void;
  onOpenAiStudio?: () => void;
  savedCount?: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  currentTab,
  onSelectTab,
  onOpenProfile,
  onOpenAndroidModal,
  onOpenDownloadSource,
  onOpenAiStudio,
  savedCount = 0,
  darkMode,
  onToggleDarkMode
}) => {
  const { currentUser, profile } = useAuth();
  const [isAdminUser, setIsAdminUser] = useState(false);

  useEffect(() => {
    checkIsAdmin(currentUser).then(setIsAdminUser).catch(() => setIsAdminUser(false));
  }, [currentUser]);

  return (
    <aside className="w-64 xl:w-72 hidden lg:flex flex-col h-[calc(100vh-3.5rem)] sticky top-14 p-2 overflow-y-auto space-y-1 text-sm text-gray-800 dark:text-gray-200">
      {/* User Profile Shortcut */}
      <button
        onClick={onOpenProfile}
        className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c] transition-colors text-left font-semibold"
      >
        <img 
          src={profile?.avatarUrl || currentUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid}`} 
          alt={profile?.name} 
          className="w-9 h-9 rounded-full object-cover" 
        />
        <span className="truncate">{profile?.name || currentUser?.displayName}</span>
      </button>

      {/* Main Nav Items */}
      <button
        onClick={() => onSelectTab('home')}
        className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left ${
          currentTab === 'home' ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
        }`}
      >
        <Home className="w-6 h-6 text-[#1877f2]" />
        <span>Feeds & News</span>
      </button>

      <button
        onClick={() => onSelectTab('friends')}
        className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left ${
          currentTab === 'friends' ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
        }`}
      >
        <Users className="w-6 h-6 text-[#1877f2]" />
        <span>Friends & Requests</span>
      </button>

      <button
        onClick={() => onSelectTab('reels')}
        className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left ${
          currentTab === 'reels' ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
        }`}
      >
        <Tv className="w-6 h-6 text-red-500" />
        <div className="flex-1 flex items-center justify-between">
          <span>Reels Short Video</span>
          <span className="text-[10px] bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300 font-extrabold px-1.5 py-0.5 rounded-full uppercase">Hot</span>
        </div>
      </button>

      <button
        onClick={() => onSelectTab('marketplace')}
        className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left ${
          currentTab === 'marketplace' ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
        }`}
      >
        <Store className="w-6 h-6 text-sky-500" />
        <span>Marketplace</span>
      </button>

      <button
        onClick={() => onSelectTab('groups')}
        className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left cursor-pointer ${
          currentTab === 'groups' ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
        }`}
      >
        <Users className="w-6 h-6 text-teal-500" />
        <span>Groups & Communities</span>
      </button>

      <button
        onClick={() => onSelectTab('saved')}
        className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left cursor-pointer ${
          currentTab === 'saved' ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
        }`}
      >
        <Bookmark className="w-6 h-6 text-violet-500" />
        <div className="flex-1 flex items-center justify-between">
          <span>Saved Posts</span>
          {savedCount > 0 && (
            <span className="text-[10px] bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 font-bold px-1.5 py-0.5 rounded-full">
              {savedCount}
            </span>
          )}
        </div>
      </button>

      <button
        onClick={() => onSelectTab('pages')}
        className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left cursor-pointer ${
          currentTab === 'pages' ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
        }`}
      >
        <Building2 className="w-6 h-6 text-indigo-500" />
        <div className="flex-1 flex items-center justify-between">
          <span>Pages & Ads Manager</span>
          <span className="text-[10px] bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold px-1.5 py-0.5 rounded-full">Business</span>
        </div>
      </button>

      {onOpenAiStudio && (
        <button
          onClick={onOpenAiStudio}
          className="w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left cursor-pointer hover:bg-purple-50 dark:hover:bg-purple-950/30 text-purple-700 dark:text-purple-300"
        >
          <Wand2 className="w-6 h-6 text-purple-600" />
          <div className="flex-1 flex items-center justify-between">
            <span>AI Studio (Art & Stickers)</span>
            <span className="text-[10px] bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-extrabold px-1.5 py-0.5 rounded-full">Imagen 3</span>
          </div>
        </button>
      )}

      <button
        onClick={() => onSelectTab('dashboard')}
        className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left ${
          currentTab === 'dashboard' ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
        }`}
      >
        <BarChart3 className="w-6 h-6 text-[#1877f2]" />
        <div className="flex-1 flex items-center justify-between">
          <span>Professional Dashboard</span>
          <span className="text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold px-1.5 py-0.5 rounded-full">New</span>
        </div>
      </button>

      <button
        onClick={() => onSelectTab('account-status')}
        className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left ${
          currentTab === 'account-status' ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
        }`}
      >
        <Shield className="w-6 h-6 text-emerald-500" />
        <div className="flex-1 flex items-center justify-between">
          <span>Account Status</span>
          <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold px-1.5 py-0.5 rounded-full">Standing</span>
        </div>
      </button>

      <button
        onClick={() => onSelectTab('community-standards')}
        className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left ${
          currentTab === 'community-standards' ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
        }`}
      >
        <ShieldCheck className="w-6 h-6 text-indigo-500" />
        <span>Community Standards</span>
      </button>

      {isAdminUser && (
        <button
          onClick={() => onSelectTab('admin')}
          className={`w-full flex items-center gap-3.5 p-2.5 rounded-xl transition-colors font-medium text-left cursor-pointer ${
            currentTab === 'admin' ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-bold' : 'hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c]'
          }`}
        >
          <ShieldCheck className="w-6 h-6 text-amber-600" />
          <div className="flex-1 flex items-center justify-between">
            <span>AI Manager & Admin</span>
            <span className="text-[10px] bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 font-bold px-1.5 py-0.5 rounded-full">Control</span>
          </div>
        </button>
      )}

      <div className="h-px bg-gray-200 dark:bg-[#393a3b] my-2" />

      {/* Android APK Build Special Action */}
      <button
        onClick={onOpenAndroidModal}
        className="w-full flex items-center gap-3.5 p-2.5 rounded-xl hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c] transition-colors text-left bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200/60 dark:border-blue-900/60"
      >
        <Smartphone className="w-6 h-6 text-[#1877f2]" />
        <div className="flex-1 min-w-0">
          <div className="font-bold text-xs text-[#1877f2] dark:text-blue-400">Export ZIP & Android APK</div>
          <div className="text-[10px] text-gray-500 dark:text-gray-400">Source Code & Native Wrapper</div>
        </div>
      </button>

      {/* Source Code ZIP Direct Download Shortcut */}
      <button
        onClick={(e) => {
          e.preventDefault();
          if (onOpenDownloadSource) {
            onOpenDownloadSource();
          } else {
            downloadSourceZip();
          }
        }}
        className="w-full flex items-center gap-3.5 p-2.5 rounded-xl hover:bg-emerald-100/70 dark:hover:bg-emerald-950/60 transition-colors text-left bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 border border-emerald-200/60 dark:border-emerald-900/60 cursor-pointer"
      >
        <FolderArchive className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
        <div className="flex-1 min-w-0">
          <div className="font-bold text-xs text-emerald-700 dark:text-emerald-300">Download Source (.ZIP)</div>
          <div className="text-[10px] text-gray-500 dark:text-gray-400">Complete Production Archive</div>
        </div>
      </button>

      {/* Dark Mode Switcher */}
      <button
        onClick={onToggleDarkMode}
        className="w-full flex items-center gap-3.5 p-2.5 rounded-xl hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c] transition-colors text-left font-medium"
      >
        {darkMode ? <Sun className="w-6 h-6 text-amber-500" /> : <Moon className="w-6 h-6 text-indigo-500" />}
        <span>{darkMode ? 'Light Theme' : 'Dark Theme'}</span>
      </button>

      {/* Footer Info */}
      <div className="pt-4 text-[11px] text-gray-500 dark:text-gray-400 px-2 space-y-1">
        <p>FACELOOK &bull; Production Platform 2026</p>
        <p className="text-[10px] text-gray-400">Firebase Firestore Enterprise</p>
      </div>
    </aside>
  );
};
