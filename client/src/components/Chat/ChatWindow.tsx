import { useEffect, useRef } from 'react';
import { useChatStore } from '../../store/chatStore';
import { useAuthStore } from '../../store/authStore';
import { getSocket } from '../../lib/socket';
import ChatHeader from './ChatHeader';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import { MessageSquare } from 'lucide-react';

export default function ChatWindow() {
  const { activeConversationId, conversations, fetchMessages, messages, clearUnread } = useChatStore();
  const { user } = useAuthStore();
  const prevConvId = useRef<string | null>(null);

  const conversation = conversations.find((c) => c._id === activeConversationId);

  useEffect(() => {
    if (!activeConversationId) return;
    const socket = getSocket();

    // Leave old room, join new
    if (prevConvId.current && prevConvId.current !== activeConversationId) {
      socket?.emit('conversation:leave', prevConvId.current);
    }
    socket?.emit('conversation:join', activeConversationId);
    prevConvId.current = activeConversationId;

    // Fetch messages if not cached
    if (!messages[activeConversationId]) {
      fetchMessages(activeConversationId);
    }

    // Mark as read
    socket?.emit('message:read', { conversationId: activeConversationId });
    clearUnread(activeConversationId);
  }, [activeConversationId]);

  // Empty state
  if (!activeConversationId || !conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[var(--bg)] text-center p-8">
        <div className="w-20 h-20 rounded-3xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center mb-5">
          <MessageSquare className="w-9 h-9 text-primary-400/70" />
        </div>
        <h2 className="text-xl font-semibold text-[var(--text)] mb-2">Your messages</h2>
        <p className="text-[var(--text-muted)] text-sm max-w-xs leading-relaxed">
          Select a conversation from the sidebar or start a new one to begin chatting.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full min-h-0">
      <ChatHeader conversation={conversation} currentUser={user!} />
      <MessageList
        conversationId={activeConversationId}
        currentUser={user!}
      />
      <MessageInput
        conversationId={activeConversationId}
        currentUser={user!}
      />
    </div>
  );
}

