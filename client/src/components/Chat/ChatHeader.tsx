import { useState } from 'react';
import { Phone, Video, Search, Info, Users, MoreVertical } from 'lucide-react';
import type { Conversation, User } from '../../types';
import { getConversationName, getConversationAvatar, getOtherParticipant, formatLastSeen } from '../../lib/utils';
import { useCallStore } from '../../store/callStore';
import { useWebRTC } from '../../hooks/useWebRTC';
import api from '../../lib/api';
import toast from 'react-hot-toast';

interface Props {
  conversation: Conversation;
  currentUser: User;
}

export default function ChatHeader({ conversation, currentUser }: Props) {
  const [showInfo, setShowInfo] = useState(false);
  const { startCall } = useCallStore();
  const { initiateCall } = useWebRTC();

  const name = getConversationName(conversation, currentUser);
  const avatar = getConversationAvatar(conversation, currentUser);
  const otherUser = conversation.type === 'direct'
    ? getOtherParticipant(conversation, currentUser._id)
    : null;

  const isOnline = otherUser?.isOnline;

  const getSubtitle = () => {
    if (conversation.type === 'group') {
      return `${conversation.participants.length} members`;
    }
    if (isOnline) return 'Online';
    if (otherUser?.lastSeen) return formatLastSeen(otherUser.lastSeen);
    return 'Offline';
  };

  const handleCall = async (type: 'audio' | 'video') => {
    if (!otherUser) return toast.error('Can only call in direct chats');
    startCall(otherUser, type);
    await initiateCall(otherUser._id, type);
  };

  const handleSummarize = async () => {
    const tid = toast.loading('Summarizing conversation...');
    try {
      const { data } = await api.get(`/ai/summarize/${conversation._id}?limit=50`);
      toast.dismiss(tid);
      // Show summary in a simple alert (you could make a modal)
      const clean = data.summary.replace(/\*\*/g, '').trim();
      toast(clean, { duration: 10000, style: { maxWidth: '420px' } });
    } catch {
      toast.dismiss(tid);
      toast.error('Could not summarize');
    }
  };

  return (
    <div className="h-16 flex items-center px-4 gap-3 border-b border-[var(--border)] bg-[var(--surface)] flex-shrink-0">
      {/* Avatar + name */}
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="relative flex-shrink-0">
          <img src={avatar} alt={name} className="avatar w-10 h-10" />
          {isOnline && <span className="status-dot status-online" />}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-sm truncate">{name}</p>
          <p className={`text-xs truncate ${isOnline ? 'text-[var(--green)]' : 'text-[var(--text-subtle)]'}`}>
            {getSubtitle()}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1">
        {conversation.type === 'direct' && (
          <>
            <button
              onClick={() => handleCall('audio')}
              className="btn-ghost p-2 rounded-lg"
              title="Voice call"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleCall('video')}
              className="btn-ghost p-2 rounded-lg"
              title="Video call"
            >
              <Video className="w-4 h-4" />
            </button>
          </>
        )}

        <button
          onClick={handleSummarize}
          className="btn-ghost p-2 rounded-lg text-xs font-mono text-primary-400 hover:text-primary-300"
          title="AI: Catch me up"
        >
          AI
        </button>

        {conversation.type === 'group' && (
          <button onClick={() => setShowInfo((v) => !v)} className="btn-ghost p-2 rounded-lg">
            <Users className="w-4 h-4" />
          </button>
        )}

        <button className="btn-ghost p-2 rounded-lg">
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      {/* Group info panel */}
      {showInfo && conversation.type === 'group' && (
        <div className="absolute top-16 right-0 w-64 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-xl z-20 p-4">
          <p className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-primary-400" />
            Members ({conversation.participants.length})
          </p>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {conversation.participants.map((p) => (
              <div key={p.user._id} className="flex items-center gap-2">
                <img src={p.user.avatar} alt={p.user.username} className="avatar w-7 h-7" />
                <span className="text-sm flex-1 truncate">{p.user.username}</span>
                {p.role === 'admin' && (
                  <span className="text-[10px] font-mono text-primary-400 bg-primary-500/10 px-1.5 py-0.5 rounded">
                    admin
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

