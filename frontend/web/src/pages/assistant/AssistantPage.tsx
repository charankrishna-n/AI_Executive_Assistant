import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Bot, Send, Plus, Trash2, MessageSquare, RefreshCw,
  AlertCircle, Sparkles, FileText, X, ChevronRight, Mail, Calendar,
} from 'lucide-react';
import {
  useConversations, useMessages,
  createConversation, deleteConversation, sendMessageStream,
} from './useAssistant';
import type { Conversation, Message, MessageSource } from './assistant.types';

// ── helpers ───────────────────────────────────────────────────────────────────

const SUGGESTED_PROMPTS = [
  'What emails did I receive today?',
  'What meetings do I have this week?',
  'Summarize my uploaded documents',
  'Am I free tomorrow afternoon?',
];

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDate(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString();
}

// ── Source citations ──────────────────────────────────────────────────────────

function SourceBadge({ source, index }: { source: MessageSource; index: number }) {
  const [open, setOpen] = useState(false);

  const isDoc = source.type === 'document';
  const isEmail = source.type === 'email';
  const isCal = source.type === 'calendar';

  const color = isDoc ? '#3B82F6' : isEmail ? '#10B981' : '#F59E0B';
  const bg = isDoc ? '#EEF2FF' : isEmail ? '#F0FDF4' : '#FFFBEB';
  const border = isDoc ? '#C7D2FE' : isEmail ? '#BBF7D0' : '#FDE68A';
  const Icon = isDoc ? FileText : isEmail ? Mail : Calendar;
  const label = isDoc ? source.document_title : isEmail ? source.email_subject : source.event_title;

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen(o => !o)}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold transition-all hover:opacity-80"
        style={{ background: bg, color, border: `1px solid ${border}` }}
      >
        <Icon size={10} />
        [{index + 1}] {label}
      </button>
      {open && (
        <div className="absolute bottom-full left-0 mb-2 w-72 p-3 rounded-xl z-10 shadow-lg"
          style={{ background: '#fff', border: '1px solid #E2E8F0' }}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold truncate pr-2" style={{ color: '#172033' }}>{label}</p>
            <button onClick={() => setOpen(false)} className="flex-shrink-0">
              <X size={12} style={{ color: '#94A3B8' }} />
            </button>
          </div>
          {isDoc && (
            <>
              <p className="text-xs mb-1" style={{ color: '#94A3B8' }}>{Math.round((source.similarity ?? 0) * 100)}% match</p>
              <p className="text-xs leading-relaxed" style={{ color: '#64748B' }}>{source.chunk_content}</p>
            </>
          )}
          {isEmail && (
            <>
              <p className="text-xs" style={{ color: '#64748B' }}>From: {source.email_from}</p>
              <p className="text-xs" style={{ color: '#64748B' }}>Date: {new Date(source.email_date ?? '').toLocaleString()}</p>
              {source.email_snippet && <p className="text-xs mt-1 leading-relaxed" style={{ color: '#64748B' }}>{source.email_snippet}</p>}
            </>
          )}
          {isCal && (
            <>
              <p className="text-xs" style={{ color: '#64748B' }}>Start: {new Date(source.event_start ?? '').toLocaleString()}</p>
              <p className="text-xs" style={{ color: '#64748B' }}>End: {new Date(source.event_end ?? '').toLocaleString()}</p>
              {source.event_location && <p className="text-xs mt-1" style={{ color: '#64748B' }}>📍 {source.event_location}</p>}
              {source.event_attendees && source.event_attendees.length > 0 && (
                <p className="text-xs mt-1" style={{ color: '#64748B' }}>👥 {source.event_attendees.join(', ')}</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Message bubble ────────────────────────────────────────────────────────────

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === 'user';
  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className="flex items-center justify-center w-8 h-8 rounded-full flex-shrink-0"
        style={isUser
          ? { background: '#EEF2FF', color: '#3B82F6' }
          : { background: 'linear-gradient(110deg,#3B82F6,#7C3AED)', color: '#fff' }
        }
      >
        {isUser ? <span className="text-xs font-bold">U</span> : <Bot size={14} />}
      </div>
      <div className="max-w-[75%] space-y-2">
        <div
          className="px-4 py-3 rounded-2xl text-sm leading-relaxed"
          style={isUser
            ? { background: 'linear-gradient(110deg,#3B82F6,#7C3AED)', color: '#fff', borderRadius: '18px 4px 18px 18px' }
            : { background: '#fff', border: '1px solid #E2E8F0', color: '#172033', borderRadius: '4px 18px 18px 18px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }
          }
        >
          {msg.content}
        </div>
        {msg.sources.length > 0 && (
          <div className="flex flex-wrap gap-1 px-1">
            {msg.sources.map((s, i) => <SourceBadge key={i} source={s} index={i} />)}
          </div>
        )}
        <p className="text-xs px-1" style={{ color: '#94A3B8' }}>{formatTime(msg.created_at)}</p>
      </div>
    </div>
  );
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

interface SidebarProps {
  conversations: Conversation[];
  selectedId: string | null;
  loading: boolean;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}

function Sidebar({ conversations, selectedId, loading, onSelect, onNew, onDelete }: SidebarProps) {
  return (
    <div className="flex flex-col h-full" style={{ borderRight: '1px solid #E2E8F0' }}>
      <div className="p-3 flex-shrink-0">
        <button
          onClick={onNew}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90"
          style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}
        >
          <Plus size={15} /> New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <RefreshCw size={16} className="animate-spin" style={{ color: '#94A3B8' }} />
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 gap-2">
            <MessageSquare size={20} style={{ color: '#CBD5E1' }} />
            <p className="text-xs text-center" style={{ color: '#94A3B8' }}>No conversations yet</p>
          </div>
        ) : (
          conversations.map(conv => (
            <div
              key={conv.id}
              onClick={() => onSelect(conv.id)}
              className="group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all"
              style={{
                background: selectedId === conv.id ? '#EEF2FF' : 'transparent',
                border: `1px solid ${selectedId === conv.id ? '#C7D2FE' : 'transparent'}`,
              }}
            >
              <MessageSquare size={13} style={{ color: selectedId === conv.id ? '#3B82F6' : '#94A3B8', flexShrink: 0 }} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: '#172033' }}>{conv.title}</p>
                <p className="text-xs" style={{ color: '#94A3B8' }}>{formatDate(conv.updated_at)}</p>
              </div>
              <button
                onClick={e => { e.stopPropagation(); onDelete(conv.id); }}
                className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-red-50 flex-shrink-0"
              >
                <Trash2 size={12} style={{ color: '#EF4444' }} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function AssistantPage() {
  const { conversations, loading: convsLoading, refresh: refreshConvs } = useConversations();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { messages, setMessages, loading: msgsLoading } = useMessages(selectedId);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleNew = useCallback(async () => {
    const conv = await createConversation();
    await refreshConvs();
    setSelectedId(conv.id);
    setMessages([]);
  }, [refreshConvs, setMessages]);

  const handleDelete = useCallback(async (id: string) => {
    if (!confirm('Delete this conversation?')) return;
    await deleteConversation(id);
    if (selectedId === id) { setSelectedId(null); setMessages([]); }
    refreshConvs();
  }, [selectedId, refreshConvs, setMessages]);

  const handleSend = useCallback(async (text: string) => {
    if (!text.trim() || sending) return;
    setSendError(null);

    let convId = selectedId;
    if (!convId) {
      const conv = await createConversation(text.trim());
      await refreshConvs();
      setSelectedId(conv.id);
      convId = conv.id;
    }

    // Optimistic user message
    const tempUserMsg: Message = {
      id: `temp-${Date.now()}`,
      conversation_id: convId,
      role: 'user',
      content: text.trim(),
      sources: [],
      created_at: new Date().toISOString(),
    };

    // Streaming assistant placeholder
    const tempAiId = `stream-${Date.now()}`;
    const tempAiMsg: Message = {
      id: tempAiId,
      conversation_id: convId,
      role: 'assistant',
      content: '',
      sources: [],
      created_at: new Date().toISOString(),
    };

    setMessages(prev => [...prev, tempUserMsg, tempAiMsg]);
    setInput('');
    setSending(true);

    try {
      await sendMessageStream(
        convId,
        text.trim(),
        (token) => {
          setMessages(prev => prev.map(m =>
            m.id === tempAiId ? { ...m, content: m.content + token } : m
          ));
        },
        (sources) => {
          setMessages(prev => prev.map(m =>
            m.id === tempAiId ? { ...m, sources } : m
          ));
        },
        (finalMsg) => {
          setMessages(prev => prev.map(m =>
            m.id === tempAiId ? finalMsg : m
          ));
          refreshConvs();
        },
        (err) => setSendError(err)
      );
    } catch (e: any) {
      setSendError(e.message);
      setMessages(prev => prev.filter(m => m.id !== tempAiId && m.id !== tempUserMsg.id));
    } finally {
      setSending(false);
    }
  }, [selectedId, sending, refreshConvs, setMessages]);

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(input); }
  };

  const showSuggestions = !selectedId || messages.length === 0;

  return (
    <div className="max-w-6xl mx-auto" style={{ height: 'calc(100vh - 110px)' }}>
      <div className="flex h-full rounded-2xl overflow-hidden" style={{ border: '1px solid #E2E8F0', background: '#fff' }}>

        {/* Sidebar */}
        <div className="w-64 flex-shrink-0" style={{ background: '#F8FAFF' }}>
          <Sidebar
            conversations={conversations}
            selectedId={selectedId}
            loading={convsLoading}
            onSelect={setSelectedId}
            onNew={handleNew}
            onDelete={handleDelete}
          />
        </div>

        {/* Chat panel */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <div className="flex items-center gap-3 px-5 py-3 flex-shrink-0"
            style={{ borderBottom: '1px solid #E2E8F0', background: '#fff' }}>
            <div className="flex items-center justify-center w-8 h-8 rounded-xl"
              style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}>
              <Bot size={16} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: '#172033' }}>AI Executive Assistant</p>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                <p className="text-xs" style={{ color: '#64748B' }}>Powered by Ollama</p>
              </div>
            </div>
            {selectedId && (
              <button
                onClick={() => { setSelectedId(null); setMessages([]); }}
                className="ml-auto flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg hover:bg-slate-100"
                style={{ color: '#64748B' }}
              >
                <ChevronRight size={12} /> All chats
              </button>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {!selectedId && !msgsLoading && (
              <div className="flex flex-col items-center justify-center h-full gap-4">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
                  style={{ background: 'linear-gradient(135deg,#EEF2FF,#F3E8FF)' }}>
                  <Sparkles size={28} style={{ color: '#7C3AED' }} />
                </div>
                <div className="text-center">
                  <p className="font-bold text-base" style={{ color: '#172033' }}>How can I help you today?</p>
                  <p className="text-sm mt-1" style={{ color: '#64748B' }}>Ask me anything about your documents, emails or calendar.</p>
                </div>
              </div>
            )}

            {msgsLoading && (
              <div className="flex items-center justify-center py-8 gap-2">
                <RefreshCw size={16} className="animate-spin" style={{ color: '#3B82F6' }} />
                <span className="text-sm" style={{ color: '#64748B' }}>Loading messages…</span>
              </div>
            )}

            {messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)}

            {sendError && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl"
                style={{ background: '#FEF2F2', border: '1px solid #FECACA' }}>
                <AlertCircle size={14} style={{ color: '#EF4444' }} />
                <p className="text-sm flex-1" style={{ color: '#EF4444' }}>{sendError}</p>
                <button onClick={() => setSendError(null)}><X size={14} style={{ color: '#EF4444' }} /></button>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Suggested prompts */}
          {showSuggestions && (
            <div className="flex flex-wrap gap-2 px-5 pb-3">
              {SUGGESTED_PROMPTS.map(p => (
                <button key={p} onClick={() => handleSend(p)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all hover:shadow-sm"
                  style={{ background: '#EEF2FF', color: '#3B82F6', border: '1px solid #C7D2FE' }}>
                  <Sparkles size={11} />{p}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="px-5 pb-4 flex-shrink-0">
            <div className="flex items-end gap-3 p-3 rounded-2xl"
              style={{ background: '#F8FAFF', border: '1px solid #E2E8F0' }}>
              <textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Ask me anything… (Enter to send, Shift+Enter for new line)"
                rows={1}
                disabled={sending}
                className="flex-1 resize-none outline-none text-sm leading-relaxed bg-transparent disabled:opacity-50"
                style={{ color: '#172033', maxHeight: '120px' }}
              />
              <button
                onClick={() => handleSend(input)}
                disabled={!input.trim() || sending}
                className="flex items-center justify-center w-9 h-9 rounded-xl flex-shrink-0 text-white transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}
              >
                {sending ? <RefreshCw size={15} className="animate-spin" /> : <Send size={15} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
