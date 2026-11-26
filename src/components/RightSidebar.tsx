import React, { useState, useEffect } from 'react';
import { Video, MoreHorizontal, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserProfile } from '../types';
import { getAllUsersDirectory } from '../services/friendsService';
import { TrendingTopics } from './TrendingTopics';

interface RightSidebarProps {
  onOpenChatWithUser: (user: { id: string; name: string; avatarUrl?: string }) => void;
  onOpenProfile: (userId: string) => void;
  onSelectTopic?: (topic: string) => void;
}

export const RightSidebar: React.FC<RightSidebarProps> = ({ 
  onOpenChatWithUser, 
  onOpenProfile,
  onSelectTopic 
}) => {
  const { currentUser } = useAuth();
  const [contacts, setContacts] = useState<UserProfile[]>([]);
  const [searchContact, setSearchContact] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    getAllUsersDirectory(currentUser.uid).then(setContacts).catch(() => {});
  }, [currentUser]);

  const filteredContacts = contacts.filter(c => 
    c.name.toLowerCase().includes(searchContact.toLowerCase())
  );

  return (
    <aside className="w-64 xl:w-72 hidden xl:flex flex-col h-[calc(100vh-3.5rem)] sticky top-14 p-2 overflow-y-auto space-y-3.5 text-xs text-gray-800 dark:text-gray-200">
      {/* Trending Topics Component (Gemini AI-powered Feed Analysis) */}
      <TrendingTopics onSelectTopic={onSelectTopic} />

      <div className="h-px bg-gray-200 dark:bg-[#393a3b]" />

      {/* Sponsored Section */}
      <div className="space-y-2">
        <h4 className="font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px] px-2">
          Sponsored
        </h4>

        <a 
          href="https://firebase.google.com" 
          target="_blank" 
          rel="noreferrer"
          className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-200/60 dark:hover:bg-[#3a3b3c] transition-colors"
        >
          <img 
            src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200" 
            alt="Cloud Infrastructure" 
            className="w-20 h-20 rounded-xl object-cover" 
          />
          <div className="space-y-0.5 min-w-0">
            <div className="font-bold text-gray-900 dark:text-white truncate">Cloud Firestore Enterprise</div>
            <div className="text-[10px] text-gray-500">firebase.google.com</div>
            <div className="text-[11px] text-gray-600 dark:text-gray-400 line-clamp-2">
              Instant multi-user synchronization with strict zero-trust ABAC rules.
            </div>
          </div>
        </a>
      </div>

      <div className="h-px bg-gray-200 dark:bg-[#393a3b]" />

      {/* Contacts List Header */}
      <div>
        <div className="flex items-center justify-between px-2 mb-1.5">
          <h4 className="font-bold text-gray-500 dark:text-gray-400 uppercase text-[11px]">
            Contacts ({filteredContacts.length})
          </h4>
          <div className="flex items-center gap-1 text-gray-500">
            <button className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full cursor-pointer" title="New Room">
              <Video className="w-3.5 h-3.5" />
            </button>
            <button className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full cursor-pointer" title="Options">
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Contacts Filter */}
        <div className="px-2 mb-2">
          <input
            type="text"
            placeholder="Search contacts..."
            value={searchContact}
            onChange={(e) => setSearchContact(e.target.value)}
            className="w-full bg-gray-100 dark:bg-[#3a3b3c] rounded-full px-3 py-1 text-[11px] text-gray-900 dark:text-white placeholder-gray-500 focus:outline-hidden"
          />
        </div>

        {/* Contacts */}
        <div className="space-y-0.5">
          {filteredContacts.length === 0 ? (
            <div className="text-gray-400 text-center py-4 text-[11px]">
              No other users registered yet.
            </div>
          ) : (
            filteredContacts.map(contact => (
              <div
                key={contact.id}
                onClick={() => onOpenChatWithUser({ id: contact.id, name: contact.name, avatarUrl: contact.avatarUrl })}
                className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-gray-200/70 dark:hover:bg-[#3a3b3c] transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative">
                    <img 
                      src={contact.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${contact.id}`} 
                      alt={contact.name} 
                      className="w-8 h-8 rounded-full object-cover" 
                    />
                    <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white dark:border-[#242526]" />
                  </div>
                  <span className="font-semibold text-gray-900 dark:text-white truncate">
                    {contact.name}
                  </span>
                </div>

                <MessageCircle className="w-4 h-4 text-[#1877f2] opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
};
