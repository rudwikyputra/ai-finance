'use client';

import { useState, useCallback, useRef } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import ChatArea from '@/components/ChatArea';
import { apiPost, apiStream } from '@/lib/api';

interface Message {
  id: string;
  role: string;
  content: string;
  created_at?: string;
}

export default function Home() {
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingNewChat, setPendingNewChat] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadMessages = useCallback(async (convId: string) => {
    try {
      const data = await fetch(`/api/chat/conversations/${convId}/messages`).then(r => r.json());
      setMessages(data.messages || []);
    } catch {
      setMessages([]);
    }
  }, []);

  const handleNewChat = useCallback(() => {
    // Just clear the view, don't create conversation yet
    setActiveConvId(null);
    setMessages([]);
    setPendingNewChat(true);
  }, []);

  const handleSelectConv = useCallback(async (id: string) => {
    setActiveConvId(id);
    setLoading(true);
    await loadMessages(id);
    setLoading(false);
  }, [loadMessages]);

  const handleSend = useCallback(async (text: string) => {
    if (!activeConvId) {
      // Create conversation only when user actually sends a message
      try {
        const data = await apiPost('/api/chat/conversations', { title: 'Chat Baru' });
        const newId = data.conversation.id;
        setActiveConvId(newId);
        setPendingNewChat(false);
        sendMessage(newId, text);
        return;
      } catch (err) {
        console.error('Failed to create conversation', err);
        return;
      }
    }
    sendMessage(activeConvId, text);
  }, [activeConvId]);

  const sendMessage = async (convId: string, text: string) => {
    const tempUserMsg: Message = { id: 'temp-' + Date.now(), role: 'user', content: text };
    setMessages(prev => [...prev, tempUserMsg]);
    setLoading(true);
    setStreaming(true);

    const abortController = new AbortController();
    abortRef.current = abortController;

    try {
      const streamMatch = !text.includes('[REKAP:') && !text.includes('[CATAT:');

      if (streamMatch) {
        const tempAiMsg: Message = { id: 'temp-ai-' + Date.now(), role: 'assistant', content: '' };
        setMessages(prev => [...prev, tempAiMsg]);

        apiStream(
          `/api/chat/conversations/${convId}/messages/stream`,
          { message: text },
          (chunk) => {
            setMessages(prev => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.role === 'assistant' && last.id === tempAiMsg.id) {
                updated[updated.length - 1] = { ...last, content: last.content + chunk };
              }
              return updated;
            });
          },
          () => {
            setLoading(false);
            setStreaming(false);
            loadMessages(convId);
          },
          (err) => {
            console.error('Stream error:', err);
            setLoading(false);
            setStreaming(false);
          }
        );
      } else {
        const data = await apiPost(`/api/chat/conversations/${convId}/messages`, { message: text });
        setMessages(prev => [...prev, data.message]);
        setLoading(false);
        setStreaming(false);
      }
    } catch (err) {
      console.error('Send error:', err);
      setLoading(false);
      setStreaming(false);
    }
  };

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    setLoading(false);
    setStreaming(false);
  }, []);

  return (
    <div className="flex flex-col h-dvh">
      <Navbar onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} sidebarOpen={sidebarOpen} />
      <div className="flex flex-1 min-h-0">
        <Sidebar
          activeId={activeConvId}
          onSelect={handleSelectConv}
          onNew={handleNewChat}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
        <ChatArea
          messages={messages}
          loading={loading}
          onSend={handleSend}
          onStop={handleStop}
          streaming={streaming}
          onMenuClick={() => setSidebarOpen(!sidebarOpen)}
        />
      </div>
    </div>
  );
}
