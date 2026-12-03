import { useEffect, useRef, useState } from 'react';
import {
  X,
  MessageSquare,
  Send,
  Package,
  User as UserIcon,
  MailCheck,
  ChevronLeft,
} from 'lucide-react';
import { api, formatDateTime } from '../api';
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

export function ChatDrawer({
  onClose,
  onUnreadChange,
  initialOrderId,
}: ChatDrawerProps) {
  const { user } = useAuth();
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

  useEffect(() => {
    loadThreads();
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
      setMessages((prev) => [...prev, res.message]);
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

  const orderUnreadTotal = orderThreads.reduce((a, b) => a + b.unread_count, 0);
  const directUnreadTotal = directThreads.reduce((a, b) => a + b.unread_count, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0E3801]/40 backdrop-blur-xs">
      <div className="bg-white w-full max-w-3xl h-full shadow-2xl flex flex-col border-l border-[#E6E6E6]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6E6E6] flex items-center justify-between bg-[#F5F5F5]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#009C3B] text-white flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#1A1A1A]">
                Chat Interno & Avisos por E-mail
              </h2>
              <p className="text-xs text-[#4D4D4D]">
                Comunicação por pedido ou direta com notificação automática por e-mail.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-[#4D4D4D] hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left thread list */}
          <div
            className={`${
              hasSelection ? 'hidden sm:flex' : 'flex'
            } w-full sm:w-72 border-r border-[#E6E6E6] flex-col bg-white`}
          >
            <div className="p-2.5 border-b border-[#E6E6E6] flex gap-1.5 bg-[#F5F5F5]">
              <button
                onClick={() => {
                  setTab('ORDER');
                  setSelectedPeerId(null);
                }}
                className={`flex-1 py-2 px-2 rounded-full text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  tab === 'ORDER'
                    ? 'bg-[#009C3B] text-white'
                    : 'text-[#4D4D4D] hover:bg-white'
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
                onClick={() => {
                  setTab('DIRECT');
                  setSelectedOrderId(null);
                }}
                className={`flex-1 py-2 px-2 rounded-full text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  tab === 'DIRECT'
                    ? 'bg-[#009C3B] text-white'
                    : 'text-[#4D4D4D] hover:bg-white'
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

            <div className="flex-1 overflow-y-auto divide-y divide-[#E6E6E6]">
              {loadingThreads ? (
                <div className="p-6 text-center text-xs text-[#4D4D4D]">
                  Carregando conversas...
                </div>
              ) : tab === 'ORDER' ? (
                orderThreads.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#4D4D4D]">
                    Nenhum pedido disponível.
                  </div>
                ) : (
                  orderThreads.map((t) => {
                    const active = selectedOrderId === t.order_id;
                    return (
                      <button
                        key={t.order_id}
                        onClick={() => {
                          setSelectedPeerId(null);
                          setSelectedOrderId(t.order_id);
                          setNotice('');
                        }}
                        className={`w-full text-left p-3.5 hover:bg-[#F5F5F5] transition-colors cursor-pointer ${
                          active ? 'bg-emerald-50 border-l-4 border-[#009C3B]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#0E3801]">
                            {t.code}
                          </span>
                          {t.unread_count > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#009C3B] text-white text-[10px] font-extrabold">
                              {t.unread_count}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-[#1A1A1A] truncate mt-0.5">
                          {t.client_name}
                        </div>
                        <div className="text-[11px] text-[#4D4D4D] truncate mt-1">
                          {t.last_message
                            ? `${t.last_message.sender_name}: ${t.last_message.text}`
                            : 'Nenhuma mensagem ainda'}
                        </div>
                      </button>
                    );
                  })
                )
              ) : directThreads.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#4D4D4D]">
                  Nenhum contato disponível.
                </div>
              ) : (
                directThreads.map((t) => {
                  const active = selectedPeerId === t.peer.id;
                  return (
                    <button
                      key={t.peer.id}
                      onClick={() => {
                        setSelectedOrderId(null);
                        setSelectedPeerId(t.peer.id);
                        setNotice('');
                      }}
                      className={`w-full text-left p-3.5 hover:bg-[#F5F5F5] transition-colors cursor-pointer ${
                        active ? 'bg-emerald-50 border-l-4 border-[#009C3B]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#1A1A1A] truncate">
                          {t.peer.name}
                        </span>
                        {t.unread_count > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#009C3B] text-white text-[10px] font-extrabold">
                            {t.unread_count}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#009C3B]">
                        {t.peer.role} • {t.peer.company_name}
                      </div>
                      <div className="text-[11px] text-[#4D4D4D] truncate mt-1">
                        {t.last_message
                          ? t.last_message.text
                          : 'Iniciar conversa direta'}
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
            } flex-1 flex-col bg-[#F5F5F5]/60`}
          >
            {!hasSelection ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#4D4D4D]">
                <MessageSquare className="w-10 h-10 text-[#009C3B]/40 mb-3" />
                <div className="text-sm font-bold text-[#1A1A1A]">
                  Selecione uma conversa
                </div>
                <p className="text-xs max-w-xs mt-1">
                  Escolha um pedido ou um contato na lista ao lado para trocar mensagens e
                  disparar notificações por e-mail.
                </p>
              </div>
            ) : (
              <>
                <div className="px-4 py-3 bg-white border-b border-[#E6E6E6] flex items-center gap-2.5">
                  <button
                    onClick={() => {
                      setSelectedOrderId(null);
                      setSelectedPeerId(null);
                    }}
                    className="sm:hidden p-1.5 rounded-full hover:bg-[#F5F5F5]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[#1A1A1A] truncate">
                      {activeOrder
                        ? `${activeOrder.code} — ${activeOrder.client_name}`
                        : activePeer
                        ? activePeer.peer.name
                        : ''}
                    </div>
                    <div className="text-[11px] text-[#4D4D4D] truncate">
                      {activeOrder
                        ? `Chat do Pedido • ${activeOrder.cliche_code || activeOrder.status}`
                        : activePeer
                        ? `${activePeer.peer.role} • ${activePeer.peer.email}`
                        : ''}
                    </div>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {error && (
                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                      {error}
                    </div>
                  )}
                  {loadingMsgs ? (
                    <div className="text-center text-xs text-[#4D4D4D] py-8">
                      Carregando mensagens...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center text-xs text-[#4D4D4D] py-8">
                      Nenhuma mensagem nesta conversa ainda. Envie a primeira abaixo!
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMe = m.sender_id === user?.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${
                            isMe ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs shadow-xs ${
                              isMe
                                ? 'bg-[#009C3B] text-white rounded-br-xs'
                                : 'bg-white text-[#1A1A1A] border border-[#E6E6E6] rounded-bl-xs'
                            }`}
                          >
                            {!isMe && (
                              <div className="text-[10px] font-extrabold text-[#009C3B] mb-0.5">
                                {m.sender_name}{' '}
                                <span className="font-semibold text-[#4D4D4D]">
                                  ({m.sender_role})
                                </span>
                              </div>
                            )}
                            <div className="whitespace-pre-wrap leading-relaxed">
                              {m.text}
                            </div>
                            <div
                              className={`text-[10px] mt-1 ${
                                isMe ? 'text-white/75 text-right' : 'text-[#4D4D4D]'
                              }`}
                            >
                              {formatDateTime(m.created_at)}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {notice && (
                  <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-emerald-50 border border-[#009C3B]/30 text-[#0E3801] text-[11px] font-semibold flex items-center gap-1.5">
                    <MailCheck className="w-3.5 h-3.5 text-[#009C3B] shrink-0" />
                    <span className="truncate">{notice}</span>
                  </div>
                )}

                <form
                  onSubmit={handleSend}
                  className="p-3 bg-white border-t border-[#E6E6E6] flex items-center gap-2"
                >
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Escreva uma mensagem..."
                    className="flex-1 px-4 py-2.5 rounded-full border border-[#E6E6E6] text-xs focus:outline-none focus:ring-2 focus:ring-[#009C3B]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !text.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#009C3B] hover:bg-[#078735] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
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
