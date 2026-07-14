import { useEffect } from 'react';
import { useChatStore } from '../store/chatStore';
import { useSocket } from '../hooks/useSocket';
import Sidebar from '../components/Sidebar/Sidebar';
import ChatWindow from '../components/Chat/ChatWindow';
import CallModal from '../components/Call/CallModal';
import { useCallStore } from '../store/callStore';

export default function ChatPage() {
  const { fetchConversations } = useChatStore();
  const { isActive } = useCallStore();

  // Register all socket listeners
  useSocket();

  useEffect(() => {
    fetchConversations();
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg)]">
      {/* Sidebar — conversation list */}
      <Sidebar />

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        <ChatWindow />
      </div>

      {/* Call overlay */}
      {isActive && <CallModal />}
    </div>
  );
}

