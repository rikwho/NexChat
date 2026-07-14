import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Search, MessageCircle, Users, Plus } from 'lucide-react';
import api from '../../lib/api';
import { useChatStore } from '../../store/chatStore';
import type { User } from '../../types';
import toast from 'react-hot-toast';

interface Props { onClose: () => void; }

export default function NewChatModal({ onClose }: Props) {
  const [tab, setTab] = useState<'direct' | 'group'>('direct');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [selected, setSelected] = useState<User[]>([]);
  const [groupName, setGroupName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { addConversation, setActiveConversation } = useChatStore();

  useEffect(() => {
    if (query.length < 2) return setResults([]);
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(`/users/search?q=${query}`);
        setResults(data.users);
      } catch {}
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const startDirect = async (targetUser: User) => {
    setIsLoading(true);
    try {
      const { data } = await api.get(`/conversations/direct/${targetUser._id}`);
      addConversation(data.conversation);
      setActiveConversation(data.conversation._id);
      onClose();
    } catch { toast.error('Failed to open chat'); }
    finally { setIsLoading(false); }
  };

  const createGroup = async () => {
    if (!groupName.trim()) return toast.error('Group name required');
    if (selected.length < 1) return toast.error('Select at least 1 participant');
    setIsLoading(true);
    try {
      const { data } = await api.post('/conversations/group', {
        name: groupName,
        participantIds: selected.map((u) => u._id),
      });
      addConversation(data.conversation);
      setActiveConversation(data.conversation._id);
      onClose();
    } catch { toast.error('Failed to create group'); }
    finally { setIsLoading(false); }
  };

  const toggleSelect = (u: User) =>
    setSelected((prev) => prev.some((s) => s._id === u._id) ? prev.filter((s) => s._id !== u._id) : [...prev, u]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="card w-full max-w-md"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[var(--border)]">
          <h2 className="text-base font-semibold">New Conversation</h2>
          <button onClick={onClose} className="btn-ghost p-1.5"><X className="w-4 h-4" /></button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-3 border-b border-[var(--border)]">
          {[['direct', 'Direct Message', MessageCircle], ['group', 'Group Chat', Users]].map(([t, label, Icon]) => (
            <button key={t as string} onClick={() => { setTab(t as 'direct' | 'group'); setSelected([]); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all
                ${tab === t ? 'bg-primary-500/15 text-primary-400 border border-primary-500/25' : 'text-[var(--text-muted)] hover:bg-[var(--surface3)]'}`}>
              <Icon className="w-3.5 h-3.5" />
              {label as string}
            </button>
          ))}
        </div>

        <div className="p-4 space-y-3">
          {tab === 'group' && (
            <input value={groupName} onChange={(e) => setGroupName(e.target.value)}
              className="input" placeholder="Group name..." />
          )}

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-subtle)]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)}
              className="input pl-9" placeholder="Search users by name or email..." />
          </div>

          {/* Selected chips (group) */}
          {tab === 'group' && selected.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selected.map((u) => (
                <span key={u._id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs
                  bg-primary-500/15 text-primary-400 border border-primary-500/25">
                  {u.username}
                  <button onClick={() => toggleSelect(u)}><X className="w-3 h-3" /></button>
                </span>
              ))}
            </div>
          )}

          {/* Results */}
          <div className="space-y-1 max-h-52 overflow-y-auto">
            {results.map((u) => {
              const isSelected = selected.some((s) => s._id === u._id);
              return (
                <button key={u._id}
                  onClick={() => tab === 'direct' ? startDirect(u) : toggleSelect(u)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-all
                    ${isSelected ? 'bg-primary-500/15 border border-primary-500/25' : 'hover:bg-[var(--surface2)]'}`}>
                  <img src={u.avatar} alt={u.username} className="avatar w-9 h-9" />
                  <div className="text-left flex-1 min-w-0">
                    <p className="text-sm font-medium">{u.username}</p>
                    <p className="text-xs text-[var(--text-muted)] truncate">{u.email}</p>
                  </div>
                  {tab === 'group' && isSelected && (
                    <div className="w-5 h-5 rounded-full bg-primary-500 flex items-center justify-center">
                      <span className="text-white text-xs">✓</span>
                    </div>
                  )}
                </button>
              );
            })}
            {query.length >= 2 && results.length === 0 && (
              <p className="text-sm text-center text-[var(--text-muted)] py-4">No users found</p>
            )}
          </div>
        </div>

        {tab === 'group' && (
          <div className="px-4 pb-4">
            <button onClick={createGroup} disabled={isLoading} className="btn-primary w-full">
              <Plus className="w-4 h-4" />
              Create Group{selected.length > 0 ? ` (${selected.length + 1} members)` : ''}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}

