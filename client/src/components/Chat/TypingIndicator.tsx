import { useChatStore } from '../../store/chatStore';

interface Props {
  userIds: string[];
  conversationId: string;
}

export default function TypingIndicator({ userIds, conversationId }: Props) {
  const { conversations } = useChatStore();

  const conv = conversations.find((c) => c._id === conversationId);
  const typingUsers = conv?.participants
    .filter((p) => userIds.includes(p.user._id))
    .map((p) => p.user.username) || [];

  if (typingUsers.length === 0) return null;

  const label =
    typingUsers.length === 1
      ? `${typingUsers[0]} is typing`
      : typingUsers.length === 2
      ? `${typingUsers[0]} and ${typingUsers[1]} are typing`
      : 'Several people are typing';

  return (
    <div className="flex items-center gap-2 px-4 py-1">
      <div className="flex items-center gap-1 px-3 py-2 rounded-2xl rounded-bl-sm bg-[var(--surface2)] border border-[var(--border)]">
        <span className="typing-dot" />
        <span className="typing-dot" />
        <span className="typing-dot" />
      </div>
      <span className="text-xs text-[var(--text-subtle)]">{label}</span>
    </div>
  );
}

