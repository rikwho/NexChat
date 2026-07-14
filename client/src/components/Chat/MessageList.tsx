import { useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useChatStore } from '../../store/chatStore';
import type { User, Message } from '../../types';
import MessageBubble from './MessageBubble';
import TypingIndicator from './TypingIndicator';
import { formatDateDivider } from '../../lib/utils';
import { Loader2 } from 'lucide-react';

interface Props {
  conversationId: string;
  currentUser: User;
}

const shouldShowDateDivider = (curr: Message, prev: Message | null): boolean => {
  if (!prev) return true;
  const d1 = new Date(curr.createdAt).toDateString();
  const d2 = new Date(prev.createdAt).toDateString();
  return d1 !== d2;
};

export default function MessageList({ conversationId, currentUser }: Props) {
  const { messages, hasMore, nextCursor, fetchMessages, isLoadingMsgs, typing } = useChatStore();

  const convMessages = messages[conversationId] || [];
  const typingUsers = typing[conversationId] || [];
  const bottomRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const prevLengthRef = useRef(0);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    const isNewMessage = convMessages.length > prevLengthRef.current;
    prevLengthRef.current = convMessages.length;

    if (isNewMessage) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [convMessages.length]);

  // Initial scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'instant' });
  }, [conversationId]);

  // Infinite scroll — load more on scroll to top
  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    if (container.scrollTop < 80 && hasMore[conversationId] && !isLoadingMsgs) {
      const cursor = nextCursor[conversationId];
      if (cursor) fetchMessages(conversationId, cursor);
    }
  }, [conversationId, hasMore, nextCursor, isLoadingMsgs]);

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto px-4 py-4 space-y-1 min-h-0"
    >
      {/* Load more indicator */}
      {isLoadingMsgs && (
        <div className="flex justify-center py-3">
          <Loader2 className="w-4 h-4 text-[var(--text-muted)] animate-spin" />
        </div>
      )}

      {/* Messages */}
      <AnimatePresence initial={false}>
        {convMessages.map((msg, idx) => {
          const prev = idx > 0 ? convMessages[idx - 1] : null;
          const next = idx < convMessages.length - 1 ? convMessages[idx + 1] : null;
          const showDate = shouldShowDateDivider(msg, prev);
          const isOwn = msg.sender._id === currentUser._id;

          // Group consecutive messages from same sender
          const isFirst = !prev || prev.sender._id !== msg.sender._id || showDate;
          const isLast = !next || next.sender._id !== msg.sender._id;

          return (
            <div key={msg._id}>
              {/* Date divider */}
              {showDate && (
                <div className="flex items-center gap-3 my-4">
                  <div className="flex-1 h-px bg-[var(--border)]" />
                  <span className="text-[11px] text-[var(--text-subtle)] font-medium px-2 py-0.5 rounded-full bg-[var(--surface2)] border border-[var(--border)]">
                    {formatDateDivider(msg.createdAt)}
                  </span>
                  <div className="flex-1 h-px bg-[var(--border)]" />
                </div>
              )}

              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
              >
                <MessageBubble
                  message={msg}
                  isOwn={isOwn}
                  isFirst={isFirst}
                  isLast={isLast}
                  currentUser={currentUser}
                  conversationId={conversationId}
                />
              </motion.div>
            </div>
          );
        })}
      </AnimatePresence>

      {/* Typing indicator */}
      {typingUsers.length > 0 && (
        <TypingIndicator userIds={typingUsers} conversationId={conversationId} />
      )}

      <div ref={bottomRef} />
    </div>
  );
}

