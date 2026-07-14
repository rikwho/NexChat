import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Plus, Settings, Zap, X, Users } from 'lucide-react';
import { useChatStore } from '../../store/chatStore';
import { useAuthStore } from '../../store/authStore';
import ConversationItem from './ConversationItem';
import NewChatModal from './NewChatModal';
import ProfileModal from './ProfileModal';
import type { Conversation } from '../../types';

export default function Sidebar() {
  const { conversations, activeConversationId, setActiveConversation, isLoadingConvs } = useChatStore();
  const { user } = useAuthStore();
  const [search, setSearch] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const filtered = conversations.filter((c) => {
    if (!search.trim()) return true;
    const name =
      c.type === 'group'
        ? c.name || ''
        : c.participants.find((p) => p.user._id !== user?._id)?.user.username || '';
    return name.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="w-72 flex-shrink-0 flex flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      {/* Header */}
      <div className="p-4 border-b border-[var(--border)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-primary-500/20 border border-primary-500/30 flex items-center justify-center">
              <Zap className="w-4 h-4 text-primary-400" />
            </div>
            <span className="font-bold text-base tracking-tight">NexChat</span>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setShowNewChat(true)}
              className="btn-ghost p-2 rounded-lg" title="New conversation">
              <Plus className="w-4 h-4" />
            </button>
            <button onClick={() => setShowProfile(true)}
              className="btn-ghost p-2 rounded-lg" title="Profile & settings">
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats..."
            className="input pl-8 pr-8 py-2 text-sm"
          />
          {search && (
            <button onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] hover:text-[var(--text)]">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto py-2">
        {isLoadingConvs ? (
          <div className="space-y-2 p-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-2 animate-pulse">
                <div className="w-11 h-11 rounded-full bg-[var(--surface3)]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-[var(--surface3)] rounded w-2/3" />
                  <div className="h-2.5 bg-[var(--surface3)] rounded w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6">
            <Users className="w-10 h-10 text-[var(--text-subtle)] mb-3" />
            <p className="text-sm text-[var(--text-muted)]">
              {search ? 'No chats match your search' : 'No conversations yet'}
            </p>
            {!search && (
              <button onClick={() => setShowNewChat(true)} className="btn-primary mt-3 text-xs py-2">
                Start a chat
              </button>
            )}
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {filtered.map((conv: Conversation) => (
              <motion.div
                key={conv._id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.15 }}
              >
                <ConversationItem
                  conversation={conv}
                  isActive={conv._id === activeConversationId}
                  onClick={() => setActiveConversation(conv._id)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>

      {/* Current user footer */}
      <div
        className="p-3 border-t border-[var(--border)] flex items-center gap-3 cursor-pointer hover:bg-[var(--surface2)] transition-colors rounded-b-none"
        onClick={() => setShowProfile(true)}
      >
        <div className="relative">
          <img
            src={user?.avatar || `https://ui-avatars.com/api/?name=${user?.username?.slice(0,2).toUpperCase()}&background=6c63ff&color=fff&size=64`}
            alt={user?.username}
            className="avatar w-9 h-9"
          />
          <span className="status-dot status-online" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{user?.username}</p>
          <p className="text-xs text-[var(--text-subtle)] truncate">{user?.bio || 'Online'}</p>
        </div>
      </div>

      {/* Modals */}
      {showNewChat && <NewChatModal onClose={() => setShowNewChat(false)} />}
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
    </div>
  );
}

