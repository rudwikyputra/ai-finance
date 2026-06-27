'use client';

import { useState, useRef, useEffect } from 'react';

interface Message {
  id: string;
  role: string;
  content: string;
  created_at?: string;
}

interface ChatAreaProps {
  messages: Message[];
  loading: boolean;
  onSend: (msg: string) => void;
  onStop: () => void;
  streaming: boolean;
  onMenuClick?: () => void;
}

export default function ChatArea({ messages, loading, onSend, onStop, streaming, onMenuClick }: ChatAreaProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px';
    }
  }, [input]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || loading) return;
    onSend(input.trim());
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--bg-primary)] min-w-0">
      {/* Mobile header */}
      <div className="md:hidden flex items-center gap-3 px-4 py-2.5 border-b border-[var(--border)] bg-[var(--bg-secondary)] flex-shrink-0">
        <button onClick={onMenuClick} className="p-1.5 hover:bg-[var(--bg-hover)] rounded-lg">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 12h18M3 6h18M3 18h18"/>
          </svg>
        </button>
        <div className="flex items-center gap-2">
          <span className="text-lg">💰</span>
          <span className="font-semibold text-sm">AI Finance</span>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
          <span className="text-[10px] text-[var(--text-muted)]">DeepSeek</span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4">
              <div className="text-5xl sm:text-6xl mb-4">💰</div>
              <h1 className="text-xl sm:text-2xl font-semibold mb-2">AI Finance</h1>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-md">
                Asisten keuangan pribadi kamu. Tanya tips finansial, catat pengeluaran, atau minta rekap keuangan.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 mt-6 sm:mt-8 w-full max-w-lg">
                {[
                  { icon: '💡', text: 'Tips nabung 50/30/20?' },
                  { icon: '📝', text: 'Catat pengeluaran Rp50.000' },
                  { icon: '📊', text: 'Rekap bulan ini' },
                  { icon: '📈', text: 'Cara mulai investasi?' },
                ].map((s, i) => (
                  <button
                    key={i}
                    onClick={() => onSend(s.text)}
                    className="flex items-center gap-2 p-3 border border-[var(--border)] rounded-xl hover:bg-[var(--bg-tertiary)] text-left text-sm transition-colors"
                  >
                    <span>{s.icon}</span>
                    <span className="text-[var(--text-secondary)] truncate">{s.text}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-1 sm:space-y-2">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`message-enter flex gap-2 sm:gap-3 p-2 sm:p-3 rounded-xl ${
                    msg.role === 'user'
                      ? 'bg-[var(--user-bubble)] sm:ml-12 ml-4'
                      : 'bg-[var(--assistant-bubble)] sm:mr-12 mr-4'
                  }`}
                >
                  <div className={`flex-shrink-0 w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-xs sm:text-sm ${
                    msg.role === 'user'
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                  }`}>
                    {msg.role === 'user' ? 'U' : 'AI'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-medium mb-0.5 sm:mb-1 text-[var(--text-muted)]">
                      {msg.role === 'user' ? 'Kamu' : 'AI Finance'}
                    </div>
                    <div className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                      {renderMessageContent(msg.content)}
                    </div>
                  </div>
                </div>
              ))}

              {loading && (
                <div className="message-enter flex gap-3 p-3 rounded-xl sm:mr-12 mr-4">
                  <div className="flex-shrink-0 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center text-xs sm:text-sm">
                    AI
                  </div>
                  <div className="flex items-center gap-1 py-2">
                    <span className="typing-dot w-2 h-2 rounded-full bg-[var(--text-muted)] inline-block"></span>
                    <span className="typing-dot w-2 h-2 rounded-full bg-[var(--text-muted)] inline-block"></span>
                    <span className="typing-dot w-2 h-2 rounded-full bg-[var(--text-muted)] inline-block"></span>
                  </div>
                </div>
              )}

              <div ref={endRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input */}
      <div className="border-t border-[var(--border)] p-2 sm:p-4 pb-16 sm:pb-4">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          <div className="relative flex items-end gap-2 bg-[var(--bg-tertiary)] rounded-2xl border border-[var(--border)] focus-within:border-[var(--accent)] transition-colors">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Tanya soal keuangan, catat pengeluaran..."
              rows={1}
              className="flex-1 bg-transparent text-xs sm:text-sm outline-none px-3 sm:px-4 py-2.5 sm:py-3 resize-none max-h-[200px] placeholder:text-[var(--text-muted)]"
              disabled={loading}
            />
            {streaming ? (
              <button
                type="button"
                onClick={onStop}
                className="flex-shrink-0 mr-1.5 sm:mr-2 mb-1 sm:mb-1.5 p-1.5 sm:p-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors"
                title="Stop"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="flex-shrink-0 mr-1.5 sm:mr-2 mb-1 sm:mb-1.5 p-1.5 sm:p-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-30 disabled:cursor-not-allowed text-white transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
                </svg>
              </button>
            )}
          </div>
          <p className="text-[10px] sm:text-xs text-[var(--text-muted)] text-center mt-1.5 sm:mt-2">
            AI Finance dapat melakukan kesalahan. Verifikasi info penting.
          </p>
        </form>
      </div>
    </div>
  );
}

function renderMessageContent(content: string) {
  let text = content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
  text = text.replace(/`([^`]+)`/g, '<code class="bg-[var(--bg-tertiary)] px-1.5 py-0.5 rounded text-xs font-mono text-[var(--accent)]">$1</code>');
  text = text.replace(/\n/g, '<br/>');

  text = text.replace(/\[CATAT:[^\]]+\]/g, (match) => {
    const parts = match.slice(7, -1).split('|');
    const type = parts[0];
    const amount = parts[1];
    const category = parts[2];
    return `<span class="inline-block px-2 py-0.5 rounded bg-yellow-900/30 text-yellow-400 text-xs font-mono">📝 ${type === 'income' ? 'Pemasukan' : 'Pengeluaran'}: Rp${parseFloat(amount).toLocaleString('id-ID')} (${category})</span>`;
  });

  text = text.replace(/\[REKAP:[^\]]+\]/g, (match) => {
    const period = match.slice(7, -1);
    const labels: Record<string, string> = { daily: 'Harian', weekly: 'Mingguan', monthly: 'Bulanan', mtd: 'MTD' };
    return `<span class="inline-block px-2 py-0.5 rounded bg-blue-900/30 text-blue-400 text-xs font-mono">📊 Rekap ${labels[period] || period}</span>`;
  });

  return <span dangerouslySetInnerHTML={{ __html: text }} />;
}
