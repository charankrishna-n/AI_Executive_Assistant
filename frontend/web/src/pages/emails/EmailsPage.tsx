import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Mail, Search, RefreshCw, LogOut, Loader2, AlertCircle, Inbox, ExternalLink } from 'lucide-react';
import Card from '../../components/ui/Card';
import { api } from '../../lib/api';
import { useEmailStatus, useEmailList } from './useEmail';
import type { EmailMessage } from './useEmail';

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

function extractName(from: string): string {
  const match = from.match(/^"?([^"<]+)"?\s*</);
  return match ? match[1].trim() : from.split('@')[0];
}

export default function EmailsPage() {
  const [searchParams] = useSearchParams();
  const { status, loading: statusLoading, refresh: refreshStatus } = useEmailStatus();
  const { messages, loading: listLoading, error: listError, refetch } = useEmailList();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<EmailMessage | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Handle OAuth callback redirect
  useEffect(() => {
    const connected = searchParams.get('connected');
    const error = searchParams.get('error');
    if (connected === 'true') refreshStatus();
    if (error) alert(`Gmail connection failed: ${decodeURIComponent(error)}`);
  }, [searchParams, refreshStatus]);

  // Load inbox when connected
  useEffect(() => {
    if (status?.connected) refetch();
  }, [status?.connected, refetch]);

  async function handleConnect() {
    try {
      const res = await api.get<{ success: boolean; data: { authUrl: string } }>('/oauth/google/email/connect');
      window.location.href = res.data.authUrl;
    } catch (e: any) {
      alert(e.message);
    }
  }

  async function handleDisconnect() {
    if (!confirm('Disconnect Gmail? This will remove your stored credentials.')) return;
    await api.post('/oauth/google/email/disconnect');
    refreshStatus();
    setSelectedId(null);
    setSelectedMessage(null);
  }

  async function handleSelectMessage(id: string) {
    setSelectedId(id);
    setDetailLoading(true);
    try {
      const res = await api.get<{ success: boolean; data: EmailMessage }>(`/oauth/google/email/messages/${id}`);
      setSelectedMessage(res.data);
      // Mark as read
      if (res.data.isUnread) {
        await api.patch(`/oauth/google/email/messages/${id}/read`, { unread: false });
        refetch();
      }
    } catch {
      setSelectedMessage(null);
    } finally {
      setDetailLoading(false);
    }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    refetch(searchQuery);
  }

  if (statusLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={24} className="animate-spin" style={{ color: '#3B82F6' }} />
      </div>
    );
  }

  // Not connected
  if (!status?.connected) {
    return (
      <div className="max-w-6xl mx-auto space-y-5">
        <div>
          <h2 className="text-lg font-bold" style={{ color: '#172033' }}>Emails</h2>
          <p className="text-sm" style={{ color: '#64748B' }}>Manage and prioritize your inbox</p>
        </div>
        <Card>
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex items-center justify-center w-20 h-20 rounded-2xl mb-6" style={{ background: '#EFF6FF' }}>
              <Mail size={32} style={{ color: '#3B82F6' }} />
            </div>
            <h3 className="text-xl font-bold mb-2" style={{ color: '#172033' }}>Connect Gmail</h3>
            <p className="text-sm mb-8 max-w-sm" style={{ color: '#64748B' }}>
              Connect your Gmail account to manage emails, get AI-powered summaries and smart prioritization.
            </p>
            <button
              onClick={handleConnect}
              className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 hover:scale-105"
              style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }}
            >
              <ExternalLink size={16} />
              Connect Gmail Account
            </button>
            <p className="text-xs mt-4" style={{ color: '#94A3B8' }}>
              You'll be redirected to Google to authorize access.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  // Connected — show inbox
  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: '#172033' }}>Emails</h2>
          <p className="text-sm" style={{ color: '#64748B' }}>
            Connected as <span className="font-medium" style={{ color: '#3B82F6' }}>{status.emailAddress}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all hover:bg-[#F5F7FB]"
            style={{ border: '1px solid #E2E8F0', color: '#64748B' }}
          >
            <RefreshCw size={14} className={listLoading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={handleDisconnect}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all hover:bg-red-50 hover:text-red-500"
            style={{ border: '1px solid #E2E8F0', color: '#64748B' }}
          >
            <LogOut size={14} />
            Disconnect
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4" style={{ height: 'calc(100vh - 200px)' }}>
        {/* Message list */}
        <div className="lg:col-span-2 flex flex-col gap-3 overflow-hidden">
          {/* Search */}
          <form onSubmit={handleSearch}>
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: '#F5F7FB', border: '1px solid #E2E8F0' }}>
              <Search size={14} style={{ color: '#94A3B8' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search emails..."
                className="bg-transparent text-sm outline-none flex-1"
                style={{ color: '#172033' }}
              />
            </div>
          </form>

          {/* List */}
          <Card padding="p-0" className="flex-1 overflow-y-auto">
            {listLoading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 size={20} className="animate-spin" style={{ color: '#3B82F6' }} />
              </div>
            )}
            {listError && (
              <div className="flex items-center gap-2 p-4 m-3 rounded-xl" style={{ background: '#FEF2F2', color: '#EF4444' }}>
                <AlertCircle size={16} />
                <p className="text-sm">{listError}</p>
              </div>
            )}
            {!listLoading && !listError && messages.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12 text-center px-4">
                <Inbox size={28} style={{ color: '#CBD5E1' }} className="mb-2" />
                <p className="text-sm font-medium" style={{ color: '#172033' }}>No messages</p>
                <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>Your inbox is empty</p>
              </div>
            )}
            {messages.map(msg => (
              <button
                key={msg.id}
                onClick={() => handleSelectMessage(msg.id)}
                className="w-full text-left px-4 py-3 transition-colors hover:bg-[#F5F7FB] border-b"
                style={{
                  borderColor: '#F1F5F9',
                  background: selectedId === msg.id ? '#EEF2FF' : undefined,
                }}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <span className={`text-sm truncate ${msg.isUnread ? 'font-semibold' : 'font-medium'}`} style={{ color: '#172033' }}>
                    {extractName(msg.from)}
                  </span>
                  <span className="text-xs flex-shrink-0" style={{ color: '#94A3B8' }}>{formatDate(msg.date)}</span>
                </div>
                <p className={`text-xs truncate mb-0.5 ${msg.isUnread ? 'font-medium' : ''}`} style={{ color: msg.isUnread ? '#172033' : '#64748B' }}>
                  {msg.subject}
                </p>
                <p className="text-xs truncate" style={{ color: '#94A3B8' }}>{msg.snippet}</p>
                {msg.isUnread && (
                  <span className="inline-block w-2 h-2 rounded-full mt-1" style={{ background: '#3B82F6' }} />
                )}
              </button>
            ))}
          </Card>
        </div>

        {/* Message detail */}
        <Card className="lg:col-span-3 overflow-y-auto" padding="p-0">
          {!selectedId && (
            <div className="flex flex-col items-center justify-center h-full py-16 text-center px-4">
              <Mail size={32} style={{ color: '#CBD5E1' }} className="mb-3" />
              <p className="text-sm font-medium" style={{ color: '#172033' }}>Select an email to read</p>
            </div>
          )}
          {selectedId && detailLoading && (
            <div className="flex items-center justify-center h-full">
              <Loader2 size={20} className="animate-spin" style={{ color: '#3B82F6' }} />
            </div>
          )}
          {selectedMessage && !detailLoading && (
            <div className="p-6">
              <h3 className="text-base font-bold mb-4" style={{ color: '#172033' }}>{selectedMessage.subject}</h3>
              <div className="space-y-1 mb-6 pb-6" style={{ borderBottom: '1px solid #E2E8F0' }}>
                <p className="text-sm"><span style={{ color: '#94A3B8' }}>From: </span><span style={{ color: '#172033' }}>{selectedMessage.from}</span></p>
                <p className="text-sm"><span style={{ color: '#94A3B8' }}>To: </span><span style={{ color: '#172033' }}>{selectedMessage.to.join(', ')}</span></p>
                <p className="text-sm"><span style={{ color: '#94A3B8' }}>Date: </span><span style={{ color: '#172033' }}>{selectedMessage.date}</span></p>
              </div>
              {selectedMessage.bodyHtml ? (
                <div
                  className="text-sm prose max-w-none"
                  style={{ color: '#172033' }}
                  dangerouslySetInnerHTML={{ __html: selectedMessage.bodyHtml }}
                />
              ) : (
                <pre className="text-sm whitespace-pre-wrap font-sans" style={{ color: '#172033' }}>
                  {selectedMessage.body || selectedMessage.snippet}
                </pre>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
