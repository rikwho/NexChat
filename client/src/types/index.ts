// ── User ──────────────────────────────────────────────────────────────────────
export interface User {
  _id: string;
  username: string;
  email: string;
  avatar: string;
  bio: string;
  status: 'online' | 'offline' | 'away';
  lastSeen: string;
  isOnline: boolean;
  publicKey?: string;
  createdAt: string;
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

// ── Message ───────────────────────────────────────────────────────────────────
export type MessageType = 'text' | 'image' | 'video' | 'file' | 'audio' | 'system';

export interface Reaction {
  user: { _id: string; username: string };
  emoji: string;
}

export interface Message {
  _id: string;
  conversationId: string;
  sender: User;
  type: MessageType;
  content: string;
  mediaUrl?: string;
  mediaType?: string;
  mediaSize?: number;
  fileName?: string;
  mediaThumbnail?: string;
  readBy: Array<{ user: string; readAt: string }>;
  reactions: Reaction[];
  replyTo?: Message | null;
  mentions?: string[];
  isEdited: boolean;
  editedAt?: string;
  isDeleted: boolean;
  isPinned: boolean;
  isAiSuggestion?: boolean;
  createdAt: string;
  updatedAt: string;
}

// ── Conversation ──────────────────────────────────────────────────────────────
export type ConversationType = 'direct' | 'group';

export interface Participant {
  user: User;
  role: 'admin' | 'member';
  joinedAt: string;
  lastRead?: string;
  mutedUntil?: string;
}

export interface Conversation {
  _id: string;
  type: ConversationType;
  name?: string;
  groupAvatar?: string;
  description?: string;
  participants: Participant[];
  lastMessage?: Message;
  pinnedMessages?: string[];
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

// ── Socket Events ─────────────────────────────────────────────────────────────
export interface TypingPayload {
  userId: string;
  conversationId: string;
}

export interface ReactionPayload {
  messageId: string;
  reactions: Reaction[];
}

// ── Call ──────────────────────────────────────────────────────────────────────
export type CallType = 'audio' | 'video';

export interface CallState {
  isActive: boolean;
  isIncoming: boolean;
  callType: CallType;
  remoteUserId: string | null;
  remoteUser: User | null;
  offer?: RTCSessionDescriptionInit;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  isVideoEnabled: boolean;
  status: 'idle' | 'calling' | 'ringing' | 'connected' | 'ended';
}

// ── UI ────────────────────────────────────────────────────────────────────────
export interface UIState {
  theme: 'dark' | 'light';
  sidebarOpen: boolean;
  activeConversationId: string | null;
  searchQuery: string;
  isSearchOpen: boolean;
}

// ── Upload ────────────────────────────────────────────────────────────────────
export interface UploadedFile {
  url: string;
  publicId: string;
  originalName: string;
  mimeType: string;
  size: number;
}

// ── API Responses ─────────────────────────────────────────────────────────────
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PaginatedMessages {
  messages: Message[];
  hasMore: boolean;
  nextCursor: string | null;
}

