import { useEffect, useRef } from 'react';
import { getSocket } from '../lib/socket';
import { useChatStore } from '../store/chatStore';
import { useCallStore } from '../store/callStore';
import { useAuthStore } from '../store/authStore';
import type { Message, User } from '../types';
import toast from 'react-hot-toast';

export const useSocket = () => {
  const { addMessage, updateMessage, deleteMessage, updateReactions, setTyping } = useChatStore();
  const { receiveCall, endCall, setStatus } = useCallStore();
  const { user } = useAuthStore();
  const typingTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    // ── Messages ──────────────────────────────────────────────────────────
    socket.on('message:new', (msg: Message) => {
      addMessage(msg);
      // Play notification sound if not from self
      if (msg.sender._id !== user?._id) {
        const audio = new Audio('/sounds/message.mp3');
        audio.volume = 0.3;
        audio.play().catch(() => {});
      }
    });

    socket.on('message:edited', ({ messageId, content, editedAt }: { messageId: string; content: string; editedAt: string }) => {
      updateMessage(messageId, { content, isEdited: true, editedAt });
    });

    socket.on('message:deleted', ({ messageId }: { messageId: string }) => {
      // Find conv for this message (handled by store)
      useChatStore.setState((s) => {
        const updated = { ...s.messages };
        for (const convId in updated) {
          updated[convId] = updated[convId].map((m) =>
            m._id === messageId ? { ...m, isDeleted: true, content: '' } : m
          );
        }
        return { messages: updated };
      });
    });

    socket.on('message:reaction', ({ messageId, reactions, conversationId }: { messageId: string; reactions: Message['reactions']; conversationId: string }) => {
      updateReactions(messageId, conversationId, reactions);
    });

    socket.on('message:read', ({ userId: readerId, conversationId }: { userId: string; conversationId: string }) => {
      useChatStore.setState((s) => ({
        messages: {
          ...s.messages,
          [conversationId]: (s.messages[conversationId] || []).map((m) => ({
            ...m,
            readBy: m.readBy.some((r) => r.user === readerId)
              ? m.readBy
              : [...m.readBy, { user: readerId, readAt: new Date().toISOString() }],
          })),
        },
      }));
    });

    // ── Presence ──────────────────────────────────────────────────────────
    socket.on('user:online', ({ userId }: { userId: string }) => {
      useChatStore.setState((s) => ({
        conversations: s.conversations.map((c) => ({
          ...c,
          participants: c.participants.map((p) =>
            p.user._id === userId ? { ...p, user: { ...p.user, isOnline: true, status: 'online' as const } } : p
          ),
        })),
      }));
    });

    socket.on('user:offline', ({ userId, lastSeen }: { userId: string; lastSeen: string }) => {
      useChatStore.setState((s) => ({
        conversations: s.conversations.map((c) => ({
          ...c,
          participants: c.participants.map((p) =>
            p.user._id === userId
              ? { ...p, user: { ...p.user, isOnline: false, status: 'offline' as const, lastSeen } }
              : p
          ),
        })),
      }));
    });

    // ── Typing ────────────────────────────────────────────────────────────
    socket.on('typing:start', ({ userId: typingUserId, conversationId }: { userId: string; conversationId: string }) => {
      if (typingUserId === user?._id) return;
      setTyping(conversationId, typingUserId, true);

      // Auto-clear after 3s if no stop event
      clearTimeout(typingTimers.current[typingUserId]);
      typingTimers.current[typingUserId] = setTimeout(() => {
        setTyping(conversationId, typingUserId, false);
      }, 3000);
    });

    socket.on('typing:stop', ({ userId: typingUserId, conversationId }: { userId: string; conversationId: string }) => {
      clearTimeout(typingTimers.current[typingUserId]);
      setTyping(conversationId, typingUserId, false);
    });

    // ── Calls ─────────────────────────────────────────────────────────────
    socket.on('call:incoming', ({ from, callType, offer }: { from: string; callType: 'audio' | 'video'; offer: RTCSessionDescriptionInit }) => {
      receiveCall(from, null, callType, offer);
      toast(`📞 Incoming ${callType} call...`, { duration: 30000, id: 'incoming-call' });
    });

    socket.on('call:rejected', () => {
      endCall();
      toast.error('Call declined');
    });

    socket.on('call:ended', () => {
      endCall();
      setStatus('ended');
      setTimeout(() => setStatus('idle'), 2000);
    });

    return () => {
      socket.off('message:new');
      socket.off('message:edited');
      socket.off('message:deleted');
      socket.off('message:reaction');
      socket.off('message:read');
      socket.off('user:online');
      socket.off('user:offline');
      socket.off('typing:start');
      socket.off('typing:stop');
      socket.off('call:incoming');
      socket.off('call:rejected');
      socket.off('call:ended');
    };
  }, [user?._id]);
};

