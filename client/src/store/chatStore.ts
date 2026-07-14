import { create } from 'zustand';
import type { Conversation, Message } from '../types';
import api from '../lib/api';

interface TypingState {
  [conversationId: string]: string[];
}

interface ChatStore {
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: Record<string, Message[]>;
  hasMore: Record<string, boolean>;
  nextCursor: Record<string, string | null>;
  typing: TypingState;
  isLoadingConvs: boolean;
  isLoadingMsgs: boolean;

  fetchConversations: () => Promise<void>;
  setActiveConversation: (id: string | null) => void;
  addConversation: (conv: Conversation) => void;
  updateConversationLastMessage: (convId: string, msg: Message) => void;
  fetchMessages: (convId: string, cursor?: string) => Promise<void>;
  addMessage: (msg: Message) => void;
  updateMessage: (msgId: string, update: Partial<Message>) => void;
  deleteMessage: (msgId: string, convId: string) => void;
  updateReactions: (msgId: string, convId: string, reactions: Message['reactions']) => void;
  setTyping: (convId: string, userId: string, isTyping: boolean) => void;
  clearUnread: (convId: string) => void;
}

export const useChatStore = create<ChatStore>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: {},
  hasMore: {},
  nextCursor: {},
  typing: {},
  isLoadingConvs: false,
  isLoadingMsgs: false,

  fetchConversations: async () => {
    set({ isLoadingConvs: true });
    try {
      const { data } = await api.get('/conversations');
      set({ conversations: data.conversations, isLoadingConvs: false });
    } catch {
      set({ isLoadingConvs: false });
    }
  },

  setActiveConversation: (id) => set({ activeConversationId: id }),

  addConversation: (conv) =>
    set((s) => {
      const exists = s.conversations.find((c) => c._id === conv._id);
      if (exists) return s;
      return { conversations: [conv, ...s.conversations] };
    }),

  updateConversationLastMessage: (convId, msg) =>
    set((s) => ({
      conversations: s.conversations
        .map((c) =>
          c._id === convId ? { ...c, lastMessage: msg, updatedAt: msg.createdAt } : c
        )
        .sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        ),
    })),

  fetchMessages: async (convId, cursor) => {
    set({ isLoadingMsgs: true });
    try {
      const params = new URLSearchParams({ limit: '30' });
      if (cursor) params.set('cursor', cursor);
      const { data } = await api.get(`/messages/${convId}?${params}`);
      set((s) => ({
        messages: {
          ...s.messages,
          [convId]: cursor
            ? [...data.messages, ...(s.messages[convId] || [])]
            : data.messages,
        },
        hasMore: { ...s.hasMore, [convId]: data.hasMore },
        nextCursor: { ...s.nextCursor, [convId]: data.nextCursor },
        isLoadingMsgs: false,
      }));
    } catch {
      set({ isLoadingMsgs: false });
    }
  },

  addMessage: (msg) => {
    const convId = msg.conversationId;
    set((s) => {
      const existing = s.messages[convId] || [];
      if (existing.some((m) => m._id === msg._id)) return s;
      return { messages: { ...s.messages, [convId]: [...existing, msg] } };
    });
    get().updateConversationLastMessage(convId, msg);
    const { activeConversationId } = get();
    if (convId !== activeConversationId) {
      set((s) => ({
        conversations: s.conversations.map((c) =>
          c._id === convId ? { ...c, unreadCount: (c.unreadCount || 0) + 1 } : c
        ),
      }));
    }
  },

  updateMessage: (msgId, update) =>
    set((s) => {
      const updated = { ...s.messages };
      for (const convId in updated) {
        updated[convId] = updated[convId].map((m) =>
          m._id === msgId ? { ...m, ...update } : m
        );
      }
      return { messages: updated };
    }),

  deleteMessage: (msgId, convId) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [convId]: (s.messages[convId] || []).map((m) =>
          m._id === msgId ? { ...m, isDeleted: true, content: '' } : m
        ),
      },
    })),

  updateReactions: (msgId, convId, reactions) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [convId]: (s.messages[convId] || []).map((m) =>
          m._id === msgId ? { ...m, reactions } : m
        ),
      },
    })),

  setTyping: (convId, userId, isTyping) =>
    set((s) => {
      const current = s.typing[convId] || [];
      const updated = isTyping
        ? [...new Set([...current, userId])]
        : current.filter((id) => id !== userId);
      return { typing: { ...s.typing, [convId]: updated } };
    }),

  clearUnread: (convId) =>
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c._id === convId ? { ...c, unreadCount: 0 } : c
      ),
    })),
}));

