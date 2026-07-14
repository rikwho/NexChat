import { formatDistanceToNow, format, isToday, isYesterday } from 'date-fns';

// ── Time formatting ───────────────────────────────────────────────────────────
export const formatMessageTime = (dateStr: string): string => {
  const date = new Date(dateStr);
  return format(date, 'HH:mm');
};

export const formatConversationTime = (dateStr: string): string => {
  const date = new Date(dateStr);
  if (isToday(date)) return format(date, 'HH:mm');
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'dd/MM/yy');
};

export const formatLastSeen = (dateStr: string): string => {
  try {
    return `Last seen ${formatDistanceToNow(new Date(dateStr), { addSuffix: true })}`;
  } catch {
    return 'Last seen a while ago';
  }
};

export const formatDateDivider = (dateStr: string): string => {
  const date = new Date(dateStr);
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'MMMM d, yyyy');
};

// ── File helpers ──────────────────────────────────────────────────────────────
export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const getFileIcon = (mimeType: string): string => {
  if (mimeType.startsWith('image/')) return '🖼️';
  if (mimeType.startsWith('video/')) return '🎬';
  if (mimeType.startsWith('audio/')) return '🎵';
  if (mimeType.includes('pdf')) return '📄';
  if (mimeType.includes('word') || mimeType.includes('document')) return '📝';
  if (mimeType.includes('sheet') || mimeType.includes('excel')) return '📊';
  return '📎';
};

// ── Code detection ────────────────────────────────────────────────────────────
export const isCodeBlock = (text: string): boolean => {
  return text.includes('```') || (text.includes('\n') && /^\s*(function|const|let|var|import|class|if|for)\s/.test(text));
};

// ── Mention helpers ───────────────────────────────────────────────────────────
export const extractMentions = (text: string): string[] => {
  const matches = text.match(/@(\w+)/g);
  return matches ? matches.map((m) => m.slice(1)) : [];
};

export const highlightMentions = (text: string, currentUsername: string): string => {
  return text.replace(
    /@(\w+)/g,
    (match, username) =>
      `<span class="${username === currentUsername ? 'text-yellow-400 font-semibold' : 'text-primary-400'}">${match}</span>`
  );
};

// ── URL detection ─────────────────────────────────────────────────────────────
export const linkifyText = (text: string): string => {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  return text.replace(urlRegex, (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
};

// ── Avatar fallback ───────────────────────────────────────────────────────────
export const getAvatarFallback = (username: string): string => {
  const initials = username.slice(0, 2).toUpperCase();
  return `https://ui-avatars.com/api/?name=${initials}&background=6c63ff&color=fff&size=128&bold=true`;
};

// ── Conversation name/avatar helpers ─────────────────────────────────────────
import type { Conversation, User } from '../types';

export const getConversationName = (conv: Conversation, currentUser: User): string => {
  if (conv.type === 'group') return conv.name || 'Group';
  const other = conv.participants.find((p) => p.user._id !== currentUser._id);
  return other?.user.username || 'Unknown';
};

export const getConversationAvatar = (conv: Conversation, currentUser: User): string => {
  if (conv.type === 'group') {
    return conv.groupAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(conv.name || 'G')}&background=ff6584&color=fff&size=128`;
  }
  const other = conv.participants.find((p) => p.user._id !== currentUser._id);
  return other?.user.avatar || getAvatarFallback(other?.user.username || 'U');
};

export const getOtherParticipant = (conv: Conversation, currentUserId: string) => {
  return conv.participants.find((p) => p.user._id !== currentUserId)?.user || null;
};

// ── Clipboard ─────────────────────────────────────────────────────────────────
export const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

// ── Debounce ──────────────────────────────────────────────────────────────────
export const debounce = <T extends (...args: unknown[]) => void>(fn: T, ms: number) => {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
};

