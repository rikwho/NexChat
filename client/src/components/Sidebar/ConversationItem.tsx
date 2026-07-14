import { useAuthStore } from '../../store/authStore';
import type { Conversation } from '../../types';
import { getConversationName, getConversationAvatar, formatConversationTime } from '../../lib/utils';

interface Props {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
}

export default function ConversationItem({ conversation, isActive, onClick }: Props) {
  const { user } = useAuthStore();
  if (!user) return null;

  const name = getConversationName(conversation, user);
  const avatar = getConversationAvatar(conversation, user);
  const lastMsg = conversation.lastMessage;
  const unread = conversation.unreadCount || 0;

  const getOtherUser = () =>
    conversation.participants.find((p) => p.user._id !== user._id)?.user;

  const isOnline = conversation.type === 'direct' && getOtherUser()?.isOnline;

  const getLastMessagePreview = () => {
    if (!lastMsg) return 'No messages yet';
    if (lastMsg.isDeleted) return '🚫 Message deleted';
    const prefix = lastMsg.sender._id === user._id ? 'You: ' : '';
    switch (lastMsg.type) {
      case 'image': return `${prefix}📷 Photo`;
      case 'video': return `${prefix}🎬 Video`;
      case 'audio': return `${prefix}🎵 Audio`;
      case 'file': return `${prefix}📎 File`;
      default: return `${prefix}${lastMsg.content}`;
    }
  };

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 mx-1 rounded-xl transition-all duration-150 text-left
        ${isActive
          ? 'bg-primary-500/15 border border-primary-500/20'
          : 'hover:bg-[var(--surface2)] border border-transparent'
        }`}
      style={{ width: 'calc(100% - 8px)' }}
    >
      {/* Avatar */}
      <div className="relative flex-shrink-0">
        <img src={avatar} alt={name} className="avatar w-11 h-11" />
        {isOnline && <span className="status-dot status-online" />}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <span className={`text-sm font-medium truncate ${isActive ? 'text-primary-300' : 'text-[var(--text)]'}`}>
            {name}
          </span>
          <span className="text-[10px] text-[var(--text-subtle)] ml-2 flex-shrink-0">
            {lastMsg ? formatConversationTime(lastMsg.createdAt) : ''}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-xs text-[var(--text-muted)] truncate max-w-[140px]">
            {getLastMessagePreview()}
          </p>
          {unread > 0 && (
            <span className="ml-2 flex-shrink-0 min-w-[18px] h-[18px] rounded-full bg-primary-500 text-white text-[10px] font-bold flex items-center justify-center px-1">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

