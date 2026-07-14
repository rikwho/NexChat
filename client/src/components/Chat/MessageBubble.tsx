import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check, CheckCheck, MoreHorizontal, Reply, Edit2, Trash2,
  Pin, Copy, SmilePlus, Download, Globe, Code
} from 'lucide-react';
import type { Message, User } from '../../types';
import { formatMessageTime, formatFileSize, getFileIcon, copyToClipboard, highlightMentions } from '../../lib/utils';
import { getSocket } from '../../lib/socket';
import { useChatStore } from '../../store/chatStore';
import api from '../../lib/api';
import toast from 'react-hot-toast';

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

interface Props {
  message: Message;
  isOwn: boolean;
  isFirst: boolean;
  isLast: boolean;
  currentUser: User;
  conversationId: string;
}

export default function MessageBubble({ message, isOwn, isFirst, isLast, currentUser, conversationId }: Props) {
  const [showMenu, setShowMenu] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [translation, setTranslation] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const { updateMessage, deleteMessage } = useChatStore();
  const menuRef = useRef<HTMLDivElement>(null);

  if (message.isDeleted) {
    return (
      <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-0.5`}>
        <span className="text-xs italic text-[var(--text-subtle)] px-3 py-1.5 rounded-xl bg-[var(--surface2)] border border-[var(--border)]">
          🚫 This message was deleted
        </span>
      </div>
    );
  }

  const isRead = message.readBy.some((r) => r.user !== currentUser._id);

  const handleReact = (emoji: string) => {
    getSocket()?.emit('message:react', { messageId: message._id, emoji });
    setShowEmoji(false);
    setShowMenu(false);
  };

  const handleEdit = () => {
    if (!editContent.trim()) return;
    getSocket()?.emit('message:edit', { messageId: message._id, content: editContent });
    updateMessage(message._id, { content: editContent, isEdited: true });
    setIsEditing(false);
  };

  const handleDelete = () => {
    getSocket()?.emit('message:delete', { messageId: message._id });
    deleteMessage(message._id, conversationId);
    setShowMenu(false);
  };

  const handlePin = async () => {
    try {
      await api.patch(`/messages/${message._id}/pin`);
      toast.success(message.isPinned ? 'Unpinned' : 'Message pinned');
    } catch { toast.error('Failed'); }
    setShowMenu(false);
  };

  const handleCopy = async () => {
    await copyToClipboard(message.content);
    toast.success('Copied!');
    setShowMenu(false);
  };

  const handleTranslate = async () => {
    if (translation) { setTranslation(null); return; }
    const tid = toast.loading('Translating...');
    try {
      const { data } = await api.post('/ai/translate', { text: message.content });
      setTranslation(data.translated);
      toast.dismiss(tid);
    } catch { toast.dismiss(tid); toast.error('Translation failed'); }
    setShowMenu(false);
  };

  const handleReviewCode = async () => {
    const tid = toast.loading('Analyzing code...');
    try {
      const { data } = await api.post('/ai/review-code', { code: message.content, action: 'explain' });
      setAiResult(data.result);
      toast.dismiss(tid);
    } catch { toast.dismiss(tid); toast.error('Failed'); }
    setShowMenu(false);
  };

  const isCodeMsg = message.content.includes('```') || (message.content.includes('\n') && /^\s*(function|const|let|var|import|class)/.test(message.content));

  // Group reactions by emoji
  const reactionGroups = message.reactions.reduce((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const renderContent = () => {
    switch (message.type) {
      case 'image':
        return (
          <div className="rounded-xl overflow-hidden mt-1 max-w-xs">
            <img src={message.mediaUrl} alt="Image" className="w-full h-auto max-h-64 object-cover cursor-pointer"
              onClick={() => window.open(message.mediaUrl, '_blank')} />
          </div>
        );
      case 'video':
        return (
          <video src={message.mediaUrl} controls className="rounded-xl max-w-xs max-h-48 mt-1" />
        );
      case 'audio':
        return <audio src={message.mediaUrl} controls className="mt-1 w-52" />;
      case 'file':
        return (
          <a href={message.mediaUrl} download={message.fileName} target="_blank" rel="noreferrer"
            className="flex items-center gap-2 mt-1 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors">
            <span className="text-xl">{getFileIcon(message.mediaType || '')}</span>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate max-w-[180px]">{message.fileName}</p>
              <p className="text-xs opacity-70">{formatFileSize(message.mediaSize || 0)}</p>
            </div>
            <Download className="w-4 h-4 flex-shrink-0 ml-2 opacity-70" />
          </a>
        );
      default:
        if (isEditing) {
          return (
            <div className="mt-1">
              <input value={editContent} onChange={(e) => setEditContent(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleEdit(); if (e.key === 'Escape') setIsEditing(false); }}
                className="w-full bg-white/10 rounded-lg px-2 py-1 text-sm outline-none border border-white/20 focus:border-white/40"
                autoFocus />
              <div className="flex gap-2 mt-1.5">
                <button onClick={handleEdit} className="text-xs font-medium text-[var(--green)]">Save</button>
                <button onClick={() => setIsEditing(false)} className="text-xs text-white/50">Cancel</button>
              </div>
            </div>
          );
        }
        return (
          <p className="text-sm leading-relaxed break-words message-content"
            dangerouslySetInnerHTML={{
              __html: highlightMentions(message.content, currentUser.username)
                .replace(/```[\s\S]*?```/g, (m) => `<pre>${m.slice(3, -3)}</pre>`)
                .replace(/`([^`]+)`/g, '<code>$1</code>')
            }}
          />
        );
    }
  };

  return (
    <div className={`flex gap-2 mb-0.5 group relative ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Avatar — only show for first message in group */}
      <div className="w-8 flex-shrink-0">
        {!isOwn && isLast && (
          <img src={message.sender.avatar} alt={message.sender.username}
            className="avatar w-8 h-8 mt-auto" title={message.sender.username} />
        )}
      </div>

      <div className={`flex flex-col max-w-[72%] ${isOwn ? 'items-end' : 'items-start'}`}>
        {/* Sender name (group chats, first in group) */}
        {!isOwn && isFirst && (
          <span className="text-xs font-medium text-primary-400 mb-1 ml-1">
            {message.sender.username}
          </span>
        )}

        {/* Reply-to preview */}
        {message.replyTo && (
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-t-xl mb-0.5 max-w-full
            ${isOwn ? 'bg-white/10' : 'bg-[var(--surface3)]'} border-l-2 border-primary-400`}>
            <Reply className="w-3 h-3 text-primary-400 flex-shrink-0" />
            <p className="text-xs text-[var(--text-muted)] truncate">
              {typeof message.replyTo === 'object' ? message.replyTo.content || `${message.replyTo.type}` : '…'}
            </p>
          </div>
        )}

        {/* Bubble */}
        <div className={`relative px-4 py-2.5 ${isOwn ? 'bubble-out' : 'bubble-in'}
          ${isFirst && isLast ? 'rounded-2xl' : ''}
          ${isFirst && !isLast ? (isOwn ? 'rounded-2xl rounded-br-sm' : 'rounded-2xl rounded-bl-sm') : ''}
          ${!isFirst && isLast ? (isOwn ? 'rounded-2xl rounded-tr-sm' : 'rounded-2xl rounded-tl-sm') : ''}
          ${!isFirst && !isLast ? (isOwn ? 'rounded-r-sm rounded-l-2xl' : 'rounded-l-sm rounded-r-2xl') : ''}`}
        >
          {message.isPinned && (
            <Pin className="w-3 h-3 absolute -top-1 -right-1 text-yellow-400" />
          )}

          {renderContent()}

          {/* Translation */}
          {translation && (
            <div className="mt-2 pt-2 border-t border-white/20 text-sm opacity-80 italic">
              🌐 {translation}
            </div>
          )}

          {/* AI result */}
          {aiResult && (
            <div className="mt-2 pt-2 border-t border-white/20 text-xs opacity-90 leading-relaxed">
              🤖 {aiResult}
            </div>
          )}

          {/* Timestamp + status */}
          <div className={`flex items-center gap-1 mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            <span className="text-[10px] opacity-60">{formatMessageTime(message.createdAt)}</span>
            {message.isEdited && <span className="text-[10px] opacity-50">edited</span>}
            {isOwn && (
              isRead
                ? <CheckCheck className="w-3 h-3 text-blue-300" />
                : <Check className="w-3 h-3 opacity-50" />
            )}
          </div>
        </div>

        {/* Reactions */}
        {Object.keys(reactionGroups).length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {Object.entries(reactionGroups).map(([emoji, count]) => {
              const isMine = message.reactions.some(
                (r) => r.user._id === currentUser._id && r.emoji === emoji
              );
              return (
                <button key={emoji} onClick={() => handleReact(emoji)}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-all
                    ${isMine
                      ? 'bg-primary-500/20 border-primary-500/40 text-primary-300'
                      : 'bg-[var(--surface2)] border-[var(--border)] hover:border-[var(--border2)]'}`}>
                  {emoji} {count > 1 && <span>{count}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Hover action bar */}
      <div className={`absolute top-0 ${isOwn ? 'left-10' : 'right-10'} hidden group-hover:flex items-center gap-0.5
        bg-[var(--surface)] border border-[var(--border)] rounded-xl px-1.5 py-1 shadow-lg z-10`}>
        {/* Quick reactions */}
        {QUICK_EMOJIS.map((e) => (
          <button key={e} onClick={() => handleReact(e)}
            className="w-7 h-7 flex items-center justify-center text-sm hover:scale-125 transition-transform rounded-lg hover:bg-[var(--surface2)]">
            {e}
          </button>
        ))}
        <div className="w-px h-4 bg-[var(--border)] mx-0.5" />

        {/* Reply */}
        <button onClick={() => { /* set reply in input store */ }}
          className="btn-ghost p-1.5 rounded-lg" title="Reply">
          <Reply className="w-3.5 h-3.5" />
        </button>

        {/* More */}
        <div className="relative" ref={menuRef}>
          <button onClick={() => setShowMenu((v) => !v)}
            className="btn-ghost p-1.5 rounded-lg" title="More">
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>

          <AnimatePresence>
            {showMenu && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={`absolute top-8 ${isOwn ? 'right-0' : 'left-0'} w-44 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-xl z-20 py-1 overflow-hidden`}
              >
                {[
                  { icon: SmilePlus, label: 'React', action: () => setShowEmoji((v) => !v) },
                  { icon: Reply, label: 'Reply', action: () => setShowMenu(false) },
                  { icon: Copy, label: 'Copy text', action: handleCopy },
                  { icon: Globe, label: 'Translate', action: handleTranslate },
                  ...(isCodeMsg ? [{ icon: Code, label: 'AI explain', action: handleReviewCode }] : []),
                  { icon: Pin, label: message.isPinned ? 'Unpin' : 'Pin', action: handlePin },
                  ...(isOwn ? [
                    { icon: Edit2, label: 'Edit', action: () => { setIsEditing(true); setShowMenu(false); } },
                    { icon: Trash2, label: 'Delete', action: handleDelete, danger: true },
                  ] : []),
                ].map(({ icon: Icon, label, action, danger }) => (
                  <button key={label} onClick={action}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm transition-colors
                      ${danger
                        ? 'text-red-400 hover:bg-red-500/10'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface2)]'}`}>
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

