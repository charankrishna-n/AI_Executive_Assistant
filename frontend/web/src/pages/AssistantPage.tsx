import { useState, useRef, useEffect } from 'react';
import { Bot, Send, Mic, Paperclip, Sparkles, RotateCcw } from 'lucide-react';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTED_PROMPTS = [
  'Summarize my emails from today',
  'What meetings do I have this week?',
  'Create a task for the project review',
  'Find documents related to Q4 budget',
];

const INITIAL_MESSAGE: Message = {
  id: 0,
  role: 'assistant',
  content: "Hello! I'm your AI Executive Assistant. I can help you manage emails, schedule meetings, summarize documents, and much more. Connect your integrations to unlock my full capabilities.",
};

export default function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const sendMessage = (text: string) => {
    if (!text.trim()) return;
    const userMsg: Message = { id: Date.now(), role: 'user', content: text.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    // Simulate response — real integration in Phase 8
    setTimeout(() => {
      setIsTyping(false);
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        content: 'The AI backend integration is not yet connected. This feature will be available in Phase 8 of the development roadmap.',
      }]);
    }, 1200);
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto" style={{ height: 'calc(100vh - 130px)' }}>

      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-4 rounded-2xl mb-4"
        style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)', boxShadow: '0 4px 20px rgba(59,130,246,0.25)' }}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/20">
            <Bot size={20} className="text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">AI Executive Assistant</p>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
              <p className="text-xs text-white/70">Ready</p>
            </div>
          </div>
        </div>
        <button
          onClick={() => setMessages([INITIAL_MESSAGE])}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white/80 hover:text-white hover:bg-white/15 transition-all"
        >
          <RotateCcw size={13} />
          New chat
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 px-1 pb-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            {/* Avatar */}
            <div
              className="flex items-center justify-center w-8 h-8 rounded-full flex-shrink-0 text-xs font-bold"
              style={
                msg.role === 'assistant'
                  ? { background: 'linear-gradient(110deg, #3B82F6, #7C3AED)', color: '#fff' }
                  : { background: '#EEF2FF', color: '#3B82F6' }
              }
            >
              {msg.role === 'assistant' ? <Bot size={14} /> : 'U'}
            </div>

            {/* Bubble */}
            <div
              className="max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed"
              style={
                msg.role === 'assistant'
                  ? { background: '#FFFFFF', border: '1px solid #E2E8F0', color: '#172033', borderRadius: '4px 18px 18px 18px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }
                  : { background: 'linear-gradient(110deg, #3B82F6, #7C3AED)', color: '#fff', borderRadius: '18px 4px 18px 18px' }
              }
            >
              {msg.content}
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {isTyping && (
          <div className="flex gap-3">
            <div
              className="flex items-center justify-center w-8 h-8 rounded-full flex-shrink-0"
              style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }}
            >
              <Bot size={14} className="text-white" />
            </div>
            <div
              className="px-4 py-3 rounded-2xl flex items-center gap-1"
              style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '4px 18px 18px 18px' }}
            >
              {[0, 1, 2].map(i => (
                <span
                  key={i}
                  className="w-2 h-2 rounded-full animate-bounce"
                  style={{ background: '#94A3B8', animationDelay: `${i * 0.15}s` }}
                />
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggested prompts */}
      {messages.length === 1 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {SUGGESTED_PROMPTS.map(p => (
            <button
              key={p}
              onClick={() => sendMessage(p)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all hover:shadow-sm hover:-translate-y-0.5"
              style={{ background: '#EEF2FF', color: '#3B82F6', border: '1px solid #C7D2FE' }}
            >
              <Sparkles size={11} />
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div
        className="flex items-end gap-3 p-3 rounded-2xl"
        style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
      >
        <button
          className="flex items-center justify-center w-9 h-9 rounded-xl flex-shrink-0 transition-all hover:scale-105"
          style={{ background: '#F5F7FB', color: '#64748B' }}
          title="Attach file"
        >
          <Paperclip size={16} />
        </button>

        <textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Ask me anything... (Enter to send, Shift+Enter for new line)"
          rows={1}
          className="flex-1 resize-none outline-none text-sm leading-relaxed bg-transparent"
          style={{ color: '#172033', maxHeight: '120px' }}
        />

        <button
          className="flex items-center justify-center w-9 h-9 rounded-xl flex-shrink-0 transition-all hover:scale-105"
          style={{ background: '#F5F7FB', color: '#64748B' }}
          title="Voice input"
        >
          <Mic size={16} />
        </button>

        <button
          onClick={() => sendMessage(input)}
          disabled={!input.trim()}
          className="flex items-center justify-center w-9 h-9 rounded-xl flex-shrink-0 text-white transition-all hover:opacity-90 hover:scale-105 disabled:opacity-40 disabled:cursor-not-allowed disabled:scale-100"
          style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }}
          title="Send"
        >
          <Send size={15} />
        </button>
      </div>
    </div>
  );
}
