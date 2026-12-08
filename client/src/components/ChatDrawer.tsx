import { useVisualViewportHeight } from '../utils/useVisualViewport';
import { useEffect, useRef, useState } from 'react';
import {
  X,
  MessageSquare,
  Send,
  Package,
  User as UserIcon,
  MailCheck,
  ChevronLeft,
  Pin,
  PinOff,
  Trash2,
} from 'lucide-react';
import { api, formatDateTime, getStoredToken } from '../api';
import { useAuth } from '../context/AuthContext';
import type {
  ChatMessage,
  DirectChatThread,
  OrderChatThread,
} from '../types';

interface ChatDrawerProps {
  onClose: () => void;
  onUnreadChange: (totalUnread: number) => void;
  initialOrderId?: string;
}

function ChatAvatar({ name, avatarUrl, size = 'sm' }: { name?: string | null; avatarUrl?: string | null; size?: 'xs' | 'sm' | 'md' }) {
  const parts = String(name || 'U').trim().split(/\s+/).filter(Boolean);
  const initials = parts.length === 0 ? 'U' : parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  const sizeCls = size === 'xs' ? 'w-7 h-7 text-[10px]' : size === 'md' ? 'w-9 h-9 text-xs' : 'w-8 h-8 text-[11px]';
  return (
    <div className={`${sizeCls} rounded-full border border-[#009C3B]/30 dark:border-[#1D3B24] bg-emerald-50 dark:bg-[#08140B] flex items-center justify-center shrink-0 overflow-hidden font-extrabold text-[#0E3801] dark:text-[#99F90C]`}>
      {avatarUrl ? (
        <img src={avatarUrl} alt={name || 'Avatar'} className="w-full h-full object-cover" />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}

export function ChatDrawer({
  onClose,
  onUnreadChange,
  initialOrderId,
}: ChatDrawerProps) {
  const { user } = useAuth();
  const vvHeight = useVisualViewportHeight();
  const [tab, setTab] = useState<'ORDER' | 'DIRECT'>('ORDER');
  const [orderThreads, setOrderThreads] = useState<OrderChatThread[]>([]);
  const [directThreads, setDirectThreads] = useState<DirectChatThread[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    initialOrderId || null
  );
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  async function loadThreads() {
    setLoadingThreads(true);
    try {
      const res = await api.getChatThreads();
      setOrderThreads(res.orderThreads);
      setDirectThreads(res.directThreads);
      onUnreadChange(res.totalUnread);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar conversas.');
    } finally {
      setLoadingThreads(false);
    }
  }

  async function loadMessages(params: { orderId?: string; peerId?: string }) {
    setLoadingMsgs(true);
    setError('');
    try {
      const res = await api.getChatMessages(params);
      setMessages(res.messages);
      await loadThreads();
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar mensagens.');
    } finally {
      setLoadingMsgs(false);
    }
  }

  const selectedOrderRef = useRef<string | null>(selectedOrderId);
  const selectedPeerRef = useRef<string | null>(selectedPeerId);
  selectedOrderRef.current = selectedOrderId;
  selectedPeerRef.current = selectedPeerId;

  useEffect(() => {
    loadThreads();
    const token = getStoredToken();
    if (!token) return;

    let es: EventSource | null = null;
    let cancelled = false;

    api
      .getSseTicket()
      .then(({ ticket }) => {
        if (cancelled || !ticket) return;
        es = new EventSource(`/api/chat/stream?ticket=${encodeURIComponent(ticket)}`);
        es.addEventListener('chat_message', (ev) => {
          try {
            const parsed = JSON.parse((ev as MessageEvent).data || '{}');
            const msg: ChatMessage | undefined = parsed.message;
            if (!msg) return;

            const curOrder = selectedOrderRef.current;
            const curPeer = selectedPeerRef.current;
            const matchesOrder =
              Boolean(curOrder) && msg.type === 'ORDER' && msg.order_id === curOrder;
            const matchesDirect =
              Boolean(curPeer) &&
              msg.type === 'DIRECT' &&
              (msg.sender_id === curPeer || msg.recipient_id === curPeer);

            if (matchesOrder || matchesDirect) {
              setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
            }
            loadThreads();
          } catch {
            // ignore malformed SSE payload
          }
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (es) es.close();
    };
  }, []);

  useEffect(() => {
    if (selectedOrderId) {
      loadMessages({ orderId: selectedOrderId });
    } else if (selectedPeerId) {
      loadMessages({ peerId: selectedPeerId });
    }
  }, [selectedOrderId, selectedPeerId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (!selectedOrderId && !selectedPeerId) return;

    setSending(true);
    setError('');
    setNotice('');
    try {
      const res = await api.sendChatMessage({
        orderId: selectedOrderId || undefined,
        peerId: selectedPeerId || undefined,
        text: trimmed,
      });
      setText('');
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      if (res.emailLogs && res.emailLogs.length > 0) {
        const recipients = res.emailLogs.map((l) => l.to).join(', ');
        setNotice(`Aviso por e-mail registrado para: ${recipients}`);
      }
      await loadThreads();
    } catch (err: any) {
      setError(err.message || 'Erro ao enviar mensagem.');
    } finally {
      setSending(false);
    }
  }

  const activeOrder = orderThreads.find((t) => t.order_id === selectedOrderId);
  const activePeer = directThreads.find((t) => t.peer.id === selectedPeerId);
  const hasSelection = Boolean(selectedOrderId || selectedPeerId);

  async function handleTogglePin(params: { orderId?: string; peerId?: string; pinned: boolean }) {
    try {
      await api.pinChatThread(params);
      await loadThreads();
    } catch (err: any) {
      setError(err.message || 'Erro ao fixar conversa.');
    }
  }

  async function handleDeleteConversation(params: { orderId?: string; peerId?: string }) {
    if (!window.confirm('Apagar todas as mensagens desta conversa?')) return;
    try {
      await api.deleteChatMessages(params);
      setMessages([]);
      setNotice('Conversa apagada.');
      await loadThreads();
    } catch (err: any) {
      setError(err.message || 'Erro ao apagar conversa.');
    }
  }

  const orderUnreadTotal = orderThreads.reduce((a, b) => a + b.unread_count, 0);
  const directUnreadTotal = directThreads.reduce((a, b) => a + b.unread_count, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-[#0E3801]/40 dark:bg-black/70 backdrop-blur-xs overflow-hidden">
      <div style={vvHeight ? { height: vvHeight } : undefined} className="bg-white dark:bg-[#0F2414] w-full max-w-3xl min-w-0 h-[100dvh] shadow-2xl flex flex-col border-l border-[#E6E6E6] dark:border-[#1D3B24] overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-4 pb-3.5 sm:pb-4 border-b border-[#E6E6E6] dark:border-[#1D3B24] flex items-center justify-between bg-[#F5F5F5] dark:bg-[#08140B] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#009C3B] dark:bg-[#00A63C] text-white flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] truncate">
                Chat Interno & Avisos por E-mail
              </h2>
              <p className="text-xs text-[#4D4D4D] dark:text-[#9DB8A3] line-clamp-1">
                Comunicação por pedido ou direta com notificação automática por e-mail.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-[#4D4D4D] dark:text-[#F2F7F3] hover:bg-white dark:hover:bg-[#132D19] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden">
          {/* Left thread list */}
          <div
            className={`${
              hasSelection ? 'hidden sm:flex' : 'flex'
            } w-full sm:w-72 min-h-0 border-r border-[#E6E6E6] dark:border-[#1D3B24] flex-col bg-white dark:bg-[#0F2414]`}
          >
            <div className="p-2.5 border-b border-[#E6E6E6] dark:border-[#1D3B24] flex gap-1.5 bg-[#F5F5F5] dark:bg-[#08140B]">
              <button
                type="button"
                onClick={() => {
                  setTab('ORDER');
                  setSelectedPeerId(null);
                }}
                className={`min-h-[40px] flex-1 py-2 px-2 rounded-full text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  tab === 'ORDER'
                    ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white'
                    : 'text-[#4D4D4D] dark:text-[#9DB8A3] hover:bg-white dark:hover:bg-[#132D19]'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                Pedidos
                {orderUnreadTotal > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#99F90C] text-[#0E3801] text-[10px] font-extrabold">
                    {orderUnreadTotal}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('DIRECT');
                  setSelectedOrderId(null);
                }}
                className={`min-h-[40px] flex-1 py-2 px-2 rounded-full text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  tab === 'DIRECT'
                    ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white'
                    : 'text-[#4D4D4D] dark:text-[#9DB8A3] hover:bg-white dark:hover:bg-[#132D19]'
                }`}
              >
                <UserIcon className="w-3.5 h-3.5" />
                Direto
                {directUnreadTotal > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#99F90C] text-[#0E3801] text-[10px] font-extrabold">
                    {directUnreadTotal}
                  </span>
                )}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#E6E6E6] dark:divide-[#1D3B24]">
              {loadingThreads ? (
                <div className="p-6 text-center text-xs text-[#4D4D4D] dark:text-[#9DB8A3]">
                  Carregando conversas...
                </div>
              ) : tab === 'ORDER' ? (
                orderThreads.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#4D4D4D] dark:text-[#9DB8A3]">
                    Nenhum pedido disponível.
                  </div>
                ) : (
                  orderThreads.map((t) => {
                    const active = selectedOrderId === t.order_id;
                    return (
                      <button
                        type="button"
                        key={t.order_id}
                        onClick={() => {
                          setSelectedPeerId(null);
                          setSelectedOrderId(t.order_id);
                          setNotice('');
                        }}
                        className={`w-full text-left p-3.5 hover:bg-[#F5F5F5] dark:hover:bg-[#132D19] transition-colors cursor-pointer ${
                          active ? 'bg-emerald-50 dark:bg-[#132D19] border-l-4 border-[#009C3B] dark:border-[#99F90C]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#0E3801] dark:text-[#99F90C] inline-flex items-center gap-1">
                            {t.pinned && <Pin className="w-3 h-3 text-[#009C3B] dark:text-[#99F90C]" />}
                            {t.client_code
                              ? `${t.client_code}${t.code ? ` • ${t.code}` : ''}`
                              : t.code || 'Sem código'}
                          </span>
                          {t.unread_count > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-[10px] font-extrabold">
                              {t.unread_count}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-[#1A1A1A] dark:text-[#F2F7F3] truncate mt-0.5">
                          {t.client_name}
                          {t.client_store ? ` — ${t.client_store}` : ''}
                        </div>
                        <div className="text-[11px] text-[#4D4D4D] dark:text-[#9DB8A3] truncate mt-1">
                          {t.last_message
                            ? `${t.last_message.sender_name}: ${t.last_message.text}`
                            : 'Nenhuma mensagem ainda'}
                        </div>
                      </button>
                    );
                  })
                )
              ) : directThreads.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#4D4D4D] dark:text-[#9DB8A3]">
                  Nenhum contato disponível.
                </div>
              ) : (
                directThreads.map((t) => {
                  const active = selectedPeerId === t.peer.id;
                  return (
                    <button
                      type="button"
                      key={t.peer.id}
                      onClick={() => {
                        setSelectedOrderId(null);
                        setSelectedPeerId(t.peer.id);
                        setNotice('');
                      }}
                      className={`w-full text-left p-3.5 hover:bg-[#F5F5F5] dark:hover:bg-[#132D19] transition-colors cursor-pointer flex items-start gap-2.5 ${
                        active ? 'bg-emerald-50 dark:bg-[#132D19] border-l-4 border-[#009C3B] dark:border-[#99F90C]' : ''
                      }`}
                    >
                      <ChatAvatar name={t.peer.name} avatarUrl={t.peer.avatar_url} size="md" />
                      {activePeer && (
                    <ChatAvatar name={activePeer.peer.name} avatarUrl={activePeer.peer.avatar_url} size="md" />
                  )}
                  <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] truncate inline-flex items-center gap-1">
                            {t.pinned && <Pin className="w-3 h-3 text-[#009C3B] dark:text-[#99F90C] shrink-0" />}
                            {t.peer.name}
                          </span>
                          {t.unread_count > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-[10px] font-extrabold">
                              {t.unread_count}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#009C3B] dark:text-[#99F90C]">
                          {t.peer.role} • {t.peer.company_name}
                        </div>
                        <div className="text-[11px] text-[#4D4D4D] dark:text-[#9DB8A3] truncate mt-1">
                          {t.last_message
                            ? t.last_message.text
                            : 'Iniciar conversa direta'}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right conversation pane */}
          <div
            className={`${
              hasSelection ? 'flex' : 'hidden sm:flex'
            } flex-1 min-w-0 min-h-0 flex-col bg-[#F5F5F5]/60 dark:bg-[#08140B]`}
          >
            {!hasSelection ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#4D4D4D] dark:text-[#9DB8A3]">
                <MessageSquare className="w-10 h-10 text-[#009C3B]/40 dark:text-[#99F90C]/40 mb-3" />
                <div className="text-sm font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">
                  Selecione uma conversa
                </div>
                <p className="text-xs max-w-xs mt-1">
                  Escolha um pedido ou um contato na lista ao lado para trocar mensagens e
                  disparar notificações por e-mail.
                </p>
              </div>
            ) : (
              <>
                <div className="px-4 py-3 bg-white dark:bg-[#0F2414] border-b border-[#E6E6E6] dark:border-[#1D3B24] flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOrderId(null);
                      setSelectedPeerId(null);
                    }}
                    className="sm:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full hover:bg-[#F5F5F5] dark:hover:bg-[#132D19] text-[#1A1A1A] dark:text-[#F2F7F3]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {activePeer && (
                    <ChatAvatar name={activePeer.peer.name} avatarUrl={activePeer.peer.avatar_url} size="md" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] truncate">
                      {activeOrder
                        ? `${activeOrder.code || 'Sem código'} — ${activeOrder.client_name}`
                        : activePeer
                        ? activePeer.peer.name
                        : ''}
                    </div>
                    <div className="text-[11px] text-[#4D4D4D] dark:text-[#9DB8A3] truncate">
                      {activeOrder
                        ? `Chat do Pedido • ${activeOrder.cliche_code || activeOrder.status}`
                        : activePeer
                        ? `${activePeer.peer.role} • ${activePeer.peer.email}`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleTogglePin({
                          orderId: activeOrder?.order_id,
                          peerId: activePeer?.peer.id,
                          pinned: !(activeOrder?.pinned || activePeer?.pinned),
                        })
                      }
                      title={activeOrder?.pinned || activePeer?.pinned ? 'Desafixar conversa' : 'Fixar conversa'}
                      aria-label={activeOrder?.pinned || activePeer?.pinned ? 'Desafixar conversa' : 'Fixar conversa'}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[#4D4D4D] dark:text-[#9DB8A3] hover:text-[#009C3B] dark:hover:text-[#99F90C] cursor-pointer"
                    >
                      {activeOrder?.pinned || activePeer?.pinned ? (
                        <PinOff className="w-4 h-4" />
                      ) : (
                        <Pin className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteConversation({
                          orderId: activeOrder?.order_id,
                          peerId: activePeer?.peer.id,
                        })
                      }
                      title="Apagar conversa"
                      aria-label="Apagar conversa"
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-full border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 sm:p-4 space-y-3">
                  {error && (
                    <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                      {error}
                    </div>
                  )}
                  {loadingMsgs ? (
                    <div className="text-center text-xs text-[#4D4D4D] dark:text-[#9DB8A3] py-8">
                      Carregando mensagens...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center text-xs text-[#4D4D4D] dark:text-[#9DB8A3] py-8">
                      Nenhuma mensagem nesta conversa ainda. Envie a primeira abaixo!
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMe = m.sender_id === user?.id;
                      const msgAvatar = isMe ? user?.avatar_url : (m.sender_avatar_url || activePeer?.peer.avatar_url);
                      return (
                        <div
                          key={m.id}
                          className={`flex items-end gap-2 ${
                            isMe ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {!isMe && <ChatAvatar name={m.sender_name} avatarUrl={msgAvatar} size="xs" />}
                          <div
                            className={`max-w-[85%] sm:max-w-[78%] min-w-0 break-words [overflow-wrap:anywhere] rounded-2xl px-4 py-2.5 text-xs shadow-xs ${
                              isMe
                                ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white rounded-br-xs'
                                : 'bg-white dark:bg-[#0F2414] text-[#1A1A1A] dark:text-[#F2F7F3] border border-[#E6E6E6] dark:border-[#1D3B24] rounded-bl-xs'
                            }`}
                          >
                            {!isMe && (
                              <div className="text-[10px] font-extrabold text-[#009C3B] dark:text-[#99F90C] mb-0.5">
                                {m.sender_name}{' '}
                                <span className="font-semibold text-[#4D4D4D] dark:text-[#9DB8A3]">
                                  ({m.sender_role})
                                </span>
                              </div>
                            )}
                            <div className="whitespace-pre-wrap leading-relaxed">
                              {m.text}
                            </div>
                            <div
                              className={`text-[10px] mt-1 ${
                                isMe ? 'text-white/75 text-right' : 'text-[#4D4D4D] dark:text-[#9DB8A3]'
                              }`}
                            >
                              {formatDateTime(m.created_at)}
                            </div>
                          </div>
                          {isMe && <ChatAvatar name={user?.name || m.sender_name} avatarUrl={msgAvatar} size="xs" />}
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {notice && (
                  <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-[#0F2414] border border-[#009C3B]/30 dark:border-[#1D3B24] text-[#0E3801] dark:text-[#99F90C] text-[11px] font-semibold flex items-center gap-1.5">
                    <MailCheck className="w-3.5 h-3.5 text-[#009C3B] dark:text-[#99F90C] shrink-0" />
                    <span className="truncate">{notice}</span>
                  </div>
                )}

                <form
                  onSubmit={handleSend}
                  className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] bg-white dark:bg-[#0F2414] border-t border-[#E6E6E6] dark:border-[#1D3B24] flex items-center gap-2 shrink-0"
                >
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Escreva uma mensagem..."
                    enterKeyHint="send"
                    className="flex-1 min-w-0 min-h-[44px] px-4 py-2.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-base sm:text-xs text-[#1A1A1A] dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-[#009C3B]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !text.trim()}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] text-white text-xs font-bold disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Enviar
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
