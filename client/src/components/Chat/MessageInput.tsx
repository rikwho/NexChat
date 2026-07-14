import { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Paperclip, Smile, Mic, X, Zap, Image } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { getSocket } from '../../lib/socket';
import api from '../../lib/api';
import type { User, UploadedFile } from '../../types';
import toast from 'react-hot-toast';

interface Props {
  conversationId: string;
  currentUser: User;
}

const EMOJI_SHORTCUTS: Record<string, string> = {
  ':)': '😊', ':D': '😄', ':(': '😢', ':P': '😛',
  '<3': '❤️', ':fire:': '🔥', ':wave:': '👋',
};

export default function MessageInput({ conversationId, currentUser }: Props) {
  const [content, setContent] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [pendingFile, setPendingFile] = useState<{ file: File; preview: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isFetchingSuggestions, setIsFetchingSuggestions] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  // Auto-resize textarea
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [content]);

  // Focus input when conversation changes
  useEffect(() => {
    inputRef.current?.focus();
    setContent('');
    setSuggestions([]);
    setShowSuggestions(false);
  }, [conversationId]);

  const emitTyping = useCallback((isTyping: boolean) => {
    const socket = getSocket();
    if (isTyping && !isTypingRef.current) {
      socket?.emit('typing:start', { conversationId });
      isTypingRef.current = true;
    } else if (!isTyping && isTypingRef.current) {
      socket?.emit('typing:stop', { conversationId });
      isTypingRef.current = false;
    }
  }, [conversationId]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    let val = e.target.value;

    // Replace emoji shortcuts
    Object.entries(EMOJI_SHORTCUTS).forEach(([shortcut, emoji]) => {
      val = val.replace(new RegExp(shortcut.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), emoji);
    });

    setContent(val);
    emitTyping(true);

    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => emitTyping(false), 2000);
  };

  const sendMessage = useCallback(async (text: string, fileData?: UploadedFile) => {
    const socket = getSocket();
    emitTyping(false);

    const payload: Record<string, unknown> = {
      conversationId,
      content: text || '',
      type: fileData
        ? (fileData.mimeType.startsWith('image/') ? 'image'
          : fileData.mimeType.startsWith('video/') ? 'video'
          : fileData.mimeType.startsWith('audio/') ? 'audio' : 'file')
        : 'text',
      ...(fileData && {
        mediaUrl: fileData.url,
        mediaType: fileData.mimeType,
        mediaSize: fileData.size,
        fileName: fileData.originalName,
      }),
    };

    socket?.emit('message:send', payload);
    setContent('');
    setSuggestions([]);
    setShowSuggestions(false);
    setPendingFile(null);
    inputRef.current?.focus();
  }, [conversationId]);

  const handleSend = async () => {
    if (isSending) return;
    if (!content.trim() && !pendingFile) return;

    setIsSending(true);
    try {
      let uploadedFile: UploadedFile | undefined;

      if (pendingFile) {
        setIsUploading(true);
        const formData = new FormData();
        formData.append('file', pendingFile.file);
        const { data } = await api.post('/upload/media', formData);
        uploadedFile = data.file;
        setIsUploading(false);
      }

      await sendMessage(content.trim(), uploadedFile);
    } catch {
      toast.error('Failed to send message');
    } finally {
      setIsSending(false);
      setIsUploading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Fetch AI suggestions
  const fetchSuggestions = async () => {
    setIsFetchingSuggestions(true);
    try {
      const { messages } = await import('../../store/chatStore').then((m) =>
        ({ messages: m.useChatStore.getState().messages[conversationId] || [] })
      );
      const recent = messages.slice(-5).map((m) => ({
        senderName: m.sender.username,
        content: m.content,
      }));
      const { data } = await api.post('/ai/suggest-replies', { messages: recent });
      setSuggestions(data.suggestions || []);
      setShowSuggestions(true);
    } catch { toast.error('Could not get suggestions'); }
    finally { setIsFetchingSuggestions(false); }
  };

  // Dropzone for file upload
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (files) => {
      const file = files[0];
      if (!file) return;
      const preview = file.type.startsWith('image/') ? URL.createObjectURL(file) : '';
      setPendingFile({ file, preview });
    },
    noClick: true,
    noKeyboard: true,
    maxSize: 50 * 1024 * 1024,
  });

  const handleFileClick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,video/*,audio/*,.pdf,.doc,.docx';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const preview = file.type.startsWith('image/') ? URL.createObjectURL(file) : '';
      setPendingFile({ file, preview });
    };
    input.click();
  };

  return (
    <div className="border-t border-[var(--border)] bg-[var(--surface)] p-3 flex-shrink-0">
      {/* Drag overlay */}
      {isDragActive && (
        <div className="absolute inset-0 z-30 bg-primary-500/20 border-2 border-dashed border-primary-500 rounded-xl flex items-center justify-center">
          <p className="text-primary-400 font-semibold">Drop file to send</p>
        </div>
      )}

      {/* AI Suggestions */}
      <AnimatePresence>
        {showSuggestions && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="flex flex-wrap gap-2 mb-3"
          >
            {suggestions.map((s, i) => (
              <button
                key={i}
                onClick={() => { setContent(s); setShowSuggestions(false); inputRef.current?.focus(); }}
                className="text-xs px-3 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/25
                  text-primary-400 hover:bg-primary-500/20 transition-colors"
              >
                {s}
              </button>
            ))}
            <button onClick={() => setShowSuggestions(false)} className="btn-ghost p-1 rounded-full">
              <X className="w-3 h-3" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* File preview */}
      <AnimatePresence>
        {pendingFile && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3 p-2 rounded-xl bg-[var(--surface2)] border border-[var(--border)] flex items-center gap-3"
          >
            {pendingFile.preview ? (
              <img src={pendingFile.preview} alt="preview" className="w-16 h-12 object-cover rounded-lg" />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-[var(--surface3)] flex items-center justify-center text-2xl">
                📎
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{pendingFile.file.name}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {(pendingFile.file.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
            <button onClick={() => setPendingFile(null)} className="btn-ghost p-1.5 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input row */}
      <div {...getRootProps()} className="flex items-end gap-2">
        <input {...getInputProps()} />

        {/* File attach */}
        <button onClick={handleFileClick} className="btn-ghost p-2.5 rounded-xl flex-shrink-0 mb-0.5" title="Attach file">
          <Paperclip className="w-4 h-4" />
        </button>

        {/* Text area */}
        <div className="flex-1 relative">
          <textarea
            ref={inputRef}
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="Type a message… (Shift+Enter for new line)"
            rows={1}
            className="w-full bg-[var(--surface2)] border border-[var(--border)] rounded-2xl
              px-4 py-2.5 pr-10 text-sm text-[var(--text)] placeholder-[var(--text-subtle)]
              resize-none focus:outline-none focus:border-primary-500/50 focus:ring-1 focus:ring-primary-500/20
              transition-all leading-relaxed"
          />
        </div>

        {/* AI suggestions button */}
        <button
          onClick={fetchSuggestions}
          disabled={isFetchingSuggestions}
          className="btn-ghost p-2.5 rounded-xl flex-shrink-0 mb-0.5 text-primary-400 hover:text-primary-300"
          title="AI reply suggestions"
        >
          <Zap className={`w-4 h-4 ${isFetchingSuggestions ? 'animate-pulse' : ''}`} />
        </button>

        {/* Send */}
        <button
          onClick={handleSend}
          disabled={(!content.trim() && !pendingFile) || isSending}
          className={`p-2.5 rounded-xl flex-shrink-0 mb-0.5 transition-all duration-150
            ${(content.trim() || pendingFile) && !isSending
              ? 'bg-primary-500 text-white hover:bg-primary-600 active:scale-95 shadow-lg shadow-primary-500/25'
              : 'bg-[var(--surface2)] text-[var(--text-subtle)] cursor-not-allowed'}`}
        >
          {isUploading
            ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin block" />
            : <Send className="w-4 h-4" />}
        </button>
      </div>

      <p className="text-[10px] text-[var(--text-subtle)] mt-1.5 ml-1">
        Enter to send · Shift+Enter for new line · :) for emoji shortcuts
      </p>
    </div>
  );
}

