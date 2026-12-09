import { lazy, Suspense, useEffect, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Mail,
  MessageCircle,
  ExternalLink,
  ArrowRight,
  Clock,
  Ban,
  Send,
  MessageSquare,
  MailCheck,
  Upload,
  FileImage,
  Columns2,
  FileText,
  Download,
  RotateCcw,
} from 'lucide-react';
import { api, formatBRL, formatDateTime } from '../api';
import { useAuth } from '../context/AuthContext';
import type {
  ChatMentionCandidate,
  ChatMessage,
  ClicheriaCatalogItem,
  OrderDetailResponse,
  OrderStatus,
} from '../types';
import { StatusBadge } from './StatusBadge';
import { BagArtPreview } from './BagArtPreview';
import { copyToClipboard, openGmail, openMailClient, openOutlookWeb } from '../utils/mail';
import { useVisualViewportHeight } from '../utils/useVisualViewport';

const ArtworkInspectorModal = lazy(() =>
  import('./ArtworkInspectorModal').then((m) => ({ default: m.ArtworkInspectorModal }))
);

interface OrderDetailModalProps {
  orderId: string;
  onClose: () => void;
  onUpdated: () => void;
}

export function OrderDetailModal({ orderId, onClose, onUpdated }: OrderDetailModalProps) {
  const { user } = useAuth();
  const [detail, setDetail] = useState<OrderDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const vvHeight = useVisualViewportHeight();

  // Action form state
  const [comment, setComment] = useState('');
  const [rejectComment, setRejectComment] = useState('');
  const [artUrl, setArtUrl] = useState('');
  const [artNotes, setArtNotes] = useState('');
  const [clicheriaName, setClicheriaName] = useState('');
  const [clicheriaEmail, setClicheriaEmail] = useState('');
  const [quoteValue, setQuoteValue] = useState('');
  const [quoteDays, setQuoteDays] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteFile, setQuoteFile] = useState<{
    filename: string;
    mimeType: string;
    dataBase64: string;
  } | null>(null);
  const [deliveryTracking, setDeliveryTracking] = useState('');
  const [requestAdvanceNf, setRequestAdvanceNf] = useState(false);
  const [clicheCostBearer, setClicheCostBearer] = useState<'CLIENTE' | 'FABRICA'>('FABRICA');
  const [paymentProofFile, setPaymentProofFile] = useState<{
    filename: string;
    mimeType: string;
    dataBase64: string;
  } | null>(null);
  const [corelFilesBySize, setCorelFilesBySize] = useState<
    Record<string, { size: string; filename: string; mimeType: string; dataBase64: string }>
  >({});
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  // Artwork Inspector, Version Selector & Upload state
  const [showInspector, setShowInspector] = useState(false);
  const [selectedArtVersion, setSelectedArtVersion] = useState<number | null>(null);
  const [compareVersions, setCompareVersions] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Pre-print checklist state
  const [chkSpelling, setChkSpelling] = useState(false);
  const [chkDimensions, setChkDimensions] = useState(false);
  const [chkColors, setChkColors] = useState(false);

  // Clicheria catalog state
  const [clicherias, setClicherias] = useState<ClicheriaCatalogItem[]>([]);
  const [saveClicheriaToCatalog, setSaveClicheriaToCatalog] = useState(false);
  const [stagedFile, setStagedFile] = useState<{
    filename: string;
    mimeType: string;
    dataBase64: string;
    sizeBytes: number;
    previewUrl: string;
  } | null>(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadingArt, setUploadingArt] = useState(false);

  // Order Chat tab state
  const [activeTab, setActiveTab] = useState<'details' | 'chat'>('details');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [mentionCandidates, setMentionCandidates] = useState<ChatMentionCandidate[]>([]);
  const [selectedMentionIds, setSelectedMentionIds] = useState<string[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatText, setChatText] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatNotice, setChatNotice] = useState('');

  async function loadChat() {
    setChatLoading(true);
    try {
      const res = await api.getChatMessages({ orderId });
      setChatMessages(res.messages);
      if (Array.isArray(res.mentionCandidates)) {
        setMentionCandidates(res.mentionCandidates);
      }
    } catch {
      // ignore
    } finally {
      setChatLoading(false);
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatSending(true);
    setChatNotice('');
    try {
      const activeMentionIds = selectedMentionIds.filter((id) => {
        const candidate = mentionCandidates.find((c) => c.id === id);
        return candidate && trimmed.toLowerCase().includes(`@${candidate.name.toLowerCase()}`);
      });
      const res = await api.sendChatMessage({
        orderId,
        text: trimmed,
        mentionedUserIds: activeMentionIds.length > 0 ? activeMentionIds : undefined,
      });
      setChatText('');
      setSelectedMentionIds([]);
      setChatMessages((prev) => [...prev, res.message]);
      if (res.emailLogs && res.emailLogs.length > 0) {
        setChatNotice(`Aviso por e-mail registrado para: ${res.emailLogs.map((l) => l.to).join(', ')}`);
      }
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Erro ao enviar mensagem.');
    } finally {
      setChatSending(false);
    }
  }

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await api.getOrder(orderId);
      setDetail(data);
      const o = data.order;
      setArtUrl(o.art_preview_url || o.art_url || '');
      setArtNotes(o.art_notes || '');
      setClicheriaName(o.clicheria_name || '');
      setClicheriaEmail(o.clicheria_email || '');
      setSelectedArtVersion(o.art_version);
      setChkSpelling(false);
      setChkDimensions(false);
      setChkColors(false);
      setQuoteValue(o.quote_value_brl ? String(o.quote_value_brl) : '');
      setQuoteDays(o.quote_lead_time_days ? String(o.quote_lead_time_days) : '');
      setQuoteNotes(o.quote_notes || '');
      setDeliveryTracking(o.delivery_tracking || '');
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar pedido.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    if (user && ['DESIGN', 'COMERCIAL', 'DEV', 'GESTOR'].includes(user.role)) {
      api
        .listClicherias()
        .then((res) => setClicherias(res.clicherias || []))
        .catch(() => {});
    }
  }, [orderId]);

  async function copyText(id: string, text: string) {
    const ok = await copyToClipboard(text);
    if (!ok) {
      setError('Não foi possível copiar automaticamente. Selecione o texto da mensagem e copie manualmente.');
      return;
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleTransition(toStatus: OrderStatus, extra: Record<string, unknown> = {}): Promise<boolean> {
    if (submitting) return false;
    setError('');
    // Validação no cliente com mensagens claras (o servidor valida novamente)
    if (toStatus === 'CANCELADO' && !String(extra.comment ?? comment ?? '').trim()) {
      setError('Informe o motivo do cancelamento antes de confirmar.');
      return false;
    }
    if (toStatus === 'AGUARDANDO_ORCAMENTO_CLICHERIA') {
      const nm = String(extra.clicheria_name ?? '').trim();
      const em = String(extra.clicheria_email ?? '').trim();
      if (!nm) {
        setError('Informe o nome da clicheria para solicitar o orçamento.');
        return false;
      }
      if (!em) {
        setError('Informe o e-mail da clicheria para solicitar o orçamento.');
        return false;
      }
      if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(em)) {
        setError('E-mail da clicheria inválido. Use o formato nome@empresa.com.br.');
        return false;
      }
    }
    setSubmitting(true);
    try {
      await api.transitionOrder(orderId, {
        to_status: toStatus,
        comment,
        ...extra,
        ...(toStatus === 'AGUARDANDO_ORCAMENTO_CLICHERIA'
          ? {
              clicheria_name: String(extra.clicheria_name ?? '').trim(),
              clicheria_email: String(extra.clicheria_email ?? '').trim(),
            }
          : {}),
      });
      setComment('');
      setRejectComment('');
      setShowCancel(false);
      setCancelReason('');
      await load();
      onUpdated();
      return true;
    } catch (err: any) {
      setError(err?.message || 'Erro ao atualizar etapa. Tente novamente.');
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  function handleFileSelected(file: File | undefined | null) {
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setError('Formato não suportado. Envie PNG, JPG, WebP ou SVG.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('O arquivo excede o limite de 20 MB.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setStagedFile({
        filename: file.name,
        mimeType: file.type || 'image/png',
        dataBase64: dataUrl,
        sizeBytes: file.size,
        previewUrl: dataUrl,
      });
    };
    reader.readAsDataURL(file);
  }

  async function handleUploadArtwork() {
    if (!stagedFile) return;
    setUploadingArt(true);
    setError('');
    try {
      const res = await api.uploadArtwork(orderId, {
        filename: stagedFile.filename,
        mimeType: stagedFile.mimeType,
        dataBase64: stagedFile.dataBase64,
        notes: uploadNotes,
      });
      setStagedFile(null);
      setUploadNotes('');
      setArtUrl(res.order.art_preview_url || res.order.art_url);
      await load();
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Erro ao enviar arquivo de arte.');
    } finally {
      setUploadingArt(false);
    }
  }

  if (loading && !detail) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E3801]/50 dark:bg-black/75 p-4">
        <div className="bg-white dark:bg-[#0F2414] border border-transparent dark:border-[#1D3B24] rounded-3xl p-8 text-sm text-[#4D4D4D] dark:text-[#9DB8A3]">
          Carregando pedido...
        </div>
      </div>
    );
  }

  if (!detail) return null;

  const { order, events, drafts, validTransitions } = detail;
  const origin = window.location.origin;
  const clientPortalUrl = `${origin}/aprovacao/${order.client_token}`;
  const supplierPortalUrl = `${origin}/fornecedor/${order.supplier_token}`;
  const clicheLabel = `${order.client_name} ${order.dimensions}${order.cliche_code ? ` - ${order.cliche_code}` : ''}`;
  const isInternal = user ? ['COMERCIAL', 'DESIGN', 'GESTOR', 'DEV'].includes(user.role) : false;
  const canUploadArt = user ? ['DESIGN', 'GESTOR', 'DEV'].includes(user.role) : false;
  const openAnnotationsCount = (order.art_annotations || []).filter((a) => !a.resolved).length;
  const canTransition = (toStatus: OrderStatus) => validTransitions.some((t) => t.key === toStatus);
  const artHistory = order.art_history || [];
  const activeVersion = selectedArtVersion ?? order.art_version;
  const activeArtItem = artHistory.find((h) => h.version === activeVersion);
  const activeArtUrl = activeArtItem?.url || order.art_preview_url || order.art_url;
  const allChecklistOk = chkSpelling && chkDimensions && chkColors;

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/55 dark:bg-black/70 backdrop-blur-xs p-0 sm:p-6 overflow-hidden">
      <div style={vvHeight ? { height: vvHeight } : undefined} className="bg-white dark:bg-[#0F2414] rounded-none sm:rounded-2xl shadow-2xl w-full max-w-5xl min-w-0 h-[100dvh] sm:h-auto sm:max-h-[94dvh] flex flex-col border-0 sm:border border-slate-200 dark:border-[#1D3B24] overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-4 pb-3.5 sm:pb-4 border-b border-slate-200 dark:border-[#1D3B24] flex items-center justify-between gap-3 bg-slate-50 dark:bg-[#08140B] shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {order.client_code && (
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-100 dark:bg-[#0F2414] text-emerald-800 dark:text-[#99F90C] font-bold border border-transparent dark:border-[#1D3B24]">
                  {order.client_code}
                </span>
              )}
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-[#0F2414] text-slate-800 dark:text-[#F2F7F3] border border-transparent dark:border-[#1D3B24]">
                {order.code || 'Aguardando código'}
              </span>
              {order.cliche_code && (
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-100 dark:bg-[#0F2414] text-emerald-800 dark:text-[#99F90C] font-semibold border border-transparent dark:border-[#1D3B24]">
                  {order.cliche_code}
                </span>
              )}
              <StatusBadge status={order.status} />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F2F7F3] mt-1 truncate">
              {order.client_name}
              {(order.client_store || order.client_company) && (
                <span className="text-sm font-semibold text-emerald-700 dark:text-[#99F90C] ml-2">
                  • {order.client_store || order.client_company}
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#9DB8A3]">Etiqueta de Clichê: {clicheLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-slate-400 dark:text-[#9DB8A3] hover:text-slate-700 dark:hover:text-[#F2F7F3] hover:bg-slate-200/70 dark:hover:bg-[#132D19] shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 sm:px-6 pt-2 border-b border-slate-200 dark:border-[#1D3B24] bg-slate-50 dark:bg-[#08140B] flex gap-2 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`min-h-[40px] px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'details'
                ? 'border-[#009C3B] dark:border-[#99F90C] text-[#0E3801] dark:text-[#99F90C]'
                : 'border-transparent text-slate-500 dark:text-[#9DB8A3] hover:text-slate-800 dark:hover:text-[#F2F7F3]'
            }`}
          >
            Detalhes & Fluxo
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('chat');
              loadChat();
            }}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'border-[#009C3B] dark:border-[#99F90C] text-[#0E3801] dark:text-[#99F90C]'
                : 'border-transparent text-slate-500 dark:text-[#9DB8A3] hover:text-slate-800 dark:hover:text-[#F2F7F3]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> Chat do Pedido
          </button>
        </div>

        {/* Body */}
        <div
          className={
            activeTab === 'chat'
              ? 'flex-1 min-h-0 min-w-0 overflow-hidden flex flex-col p-0 sm:p-6 gap-0'
              : 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-4 sm:p-6 space-y-6'
          }
        >
          {error && (
            <div
              role="alert"
              className={`${
                activeTab === 'chat' ? 'shrink-0 m-2 sm:mt-0' : 'sticky top-0 z-20 shadow-md'
              } p-3 rounded-xl bg-rose-50 dark:bg-rose-950 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-200 text-sm font-semibold flex items-start gap-2`}
            >
              <span className="flex-1 min-w-0 break-words">{error}</span>
              <button
                type="button"
                onClick={() => setError('')}
                aria-label="Fechar aviso"
                className="shrink-0 p-0.5 rounded-full hover:bg-rose-100 dark:hover:bg-rose-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeTab === 'chat' ? (
            <div className="flex flex-col flex-1 min-h-0 min-w-0 sm:flex-none sm:h-[58vh] bg-[#F5F5F5]/70 dark:bg-[#08140B] rounded-none sm:rounded-2xl border-0 sm:border border-[#E6E6E6] dark:border-[#1D3B24] overflow-hidden">
              <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 sm:p-4 space-y-3">
                {chatLoading ? (
                  <div className="text-center text-xs text-[#4D4D4D] dark:text-[#9DB8A3] py-8">
                    Carregando mensagens do pedido...
                  </div>
                ) : chatMessages.length === 0 ? (
                  <div className="text-center text-xs text-[#4D4D4D] dark:text-[#9DB8A3] py-8">
                    Nenhuma mensagem neste pedido ainda. Envie uma mensagem abaixo para notificar os envolvidos por e-mail!
                  </div>
                ) : (
                  chatMessages.map((m) => {
                    const isMe = m.sender_id === user?.id;
                    const avatarUrl = isMe ? user?.avatar_url : m.sender_avatar_url;
                    const initials = (m.sender_name || (isMe ? user?.name : 'U') || 'U')
                      .trim()
                      .slice(0, 2)
                      .toUpperCase();
                    const avatarNode = (
                      <div className="w-7 h-7 rounded-full border border-[#009C3B]/30 dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] flex items-center justify-center shrink-0 overflow-hidden text-[10px] font-extrabold text-[#0E3801] dark:text-[#99F90C]">
                        {avatarUrl ? (
                          <img src={avatarUrl} alt={m.sender_name || user?.name || 'Usuário'} className="w-full h-full object-cover" />
                        ) : (
                          <span>{initials}</span>
                        )}
                      </div>
                    );
                    return (
                      <div key={m.id} className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                        {!isMe && avatarNode}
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
                              <span className="font-semibold text-[#4D4D4D] dark:text-[#9DB8A3]">({m.sender_role})</span>
                            </div>
                          )}
                          <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>
                          <div
                            className={`text-[10px] mt-1 ${
                              isMe ? 'text-white/75 text-right' : 'text-[#4D4D4D] dark:text-[#9DB8A3]'
                            }`}
                          >
                            {formatDateTime(m.created_at)}
                          </div>
                        </div>
                        {isMe && avatarNode}
                      </div>
                    );
                  })
                )}
              </div>

              {chatNotice && (
                <div className="mx-3 sm:mx-4 mb-2 shrink-0 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-[#009C3B]/30 dark:border-emerald-800 text-[#0E3801] dark:text-emerald-300 text-[11px] font-semibold flex items-center gap-1.5">
                  <MailCheck className="w-3.5 h-3.5 text-[#009C3B] dark:text-[#99F90C] shrink-0" />
                  <span className="truncate">{chatNotice}</span>
                </div>
              )}

              {(() => {
                const mentionMatch = chatText.match(/(?:^|\s)@([^\s@]*)$/);
                const mentionQuery = mentionMatch ? mentionMatch[1].toLowerCase() : null;
                const filteredMentions =
                  mentionQuery !== null
                    ? mentionCandidates.filter(
                        (c) =>
                          c.name.toLowerCase().includes(mentionQuery) ||
                          c.role.toLowerCase().includes(mentionQuery),
                      )
                    : [];

                return (
                  <div className="relative shrink-0 sticky bottom-0">
                    {mentionQuery !== null && filteredMentions.length > 0 && (
                      <div className="absolute bottom-full left-3 right-3 sm:left-4 sm:right-auto sm:w-80 mb-1.5 rounded-2xl bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] shadow-xl max-h-48 overflow-y-auto z-20 p-1.5 space-y-0.5">
                        <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#4D4D4D] dark:text-[#9DB8A3]">
                          Marcar interessado (e-mail direcionado)
                        </div>
                        {filteredMentions.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              const replaced = chatText.replace(/(^|\s)@([^\s@]*)$/, `$1@${c.name} `);
                              setChatText(replaced);
                              setSelectedMentionIds((prev) => (prev.includes(c.id) ? prev : [...prev, c.id]));
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[#F5F5F5] dark:hover:bg-[#132D19] text-left cursor-pointer"
                          >
                            <div className="w-6 h-6 rounded-full border border-[#009C3B]/30 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] flex items-center justify-center shrink-0 overflow-hidden text-[9px] font-extrabold text-[#0E3801] dark:text-[#99F90C]">
                              {c.avatar_url ? (
                                <img src={c.avatar_url} alt={c.name} className="w-full h-full object-cover" />
                              ) : (
                                <span>{c.name.trim().slice(0, 2).toUpperCase()}</span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] truncate">
                                {c.name}
                              </div>
                              <div className="text-[10px] text-[#009C3B] dark:text-[#99F90C] font-semibold">
                                {c.role}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                    <form
                      onSubmit={handleSendChat}
                      className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] bg-white dark:bg-[#0F2414] border-t border-[#E6E6E6] dark:border-[#1D3B24] flex items-center gap-2"
                    >
                      <input
                        value={chatText}
                        onChange={(e) => setChatText(e.target.value)}
                        placeholder={`Mensagem sobre ${order.code || 'este pedido'} (use @ para marcar alguém)...`}
                        enterKeyHint="send"
                        className="flex-1 min-w-0 min-h-[44px] px-4 py-2.5 rounded-full bg-white dark:bg-[#08140B] border border-[#E6E6E6] dark:border-[#1D3B24] text-base sm:text-xs text-[#1A1A1A] dark:text-[#F2F7F3] placeholder:text-[#4D4D4D]/60 dark:placeholder:text-[#9DB8A3]/60 focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#99F90C]"
                      />
                      <button
                        type="submit"
                        disabled={chatSending || !chatText.trim()}
                        className="shrink-0 min-h-[44px] inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Enviar
                      </button>
                    </form>
                  </div>
                );
              })()}
            </div>
          ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left column: Specs + Art Preview */}
            <div className="lg:col-span-5 space-y-5">
              {artHistory.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-[#08140B] px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1D3B24]">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-[#9DB8A3]">
                      Versões:
                    </span>
                    {artHistory.map((h) => (
                      <button
                        key={h.version}
                        type="button"
                        onClick={() => {
                          setSelectedArtVersion(h.version);
                          setCompareVersions(false);
                        }}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                          !compareVersions && activeVersion === h.version
                            ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white'
                            : 'bg-white dark:bg-[#0F2414] text-slate-600 dark:text-[#9DB8A3] border border-slate-200 dark:border-[#1D3B24] hover:border-[#009C3B]'
                        }`}
                      >
                        v{h.version}
                      </button>
                    ))}
                  </div>
                  {artHistory.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => setCompareVersions((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer border transition-colors ${
                        compareVersions
                          ? 'bg-[#99F90C] border-[#99F90C] text-[#0E3801]'
                          : 'bg-white dark:bg-[#0F2414] border-slate-200 dark:border-[#1D3B24] text-slate-700 dark:text-[#F2F7F3]'
                      }`}
                    >
                      <Columns2 className="w-3 h-3" />
                      {compareVersions ? 'Ver Única' : 'Comparar Versões'}
                    </button>
                  )}
                </div>
              )}

              {compareVersions && artHistory.length >= 2 ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {artHistory.slice(-2).map((item) => (
                    <div
                      key={item.version}
                      className="rounded-xl border border-slate-200 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] overflow-hidden"
                    >
                      <div className="px-2.5 py-1.5 bg-slate-50 dark:bg-[#0F2414] border-b border-slate-200 dark:border-[#1D3B24] text-[11px] font-bold text-slate-700 dark:text-[#99F90C] flex items-center justify-between">
                        <span>Versão v{item.version}</span>
                        <span className="text-[10px] font-normal text-slate-400 dark:text-[#9DB8A3]">
                          {formatDateTime(item.uploaded_at)}
                        </span>
                      </div>
                      <div className="p-2 flex items-center justify-center bg-slate-100/70 dark:bg-[#08140B]">
                        <img
                          src={item.url}
                          alt={`Arte v${item.version}`}
                          className="max-h-48 w-auto object-contain rounded"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <BagArtPreview
                  artUrl={activeArtUrl}
                  artVersion={activeVersion}
                  clientName={order.client_name}
                  dimensions={order.dimensions}
                  printColors={order.print_colors}
                  openAnnotationsCount={openAnnotationsCount}
                  onInspect={() => setShowInspector(true)}
                />
              )}

              {canUploadArt && (
                <div className="bg-white dark:bg-[#08140B] rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C] flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5 text-[#009C3B] dark:text-[#99F90C]" /> Anexar Arte (PNG, JPG, SVG)
                    </h3>
                    {order.art_metadata && (
                      <span className="text-[10px] text-slate-400 dark:text-[#9DB8A3] font-mono truncate max-w-[160px]">
                        Atual: {order.art_metadata.filename}
                      </span>
                    )}
                  </div>

                  {!stagedFile ? (
                    <label
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragActive(false);
                        handleFileSelected(e.dataTransfer.files?.[0]);
                      }}
                      className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed transition-colors cursor-pointer text-center ${
                        dragActive
                          ? 'border-[#009C3B] dark:border-[#99F90C] bg-emerald-50/70 dark:bg-[#132D19]'
                          : 'border-slate-300 dark:border-[#1D3B24] bg-slate-50/60 dark:bg-[#0F2414] hover:border-[#009C3B]/60 dark:hover:border-[#00A63C]'
                      }`}
                    >
                      <FileImage className="w-6 h-6 text-[#009C3B] dark:text-[#99F90C] mb-1.5" />
                      <span className="text-xs font-bold text-slate-700 dark:text-[#F2F7F3]">
                        Arraste a arte aqui ou clique para selecionar
                      </span>
                      <span className="text-[11px] text-slate-400 dark:text-[#9DB8A3] mt-0.5">
                        PNG, JPG, WebP ou SVG (até 20 MB)
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg"
                        className="hidden"
                        onChange={(e) => handleFileSelected(e.target.files?.[0])}
                      />
                    </label>
                  ) : (
                    <div className="space-y-3 p-3 rounded-xl bg-slate-50 dark:bg-[#0F2414] border border-slate-200 dark:border-[#1D3B24]">
                      <div className="flex items-center gap-3">
                        <img
                          src={stagedFile.previewUrl}
                          alt="Pré-visualização"
                          className="w-16 h-16 rounded-lg object-contain bg-white dark:bg-[#08140B] border border-slate-200 dark:border-[#1D3B24] p-1"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-800 dark:text-[#F2F7F3] truncate">
                            {stagedFile.filename}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-[#9DB8A3]">
                            {(stagedFile.sizeBytes / 1024).toFixed(1)} KB • Nova versão v
                            {(order.art_version || 0) + 1}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStagedFile(null)}
                          className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-semibold cursor-pointer"
                        >
                          Remover
                        </button>
                      </div>

                      <input
                        value={uploadNotes}
                        onChange={(e) => setUploadNotes(e.target.value)}
                        placeholder="Observação da nova versão (opcional)..."
                        className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#08140B] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                      />

                      <button
                        type="button"
                        disabled={uploadingArt}
                        onClick={handleUploadArtwork}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingArt
                          ? 'Enviando Arte...'
                          : `Enviar Arte v${(order.art_version || 0) + 1}`}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-slate-50 dark:bg-[#08140B] rounded-xl border border-slate-200 dark:border-[#1D3B24] p-4 space-y-2.5 text-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#9DB8A3]">
                  Especificações da Sacola
                </h3>
                <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs">
                  <div>
                    <span className="text-slate-400 dark:text-[#9DB8A3] block">Tipo</span>
                    <span className="font-semibold text-slate-800 dark:text-[#F2F7F3]">{order.bag_type}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-[#9DB8A3] block">
                      {order.extra_dimensions && order.extra_dimensions.length > 0 ? 'Dimensões' : 'Dimensão'}
                    </span>
                    <div className="flex flex-wrap items-center gap-1 mt-0.5">
                      <span className="font-semibold text-slate-800 dark:text-[#F2F7F3]">{order.dimensions}</span>
                      {order.extra_dimensions?.map((dim, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-[#0F2414] border border-emerald-200 dark:border-[#1D3B24] text-[11px] font-semibold text-[#0E3801] dark:text-[#99F90C]"
                        >
                          {dim}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-[#9DB8A3] block">Material</span>
                    <span className="font-semibold text-slate-800 dark:text-[#F2F7F3]">{order.material}</span>
                  </div>
                  {order.material_color && (
                    <div>
                      <span className="text-slate-400 dark:text-[#9DB8A3] block">Cor / Tipo</span>
                      <span className="font-semibold text-slate-800 dark:text-[#F2F7F3]">{order.material_color}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-400 dark:text-[#9DB8A3] block">Cores</span>
                    <span className="font-semibold text-slate-800 dark:text-[#F2F7F3]">{order.print_colors}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-[#9DB8A3] block">Lados da Impressão</span>
                    <span className="font-semibold text-slate-800 dark:text-[#F2F7F3]">
                      {order.print_sides === 'FRENTE_VERSO' ? 'Frente e Verso' : 'Somente Frente'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-[#9DB8A3] block">Peso</span>
                    <span className="font-semibold text-slate-800 dark:text-[#F2F7F3]">
                      {order.quantity.toLocaleString('pt-BR')} kg
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-[#9DB8A3] block">Comercial</span>
                    <span className="font-semibold text-slate-800 dark:text-[#F2F7F3]">{order.commercial_owner}</span>
                  </div>
                </div>
                {order.notes && (
                  <div className="pt-2 border-t border-slate-200 dark:border-[#1D3B24] text-xs text-slate-600 dark:text-[#9DB8A3]">
                    <span className="font-semibold text-slate-700 dark:text-[#F2F7F3]">Obs:</span> {order.notes}
                  </div>
                )}
                {order.attachments && order.attachments.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-200 dark:border-[#1D3B24] space-y-2">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#9DB8A3]">
                      Anexos / Referências do Pedido ({order.attachments.length})
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {order.attachments.map((att) => {
                        const isImage = att.mimeType?.startsWith('image/');
                        return (
                          <a
                            key={att.id}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] hover:border-[#009C3B] transition-colors group"
                          >
                            {isImage ? (
                              <img
                                src={att.url}
                                alt={att.filename}
                                className="w-10 h-10 rounded object-cover border border-slate-200 dark:border-[#1D3B24] shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4 text-rose-600 dark:text-rose-300" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-slate-800 dark:text-[#F2F7F3] truncate group-hover:text-[#009C3B]">
                                {att.filename}
                              </p>
                              <p className="text-[11px] text-slate-400 dark:text-[#9DB8A3]">
                                {(att.sizeBytes / 1024).toFixed(1)} KB
                              </p>
                            </div>
                            <Download className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#009C3B] shrink-0" />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Magic Links */}
              {isInternal && (
                <div className="bg-emerald-50/70 dark:bg-[#08140B] rounded-2xl border border-[#009C3B]/20 dark:border-[#1D3B24] p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C]">
                    Links Públicos Sem Login (Magic Links)
                  </h3>

                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">Portal do Cliente</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        readOnly
                        value={clientPortalUrl}
                        className="flex-1 text-xs bg-white dark:bg-[#0F2414] px-3 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[#4D4D4D] dark:text-[#9DB8A3] font-mono"
                      />
                      <button
                        onClick={() => copyText('client-link', clientPortalUrl)}
                        className="p-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-[#009C3B] dark:text-[#99F90C] hover:bg-emerald-100 dark:hover:bg-[#132D19] cursor-pointer"
                        title="Copiar link do cliente"
                      >
                        {copiedId === 'client-link' ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <a
                        href={`/aprovacao/${order.client_token}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white hover:bg-[#078735]"
                        title="Abrir Portal do Cliente"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">Portal da Clicheria</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        readOnly
                        value={supplierPortalUrl}
                        className="flex-1 text-xs bg-white dark:bg-[#0F2414] px-3 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[#4D4D4D] dark:text-[#9DB8A3] font-mono"
                      />
                      <button
                        onClick={() => copyText('sup-link', supplierPortalUrl)}
                        className="p-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-[#009C3B] dark:text-[#99F90C] hover:bg-emerald-100 dark:hover:bg-[#132D19] cursor-pointer"
                        title="Copiar link da clicheria"
                      >
                        {copiedId === 'sup-link' ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <a
                        href={`/fornecedor/${order.supplier_token}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white hover:bg-[#078735]"
                        title="Abrir Portal da Clicheria"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right column: Actions + Drafts + Timeline */}
            <div className="lg:col-span-7 space-y-5">
              {/* Interactive Stage Actions */}
              <div className="bg-white dark:bg-[#08140B] rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] p-4 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3]">Ações da Etapa Atual</h3>
                  {user && (
                    <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#F5F5F5] dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-[#0E3801] dark:text-[#99F90C]">
                      Atuando como: {user.name} ({user.role})
                    </span>
                  )}
                </div>

                {validTransitions.length === 0 &&
                  order.status !== 'CLICHE_ENTREGUE' &&
                  order.status !== 'CANCELADO' && (
                    <div className="p-3 rounded-2xl bg-[#F5F5F5] dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#4D4D4D] dark:text-[#9DB8A3]">
                      Nenhuma ação disponível para o seu perfil (<strong>{user?.role}</strong>) nesta
                      etapa. Aguardando o próximo responsável no fluxo.
                    </div>
                  )}

                {order.status === 'PEDIDO_RECEBIDO' && canTransition('EM_CRIACAO_ARTE') && (
                  <div className="space-y-3">
                    <p className="text-xs text-[#4D4D4D] dark:text-[#9DB8A3]">
                      Este pedido acabou de chegar do Comercial. Assuma no Design para iniciar a criação da arte.
                    </p>
                    <button
                      disabled={submitting}
                      onClick={() => handleTransition('EM_CRIACAO_ARTE')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-xs font-bold hover:bg-[#078735] disabled:opacity-50 cursor-pointer"
                    >
                      Assumir e Iniciar Arte <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {order.status === 'EM_CRIACAO_ARTE' && canTransition('AGUARDANDO_APROVACAO_ARTE') && (
                  <div className="space-y-3">
                    {artUrl.trim() ? (
                      <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-[#08140B] border border-emerald-200 dark:border-[#1D3B24] text-xs text-emerald-800 dark:text-[#99F90C] flex items-center gap-2">
                        <FileImage className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          Arte anexada (v{order.art_version}):{' '}
                          <strong>{order.art_metadata?.filename || artUrl}</strong>
                        </span>
                      </div>
                    ) : (
                      <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                        Anexe a arte na coluna à esquerda antes de enviar para aprovação do cliente.
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] mb-1">
                        Observações para o Cliente
                      </label>
                      <input
                        value={artNotes}
                        onChange={(e) => setArtNotes(e.target.value)}
                        placeholder="Ex: Layout centralizado, cores Pantone conforme briefing"
                        className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                      />
                    </div>
                    <button
                      disabled={submitting || !artUrl.trim()}
                      onClick={() =>
                        handleTransition('AGUARDANDO_APROVACAO_ARTE', {
                          art_url: artUrl,
                          art_notes: artNotes,
                        })
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-xs font-bold hover:bg-[#078735] disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-4 h-4" /> Enviar Arte v{order.art_version} para Aprovação
                    </button>
                  </div>
                )}

                {order.status === 'AJUSTE_ARTE_SOLICITADO' && canTransition('EM_CRIACAO_ARTE') && (
                  <div className="space-y-3">
                    <p className="text-xs text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/40 p-3 rounded-2xl border border-orange-200 dark:border-orange-800">
                      Cliente solicitou ajuste. Ao iniciar a revisão, a versão será incrementada para{' '}
                      <strong>v{order.art_version + 1}</strong>.
                    </p>
                    <button
                      disabled={submitting}
                      onClick={() => handleTransition('EM_CRIACAO_ARTE')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer"
                    >
                      Iniciar Revisão (v{order.art_version + 1}) <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {order.status === 'AGUARDANDO_APROVACAO_ARTE' &&
                  (canTransition('ARTE_APROVADA') || canTransition('AJUSTE_ARTE_SOLICITADO')) && (
                    <div className="space-y-3 p-4 rounded-2xl bg-[#99F90C]/15 dark:bg-[#0F2414] border border-[#009C3B]/30 dark:border-[#1D3B24]">
                      <p className="text-xs font-bold text-[#0E3801] dark:text-[#99F90C]">
                        Revise o preview da arte v{order.art_version} ao lado e confirme o checklist antes de aprovar:
                      </p>

                      {canTransition('ARTE_APROVADA') && (
                        <div className="bg-white/80 dark:bg-[#08140B] rounded-xl p-3 border border-[#009C3B]/20 dark:border-[#1D3B24] space-y-2">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C]">
                            Checklist Pré-Impressão Obrigatório
                          </div>
                          <label className="flex items-center gap-2 text-xs text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={chkSpelling}
                              onChange={(e) => setChkSpelling(e.target.checked)}
                              className="w-4 h-4 accent-[#009C3B]"
                            />
                            Ortografia, telefones e textos conferidos
                          </label>
                          <label className="flex items-center gap-2 text-xs text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={chkDimensions}
                              onChange={(e) => setChkDimensions(e.target.checked)}
                              className="w-4 h-4 accent-[#009C3B]"
                            />
                            Dimensões da sacola conferidas ({order.dimensions})
                          </label>
                          <label className="flex items-center gap-2 text-xs text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={chkColors}
                              onChange={(e) => setChkColors(e.target.checked)}
                              className="w-4 h-4 accent-[#009C3B]"
                            />
                            Cores de impressão conferidas ({order.print_colors})
                          </label>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        {canTransition('ARTE_APROVADA') && (
                          <button
                            disabled={submitting || !allChecklistOk}
                            onClick={() =>
                              handleTransition('ARTE_APROVADA', {
                                comment:
                                  '[Checklist Pré-Impressão: Ortografia/telefones/textos OK • Dimensões da sacola OK • Cores de impressão OK] — Arte aprovada no painel.',
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] hover:bg-[#078735] text-white text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Check className="w-4 h-4" /> Aprovar Arte
                          </button>
                        )}
                      </div>
                      {canTransition('AJUSTE_ARTE_SOLICITADO') && (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            value={rejectComment}
                            onChange={(e) => setRejectComment(e.target.value)}
                            placeholder="Descreva o ajuste desejado na arte..."
                            className="flex-1 px-3.5 py-2 rounded-full bg-white dark:bg-[#08140B] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                          />
                          <button
                            disabled={submitting}
                            onClick={() =>
                              handleTransition('AJUSTE_ARTE_SOLICITADO', { comment: rejectComment })
                            }
                            className="px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            Solicitar Ajuste
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                {(order.status === 'ARTE_APROVADA' || order.status === 'ORCAMENTO_RECUSADO') &&
                  canTransition('AGUARDANDO_ORCAMENTO_CLICHERIA') && (
                    <div className="space-y-3">
                      {clicherias.length > 0 && (
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] mb-1">
                            Selecionar Clicheria do Catálogo
                          </label>
                          <select
                            value={
                              clicherias.find(
                                (c) =>
                                  c.name.toLowerCase() === clicheriaName.trim().toLowerCase() &&
                                  c.email.toLowerCase() === clicheriaEmail.trim().toLowerCase()
                              )?.id || ''
                            }
                            onChange={(e) => {
                              const picked = clicherias.find((c) => c.id === e.target.value);
                              if (picked) {
                                setClicheriaName(picked.name);
                                setClicheriaEmail(picked.email);
                                setSaveClicheriaToCatalog(false);
                              }
                            }}
                            className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                          >
                            <option value="">-- Digitar nova ou escolher cadastrada --</option>
                            {clicherias.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.email})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] mb-1">
                            Nome da Clicheria *
                          </label>
                          <input
                            value={clicheriaName}
                            onChange={(e) => setClicheriaName(e.target.value)}
                            placeholder="Ex: Clicheria Paulista"
                            className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] mb-1">
                            E-mail da Clicheria *
                          </label>
                          <input
                            type="email"
                            inputMode="email"
                            value={clicheriaEmail}
                            onChange={(e) => setClicheriaEmail(e.target.value)}
                            placeholder="orcamentos@clicheria.com.br"
                            className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                          />
                        </div>
                      </div>

                      {clicheriaName.trim() &&
                        clicheriaEmail.trim() &&
                        !clicherias.some(
                          (c) => c.email.toLowerCase() === clicheriaEmail.trim().toLowerCase()
                        ) && (
                          <label className="flex items-center gap-2 text-xs text-[#4D4D4D] dark:text-[#9DB8A3] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={saveClicheriaToCatalog}
                              onChange={(e) => setSaveClicheriaToCatalog(e.target.checked)}
                              className="w-4 h-4 accent-[#009C3B]"
                            />
                            Salvar esta clicheria no catálogo para futuros pedidos
                          </label>
                        )}

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={async () => {
                          if (saveClicheriaToCatalog && clicheriaName.trim() && clicheriaEmail.trim()) {
                            try {
                              const saved = await api.createClicheria({
                                name: clicheriaName.trim(),
                                email: clicheriaEmail.trim(),
                              });
                              setClicherias((prev) => [...prev, saved.clicheria]);
                              setSaveClicheriaToCatalog(false);
                            } catch {
                              // non-blocking
                            }
                          }
                          await handleTransition('AGUARDANDO_ORCAMENTO_CLICHERIA', {
                            clicheria_name: clicheriaName,
                            clicheria_email: clicheriaEmail,
                          });
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                      >
                        {submitting ? 'Enviando solicitação...' : 'Solicitar Orçamento à Clicheria'} <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                {order.status === 'AGUARDANDO_ORCAMENTO_CLICHERIA' &&
                  canTransition('ORCAMENTO_RECEBIDO') && (
                    <div className="space-y-3">
                      <p className="text-xs text-[#4D4D4D] dark:text-[#9DB8A3]">
                        Informe o valor e o prazo de produção do clichê para enviar ao cliente:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] mb-1">
                            Valor (R$) *
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={quoteValue}
                            onChange={(e) => setQuoteValue(e.target.value)}
                            placeholder="650.00"
                            className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] mb-1">
                            Prazo (dias úteis) *
                          </label>
                          <input
                            type="number"
                            value={quoteDays}
                            onChange={(e) => setQuoteDays(e.target.value)}
                            placeholder="5"
                            className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] mb-1">
                            Observações
                          </label>
                          <input
                            value={quoteNotes}
                            onChange={(e) => setQuoteNotes(e.target.value)}
                            placeholder="Fotopolímero 1.7mm"
                            className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] mb-1">
                          Anexar Orçamento (PDF ou Imagem — opcional)
                        </label>
                        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-dashed border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] text-xs font-semibold text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#009C3B] dark:text-[#99F90C]" />
                          <span>{quoteFile ? quoteFile.filename : 'Selecionar arquivo de orçamento'}</span>
                          <input
                            type="file"
                            accept="application/pdf,image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                setQuoteFile({
                                  filename: file.name,
                                  mimeType: file.type || 'application/pdf',
                                  dataBase64: String(reader.result || ''),
                                });
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>
                      </div>
                      <button
                        disabled={submitting}
                        onClick={() =>
                          handleTransition('ORCAMENTO_RECEBIDO', {
                            quote_value_brl: Number(quoteValue),
                            quote_lead_time_days: Number(quoteDays),
                            quote_notes: quoteNotes,
                            quote_attachment: quoteFile || undefined,
                          })
                        }
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer"
                      >
                        Enviar Orçamento Recebido <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                {order.status === 'ORCAMENTO_RECEBIDO' &&
                  canTransition('AGUARDANDO_APROVACAO_ORCAMENTO') && (
                    <div className="space-y-3">
                      <div className="p-3.5 rounded-2xl bg-[#F5F5F5] dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] flex items-center justify-between">
                        <div>
                          <span className="text-xs text-[#4D4D4D] dark:text-[#9DB8A3] block">
                            Orçamento da {order.clicheria_name}
                          </span>
                          <span className="text-lg font-extrabold text-[#0E3801] dark:text-[#99F90C]">
                            {formatBRL(order.quote_value_brl)} • {order.quote_lead_time_days} dias úteis
                          </span>
                        </div>
                        {order.quote_attachment && order.quote_attachment.url && (
                          <a
                            href={order.quote_attachment.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-xs font-bold text-[#009C3B] dark:text-[#99F90C]"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{order.quote_attachment.filename || 'Orçamento anexo'}</span>
                            <Download className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <button
                        disabled={submitting}
                        onClick={() => handleTransition('AGUARDANDO_APROVACAO_ORCAMENTO')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer"
                      >
                        <Send className="w-4 h-4" /> Enviar Orçamento para Aprovação do Cliente
                      </button>
                    </div>
                  )}

                {order.status === 'AGUARDANDO_APROVACAO_ORCAMENTO' &&
                  (canTransition('ORCAMENTO_APROVADO') || canTransition('ORCAMENTO_RECUSADO')) && (
                    <div className="space-y-3 p-4 rounded-2xl bg-[#99F90C]/15 dark:bg-[#0F2414] border border-[#009C3B]/30 dark:border-[#1D3B24]">
                      <div className="text-xs text-[#0E3801] dark:text-[#99F90C]">
                        Orçamento recebido: <strong>{formatBRL(order.quote_value_brl)}</strong> • Prazo:{' '}
                        <strong>{order.quote_lead_time_days} dias úteis</strong>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {canTransition('ORCAMENTO_APROVADO') && (
                          <button
                            disabled={submitting}
                            onClick={() =>
                              handleTransition('ORCAMENTO_APROVADO', {
                                comment: 'Orçamento aprovado pelo cliente no painel.',
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] hover:bg-[#078735] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-4 h-4" /> Aprovar Orçamento
                          </button>
                        )}
                      </div>
                      {canTransition('ORCAMENTO_RECUSADO') && (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            value={rejectComment}
                            onChange={(e) => setRejectComment(e.target.value)}
                            placeholder="Motivo da recusa do orçamento..."
                            className="flex-1 px-3.5 py-2 rounded-full bg-white dark:bg-[#08140B] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                          />
                          <button
                            disabled={submitting}
                            onClick={() =>
                              handleTransition('ORCAMENTO_RECUSADO', { comment: rejectComment })
                            }
                            className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            Recusar Orçamento
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                {order.status === 'ORCAMENTO_APROVADO' && canTransition('EM_PRODUCAO_CLICHE') && (
                  <div className="space-y-4">
                    <p className="text-xs text-[#0E3801] dark:text-[#99F90C] bg-[#99F90C]/20 dark:bg-[#0F2414] p-3 rounded-2xl border border-[#009C3B]/20 dark:border-[#1D3B24]">
                      Cliente aprovou o valor de <strong>{formatBRL(order.quote_value_brl)}</strong>! Configure as
                      opções de faturamento, custeio e anexe o(s) arquivo(s) Corel para emitir a ordem de produção para a{' '}
                      <strong>{order.clicheria_name}</strong>.
                    </p>

                    <div className="p-3.5 rounded-2xl bg-[#F5F5F5]/80 dark:bg-[#08140B] border border-[#E6E6E6] dark:border-[#1D3B24] space-y-3.5">
                      <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">
                        <input
                          type="checkbox"
                          checked={requestAdvanceNf}
                          onChange={(e) => setRequestAdvanceNf(e.target.checked)}
                          className="w-4 h-4 accent-[#009C3B] rounded"
                        />
                        <span>Solicitar NF prévia para a clicheria</span>
                      </label>

                      <div className="space-y-2">
                        <span className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">
                          Custeio do Clichê
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setClicheCostBearer('FABRICA')}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                              clicheCostBearer === 'FABRICA'
                                ? 'bg-[#009C3B] text-white border-[#009C3B]'
                                : 'bg-white dark:bg-[#0F2414] text-[#4D4D4D] dark:text-[#9DB8A3] border-[#E6E6E6] dark:border-[#1D3B24]'
                            }`}
                          >
                            Custeio pela Fábrica (Implasverde)
                          </button>
                          <button
                            type="button"
                            onClick={() => setClicheCostBearer('CLIENTE')}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                              clicheCostBearer === 'CLIENTE'
                                ? 'bg-[#009C3B] text-white border-[#009C3B]'
                                : 'bg-white dark:bg-[#0F2414] text-[#4D4D4D] dark:text-[#9DB8A3] border-[#E6E6E6] dark:border-[#1D3B24]'
                            }`}
                          >
                            Custeio pelo Cliente
                          </button>
                        </div>

                        {clicheCostBearer === 'CLIENTE' && (
                          <div className="pt-1">
                            <label className="block text-[11px] font-semibold text-[#4D4D4D] dark:text-[#9DB8A3] mb-1">
                              Anexar Comprovante para a Clicheria (PDF ou Imagem)
                            </label>
                            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-dashed border-[#009C3B]/40 dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] text-xs font-semibold text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-[#009C3B] dark:text-[#99F90C]" />
                              <span>{paymentProofFile ? paymentProofFile.filename : 'Selecionar comprovante'}</span>
                              <input
                                type="file"
                                accept="application/pdf,image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    setPaymentProofFile({
                                      filename: file.name,
                                      mimeType: file.type || 'application/pdf',
                                      dataBase64: String(reader.result || ''),
                                    });
                                  };
                                  reader.readAsDataURL(file);
                                }}
                              />
                            </label>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2 pt-1 border-t border-[#E6E6E6] dark:border-[#1D3B24]">
                        <span className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">
                          Arte em Corel (.cdr) para a Clicheria (1 código por tamanho)
                        </span>
                        <p className="text-[11px] text-[#4D4D4D] dark:text-[#9DB8A3]">
                          Cada tamanho receberá um código de clichê sequencial e o arquivo será renomeado automaticamente
                          com o nome do cliente e o código do pedido.
                        </p>
                        <div className="space-y-2">
                          {[order.dimensions, ...(order.extra_dimensions || [])].filter(Boolean).map((sizeLabel) => {
                            const staged = corelFilesBySize[sizeLabel];
                            return (
                              <div
                                key={sizeLabel}
                                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24]"
                              >
                                <span className="text-xs font-bold text-[#0E3801] dark:text-[#99F90C]">
                                  Tamanho: {sizeLabel}
                                </span>
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-dashed border-[#009C3B]/40 text-[11px] font-semibold text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer hover:bg-emerald-50 dark:hover:bg-[#132D19]">
                                  <Upload className="w-3.5 h-3.5 text-[#009C3B] dark:text-[#99F90C]" />
                                  <span className="max-w-[200px] truncate">
                                    {staged ? staged.filename : 'Anexar Corel (.cdr)'}
                                  </span>
                                  <input
                                    type="file"
                                    accept=".cdr,.pdf,.ai,.eps,.zip,application/pdf"
                                    className="hidden"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      const reader = new FileReader();
                                      reader.onload = () => {
                                        setCorelFilesBySize((prev) => ({
                                          ...prev,
                                          [sizeLabel]: {
                                            size: sizeLabel,
                                            filename: file.name,
                                            mimeType: file.type || 'application/octet-stream',
                                            dataBase64: String(reader.result || ''),
                                          },
                                        }));
                                      };
                                      reader.readAsDataURL(file);
                                    }}
                                  />
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <button
                      disabled={submitting}
                      onClick={() =>
                        handleTransition('EM_PRODUCAO_CLICHE', {
                          request_advance_nf: requestAdvanceNf,
                          cliche_cost_bearer: clicheCostBearer,
                          payment_proof_attachment:
                            clicheCostBearer === 'CLIENTE' ? paymentProofFile || undefined : undefined,
                          corel_files: Object.values(corelFilesBySize),
                        })
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer disabled:opacity-50"
                    >
                      Emitir Ordem de Produção <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {(order.status === 'EM_PRODUCAO_CLICHE' || order.status === 'CLICHE_ENTREGUE') &&
                  ((order.size_cliche_codes && order.size_cliche_codes.length > 0) ||
                    order.request_advance_nf ||
                    order.cliche_cost_bearer ||
                    (order.corel_files && order.corel_files.length > 0)) && (
                    <div className="p-3.5 rounded-2xl bg-[#F5F5F5] dark:bg-[#08140B] border border-[#E6E6E6] dark:border-[#1D3B24] space-y-2.5 text-xs">
                      <div className="font-extrabold uppercase tracking-wider text-[10px] text-[#4D4D4D] dark:text-[#9DB8A3]">
                        Ordem de Produção &amp; Faturamento
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {order.request_advance_nf && (
                          <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold text-[11px]">
                            NF Prévia Solicitada
                          </span>
                        )}
                        {order.cliche_cost_bearer && (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-[#0F2414] text-[#0E3801] dark:text-[#99F90C] font-bold text-[11px]">
                            Custeio:{' '}
                            {order.cliche_cost_bearer === 'CLIENTE' ? 'Pelo Cliente' : 'Pela Fábrica (Implasverde)'}
                          </span>
                        )}
                      </div>
                      {order.size_cliche_codes && order.size_cliche_codes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {order.size_cliche_codes.map((sc, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] font-semibold"
                            >
                              {sc.size}: <strong className="font-mono text-[#009C3B] dark:text-[#99F90C]">{sc.cliche_code}</strong>
                            </span>
                          ))}
                        </div>
                      )}
                      {order.payment_proof_attachment?.url && (
                        <div>
                          <a
                            href={order.payment_proof_attachment.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] font-bold text-[#009C3B] dark:text-[#99F90C]"
                          >
                            <Download className="w-3.5 h-3.5" /> Comprovante de Pagamento ({order.payment_proof_attachment.filename})
                          </a>
                        </div>
                      )}
                      {order.corel_files && order.corel_files.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {order.corel_files.map((cf) => (
                            <a
                              key={cf.id}
                              href={cf.download_url || cf.url}
                              download={cf.renamed_filename}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#0F2414] border border-[#009C3B]/30 dark:border-[#1D3B24] font-bold text-[#0E3801] dark:text-[#99F90C]"
                            >
                              <Download className="w-3.5 h-3.5" /> {cf.renamed_filename}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                {order.status === 'EM_PRODUCAO_CLICHE' && canTransition('CLICHE_ENTREGUE') && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] mb-1">
                        Código de Rastreio / Conferência no Recebimento
                      </label>
                      <input
                        value={deliveryTracking}
                        onChange={(e) => setDeliveryTracking(e.target.value)}
                        placeholder="Ex: Recebido na portaria, conferido"
                        className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                      />
                    </div>
                    <button
                      disabled={submitting}
                      onClick={() =>
                        handleTransition('CLICHE_ENTREGUE', { delivery_tracking: deliveryTracking })
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer"
                    >
                      Confirmar Entrega / Recebimento do Clichê <Check className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {order.status === 'CLICHE_ENTREGUE' && (
                  <div className="p-3.5 rounded-2xl bg-[#99F90C]/20 dark:bg-emerald-950/60 border border-[#009C3B]/30 dark:border-emerald-800 text-[#0E3801] dark:text-[#99F90C] text-xs font-bold">
                    Clichê entregue e conferido! Fluxo concluído com sucesso.
                    {order.delivery_tracking && (
                      <div className="mt-1 font-normal">Registro: {order.delivery_tracking}</div>
                    )}
                  </div>
                )}

                {(canTransition('CANCELADO') ||
                  (order.status === 'EM_CRIACAO_ARTE' && canTransition('PEDIDO_RECEBIDO'))) && (
                  <div className="pt-2 border-t border-[#E6E6E6] dark:border-[#1D3B24]">
                    {!showCancel ? (
                      <div className="flex flex-wrap items-center gap-4">
                        {order.status === 'EM_CRIACAO_ARTE' && canTransition('PEDIDO_RECEBIDO') && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleTransition('PEDIDO_RECEBIDO')}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:text-amber-800 dark:hover:text-amber-200 cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Desassumir pedido
                          </button>
                        )}
                        {canTransition('CANCELADO') && (
                          <button
                            type="button"
                            onClick={() => setShowCancel(true)}
                            className="inline-flex items-center gap-1 text-xs text-[#4D4D4D] dark:text-[#9DB8A3] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" /> Cancelar pedido
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <input
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="Motivo do cancelamento..."
                          className="flex-1 min-w-[180px] px-3.5 py-1.5 rounded-full bg-white dark:bg-[#0F2414] border border-rose-200 dark:border-rose-800 text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                        />
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleTransition('CANCELADO', { comment: cancelReason.trim() })}
                          className="px-4 py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                        >
                          {submitting ? 'Cancelando...' : 'Confirmar cancelamento'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowCancel(false);
                            setCancelReason('');
                          }}
                          className="px-3 py-1.5 text-xs text-[#4D4D4D] dark:text-[#9DB8A3] cursor-pointer"
                        >
                          Voltar
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Automated Email & WhatsApp Drafts */}
              {drafts.length > 0 && (
                <div className="bg-slate-900 text-slate-100 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Mensagens Prontas (Zero Digitação)
                    </h3>
                    <span className="text-[11px] text-slate-400">E-mail & WhatsApp</span>
                  </div>

                  {drafts.map((draft) => (
                    <div key={draft.id} className="bg-slate-800/90 rounded-xl p-3.5 space-y-2.5 border border-slate-700">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-white">{draft.title}</div>
                          <div className="text-[11px] text-slate-400">Para: {draft.targetLabel}</div>
                        </div>
                      </div>
                      <pre className="text-xs text-slate-200 whitespace-pre-wrap font-sans bg-slate-950/60 p-3 rounded-lg border border-slate-700/80 max-h-44 overflow-y-auto">
                        {draft.body}
                      </pre>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => copyText(draft.id, `${draft.subject}\n\n${draft.body}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-white"
                        >
                          {copiedId === draft.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" /> Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" /> Copiar texto
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openMailClient(draft.to, draft.subject, draft.body)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" /> Abrir no Cliente de Email
                        </button>
                        <button
                          type="button"
                          onClick={() => openGmail(draft.to, draft.subject, draft.body)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Abrir no Gmail
                        </button>
                        <button
                          type="button"
                          onClick={() => openOutlookWeb(draft.to, draft.subject, draft.body)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-xs font-semibold text-white cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Abrir no Outlook
                        </button>
                        <a
                          href={draft.whatsappUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Enviar WhatsApp
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Auditable Timeline */}
              <div className="bg-white dark:bg-[#08140B] rounded-xl border border-slate-200 dark:border-[#1D3B24] p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#9DB8A3] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Histórico Auditável do Pedido
                </h3>
                <div className="space-y-3">
                  {events.map((evt) => (
                    <div key={evt.id} className="flex gap-3 text-xs border-l-2 border-emerald-200 dark:border-[#1D3B24] pl-3 py-0.5">
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800 dark:text-[#F2F7F3]">
                            {evt.actor_name}{' '}
                            <span className="font-normal text-slate-400 dark:text-[#9DB8A3]">({evt.actor_role})</span>
                          </span>
                          <span className="text-[11px] text-slate-400 dark:text-[#9DB8A3]">
                            {formatDateTime(evt.created_at)}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-[#A7C4AE] mt-0.5">{evt.comment}</p>
                        <span className="inline-block mt-1 text-[10px] font-mono text-slate-400 dark:text-[#9DB8A3]/70">
                          {evt.from_status ? `${evt.from_status} → ` : ''}
                          {evt.to_status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          )}
        </div>
      </div>

      <Suspense fallback={null}>
        {showInspector && (
          <ArtworkInspectorModal
            order={order}
            onClose={() => setShowInspector(false)}
            onAnnotationsUpdated={(annotations) => {
              setDetail((prev) =>
                prev ? { ...prev, order: { ...prev.order, art_annotations: annotations } } : prev
              );
              onUpdated();
            }}
          />
        )}
      </Suspense>
    </div>
  );
}
