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
} from 'lucide-react';
import { api, formatBRL, formatDateTime } from '../api';
import { useAuth } from '../context/AuthContext';
import type { ChatMessage, OrderDetailResponse, OrderStatus } from '../types';
import { StatusBadge } from './StatusBadge';
import { BagArtPreview } from './BagArtPreview';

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
  const [deliveryTracking, setDeliveryTracking] = useState('');
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  // Artwork Inspector & Upload state
  const [showInspector, setShowInspector] = useState(false);
  const [dragActive, setDragActive] = useState(false);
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
  const [chatLoading, setChatLoading] = useState(false);
  const [chatText, setChatText] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatNotice, setChatNotice] = useState('');

  async function loadChat() {
    setChatLoading(true);
    try {
      const res = await api.getChatMessages({ orderId });
      setChatMessages(res.messages);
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
      const res = await api.sendChatMessage({ orderId, text: trimmed });
      setChatText('');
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
      setArtUrl(
        o.art_url ||
          `/api/assets/bag-preview.svg?title=${encodeURIComponent(o.client_name)}&tag=${encodeURIComponent(o.dimensions)}`
      );
      setArtNotes(o.art_notes || '');
      setClicheriaName(o.clicheria_name || 'Clicheria Paulista');
      setClicheriaEmail(o.clicheria_email || 'orcamentos@clicheriapaulista.com.br');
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
  }, [orderId]);

  function copyText(id: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleTransition(toStatus: OrderStatus, extra: Record<string, unknown> = {}) {
    setSubmitting(true);
    setError('');
    try {
      await api.transitionOrder(orderId, {
        to_status: toStatus,
        comment,
        ...extra,
      });
      setComment('');
      setRejectComment('');
      setShowCancel(false);
      setCancelReason('');
      await load();
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Erro ao atualizar etapa.');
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
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E3801]/50 p-4">
        <div className="bg-white rounded-3xl p-8 text-sm text-[#4D4D4D]">Carregando pedido...</div>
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 dark:bg-black/70 backdrop-blur-xs p-0 sm:p-6">
      <div className="bg-white dark:bg-[#0F2414] rounded-none sm:rounded-2xl shadow-2xl w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[94dvh] flex flex-col border-0 sm:border border-slate-200 dark:border-[#1D3B24] overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-[#1D3B24] flex items-center justify-between gap-3 bg-slate-50 dark:bg-[#08140B] shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-[#0F2414] text-slate-800 dark:text-[#F2F7F3] border border-transparent dark:border-[#1D3B24]">
                {order.code}
              </span>
              {order.cliche_code && (
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-100 dark:bg-[#0F2414] text-emerald-800 dark:text-[#99F90C] font-semibold border border-transparent dark:border-[#1D3B24]">
                  {order.cliche_code}
                </span>
              )}
              <StatusBadge status={order.status} />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F2F7F3] mt-1 truncate">{order.client_name}</h2>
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
        <div className="px-4 sm:px-6 pt-2 border-b border-slate-200 dark:border-[#1D3B24] bg-slate-50 dark:bg-[#08140B] flex gap-2 shrink-0">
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
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-6">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
              {error}
            </div>
          )}

          {activeTab === 'chat' ? (
            <div className="flex flex-col h-[62dvh] sm:h-[58vh] bg-[#F5F5F5]/70 dark:bg-[#08140B] rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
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
                    return (
                      <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs shadow-xs ${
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
                      </div>
                    );
                  })
                )}
              </div>

              {chatNotice && (
                <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-emerald-50 border border-[#009C3B]/30 text-[#0E3801] text-[11px] font-semibold flex items-center gap-1.5">
                  <MailCheck className="w-3.5 h-3.5 text-[#009C3B] shrink-0" />
                  <span className="truncate">{chatNotice}</span>
                </div>
              )}

              <form
                onSubmit={handleSendChat}
                className="p-3 bg-white border-t border-[#E6E6E6] flex items-center gap-2"
              >
                <input
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={`Enviar mensagem sobre ${order.code}...`}
                  className="flex-1 px-4 py-2.5 rounded-full border border-[#E6E6E6] text-xs focus:outline-none focus:ring-2 focus:ring-[#009C3B]"
                />
                <button
                  type="submit"
                  disabled={chatSending || !chatText.trim()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#009C3B] hover:bg-[#078735] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Enviar
                </button>
              </form>
            </div>
          ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left column: Specs + Art Preview */}
            <div className="lg:col-span-5 space-y-5">
              <BagArtPreview
                artUrl={order.art_preview_url || order.art_url}
                artVersion={order.art_version}
                clientName={order.client_name}
                dimensions={order.dimensions}
                printColors={order.print_colors}
                openAnnotationsCount={openAnnotationsCount}
                onInspect={() => setShowInspector(true)}
              />

              {canUploadArt && (
                <div className="bg-white rounded-2xl border border-[#E6E6E6] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0E3801] flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5 text-[#009C3B]" /> Anexar Arte (PNG, JPG, SVG)
                    </h3>
                    {order.art_metadata && (
                      <span className="text-[10px] text-slate-400 font-mono truncate max-w-[160px]">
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
                          ? 'border-[#009C3B] bg-emerald-50/70'
                          : 'border-slate-300 bg-slate-50/60 hover:border-[#009C3B]/60'
                      }`}
                    >
                      <FileImage className="w-6 h-6 text-[#009C3B] mb-1.5" />
                      <span className="text-xs font-bold text-slate-700">
                        Arraste a arte aqui ou clique para selecionar
                      </span>
                      <span className="text-[11px] text-slate-400 mt-0.5">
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
                    <div className="space-y-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center gap-3">
                        <img
                          src={stagedFile.previewUrl}
                          alt="Pré-visualização"
                          className="w-16 h-16 rounded-lg object-contain bg-white border border-slate-200 p-1"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-800 truncate">
                            {stagedFile.filename}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {(stagedFile.sizeBytes / 1024).toFixed(1)} KB • Nova versão v
                            {(order.art_version || 0) + 1}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStagedFile(null)}
                          className="text-xs text-rose-600 hover:underline font-semibold cursor-pointer"
                        >
                          Remover
                        </button>
                      </div>

                      <input
                        value={uploadNotes}
                        onChange={(e) => setUploadNotes(e.target.value)}
                        placeholder="Observação da nova versão (opcional)..."
                        className="w-full px-3.5 py-2 rounded-full bg-white border border-[#E6E6E6] text-xs"
                      />

                      <button
                        type="button"
                        disabled={uploadingArt}
                        onClick={handleUploadArtwork}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#009C3B] hover:bg-[#078735] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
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

              <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2.5 text-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Especificações da Sacola
                </h3>
                <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs">
                  <div>
                    <span className="text-slate-400 block">Tipo</span>
                    <span className="font-semibold text-slate-800">{order.bag_type}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Dimensão</span>
                    <span className="font-semibold text-slate-800">{order.dimensions}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Material</span>
                    <span className="font-semibold text-slate-800">{order.material}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Cores</span>
                    <span className="font-semibold text-slate-800">{order.print_colors}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Quantidade</span>
                    <span className="font-semibold text-slate-800">
                      {order.quantity.toLocaleString('pt-BR')} un.
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Comercial</span>
                    <span className="font-semibold text-slate-800">{order.commercial_owner}</span>
                  </div>
                </div>
                {order.notes && (
                  <div className="pt-2 border-t border-slate-200 text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">Obs:</span> {order.notes}
                  </div>
                )}
              </div>

              {/* Magic Links */}
              {isInternal && (
                <div className="bg-emerald-50/70 rounded-2xl border border-[#009C3B]/20 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0E3801]">
                    Links Públicos Sem Login (Magic Links)
                  </h3>

                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[#1A1A1A]">Portal do Cliente</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        readOnly
                        value={clientPortalUrl}
                        className="flex-1 text-xs bg-white px-3 py-1.5 rounded-full border border-[#E6E6E6] text-[#4D4D4D] font-mono"
                      />
                      <button
                        onClick={() => copyText('client-link', clientPortalUrl)}
                        className="p-2 rounded-full bg-white border border-[#E6E6E6] text-[#009C3B] hover:bg-emerald-100"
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
                        className="p-2 rounded-full bg-[#009C3B] text-white hover:bg-[#078735]"
                        title="Abrir Portal do Cliente"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[#1A1A1A]">Portal da Clicheria</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        readOnly
                        value={supplierPortalUrl}
                        className="flex-1 text-xs bg-white px-3 py-1.5 rounded-full border border-[#E6E6E6] text-[#4D4D4D] font-mono"
                      />
                      <button
                        onClick={() => copyText('sup-link', supplierPortalUrl)}
                        className="p-2 rounded-full bg-white border border-[#E6E6E6] text-[#009C3B] hover:bg-emerald-100"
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
                        className="p-2 rounded-full bg-[#009C3B] text-white hover:bg-[#078735]"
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
              <div className="bg-white rounded-2xl border border-[#E6E6E6] p-4 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#1A1A1A]">Ações da Etapa Atual</h3>
                  {user && (
                    <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#F5F5F5] border border-[#E6E6E6] text-[#0E3801]">
                      Atuando como: {user.name} ({user.role})
                    </span>
                  )}
                </div>

                {validTransitions.length === 0 &&
                  order.status !== 'CLICHE_ENTREGUE' &&
                  order.status !== 'CANCELADO' && (
                    <div className="p-3 rounded-2xl bg-[#F5F5F5] border border-[#E6E6E6] text-xs text-[#4D4D4D]">
                      Nenhuma ação disponível para o seu perfil (<strong>{user?.role}</strong>) nesta
                      etapa. Aguardando o próximo responsável no fluxo.
                    </div>
                  )}

                {order.status === 'PEDIDO_RECEBIDO' && canTransition('EM_CRIACAO_ARTE') && (
                  <div className="space-y-3">
                    <p className="text-xs text-[#4D4D4D]">
                      Este pedido acabou de chegar do Comercial. Assuma no Design para iniciar a criação da arte.
                    </p>
                    <button
                      disabled={submitting}
                      onClick={() => handleTransition('EM_CRIACAO_ARTE')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] text-white text-xs font-bold hover:bg-[#078735] disabled:opacity-50 cursor-pointer"
                    >
                      Assumir e Iniciar Arte <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {order.status === 'EM_CRIACAO_ARTE' && canTransition('AGUARDANDO_APROVACAO_ARTE') && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-[#1A1A1A] mb-1">
                        URL / Preview da Arte (v{order.art_version})
                      </label>
                      <input
                        value={artUrl}
                        onChange={(e) => setArtUrl(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-full border border-[#E6E6E6] text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1A1A1A] mb-1">
                        Observações para o Cliente
                      </label>
                      <input
                        value={artNotes}
                        onChange={(e) => setArtNotes(e.target.value)}
                        placeholder="Ex: Layout centralizado, cores Pantone conforme briefing"
                        className="w-full px-3.5 py-2 rounded-full border border-[#E6E6E6] text-xs"
                      />
                    </div>
                    <button
                      disabled={submitting}
                      onClick={() =>
                        handleTransition('AGUARDANDO_APROVACAO_ARTE', {
                          art_url: artUrl,
                          art_notes: artNotes,
                        })
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] text-white text-xs font-bold hover:bg-[#078735] disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-4 h-4" /> Enviar Arte v{order.art_version} para Aprovação
                    </button>
                  </div>
                )}

                {order.status === 'AJUSTE_ARTE_SOLICITADO' && canTransition('EM_CRIACAO_ARTE') && (
                  <div className="space-y-3">
                    <p className="text-xs text-orange-700 bg-orange-50 p-3 rounded-2xl border border-orange-200">
                      Cliente solicitou ajuste. Ao iniciar a revisão, a versão será incrementada para{' '}
                      <strong>v{order.art_version + 1}</strong>.
                    </p>
                    <button
                      disabled={submitting}
                      onClick={() => handleTransition('EM_CRIACAO_ARTE')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer"
                    >
                      Iniciar Revisão (v{order.art_version + 1}) <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {order.status === 'AGUARDANDO_APROVACAO_ARTE' &&
                  (canTransition('ARTE_APROVADA') || canTransition('AJUSTE_ARTE_SOLICITADO')) && (
                    <div className="space-y-3 p-4 rounded-2xl bg-[#99F90C]/15 border border-[#009C3B]/30">
                      <p className="text-xs font-bold text-[#0E3801]">
                        Revise o preview da arte v{order.art_version} ao lado e confirme sua decisão:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {canTransition('ARTE_APROVADA') && (
                          <button
                            disabled={submitting}
                            onClick={() =>
                              handleTransition('ARTE_APROVADA', {
                                comment: 'Arte aprovada diretamente pelo cliente no painel.',
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#009C3B] hover:bg-[#078735] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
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
                            className="flex-1 px-3.5 py-2 rounded-full bg-white border border-[#E6E6E6] text-xs"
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
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] mb-1">
                            Nome da Clicheria *
                          </label>
                          <input
                            value={clicheriaName}
                            onChange={(e) => setClicheriaName(e.target.value)}
                            className="w-full px-3.5 py-2 rounded-full border border-[#E6E6E6] text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] mb-1">
                            E-mail da Clicheria
                          </label>
                          <input
                            value={clicheriaEmail}
                            onChange={(e) => setClicheriaEmail(e.target.value)}
                            className="w-full px-3.5 py-2 rounded-full border border-[#E6E6E6] text-xs"
                          />
                        </div>
                      </div>
                      <button
                        disabled={submitting}
                        onClick={() =>
                          handleTransition('AGUARDANDO_ORCAMENTO_CLICHERIA', {
                            clicheria_name: clicheriaName,
                            clicheria_email: clicheriaEmail,
                          })
                        }
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer"
                      >
                        Solicitar Orçamento à Clicheria <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                {order.status === 'AGUARDANDO_ORCAMENTO_CLICHERIA' &&
                  canTransition('ORCAMENTO_RECEBIDO') && (
                    <div className="space-y-3">
                      <p className="text-xs text-[#4D4D4D]">
                        Informe o valor e o prazo de produção do clichê para enviar ao cliente:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] mb-1">
                            Valor (R$) *
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={quoteValue}
                            onChange={(e) => setQuoteValue(e.target.value)}
                            placeholder="650.00"
                            className="w-full px-3.5 py-2 rounded-full border border-[#E6E6E6] text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] mb-1">
                            Prazo (dias úteis) *
                          </label>
                          <input
                            type="number"
                            value={quoteDays}
                            onChange={(e) => setQuoteDays(e.target.value)}
                            placeholder="5"
                            className="w-full px-3.5 py-2 rounded-full border border-[#E6E6E6] text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#1A1A1A] mb-1">
                            Observações
                          </label>
                          <input
                            value={quoteNotes}
                            onChange={(e) => setQuoteNotes(e.target.value)}
                            placeholder="Fotopolímero 1.7mm"
                            className="w-full px-3.5 py-2 rounded-full border border-[#E6E6E6] text-xs"
                          />
                        </div>
                      </div>
                      <button
                        disabled={submitting}
                        onClick={() =>
                          handleTransition('ORCAMENTO_RECEBIDO', {
                            quote_value_brl: Number(quoteValue),
                            quote_lead_time_days: Number(quoteDays),
                            quote_notes: quoteNotes,
                          })
                        }
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer"
                      >
                        Enviar Orçamento Recebido <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                {order.status === 'ORCAMENTO_RECEBIDO' &&
                  canTransition('AGUARDANDO_APROVACAO_ORCAMENTO') && (
                    <div className="space-y-3">
                      <div className="p-3.5 rounded-2xl bg-[#F5F5F5] border border-[#E6E6E6] flex items-center justify-between">
                        <div>
                          <span className="text-xs text-[#4D4D4D] block">
                            Orçamento da {order.clicheria_name}
                          </span>
                          <span className="text-lg font-extrabold text-[#0E3801]">
                            {formatBRL(order.quote_value_brl)} • {order.quote_lead_time_days} dias úteis
                          </span>
                        </div>
                      </div>
                      <button
                        disabled={submitting}
                        onClick={() => handleTransition('AGUARDANDO_APROVACAO_ORCAMENTO')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer"
                      >
                        <Send className="w-4 h-4" /> Enviar Orçamento para Aprovação do Cliente
                      </button>
                    </div>
                  )}

                {order.status === 'AGUARDANDO_APROVACAO_ORCAMENTO' &&
                  (canTransition('ORCAMENTO_APROVADO') || canTransition('ORCAMENTO_RECUSADO')) && (
                    <div className="space-y-3 p-4 rounded-2xl bg-[#99F90C]/15 border border-[#009C3B]/30">
                      <div className="text-xs text-[#0E3801]">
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
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#009C3B] hover:bg-[#078735] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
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
                            className="flex-1 px-3.5 py-2 rounded-full bg-white border border-[#E6E6E6] text-xs"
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
                  <div className="space-y-3">
                    <p className="text-xs text-[#0E3801] bg-[#99F90C]/20 p-3 rounded-2xl border border-[#009C3B]/20">
                      Cliente aprovou o valor de <strong>{formatBRL(order.quote_value_brl)}</strong>! Emita a
                      ordem final de produção para a {order.clicheria_name}.
                    </p>
                    <button
                      disabled={submitting}
                      onClick={() => handleTransition('EM_PRODUCAO_CLICHE')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer"
                    >
                      Emitir Ordem de Produção <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {order.status === 'EM_PRODUCAO_CLICHE' && canTransition('CLICHE_ENTREGUE') && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-[#1A1A1A] mb-1">
                        Código de Rastreio / Conferência no Recebimento
                      </label>
                      <input
                        value={deliveryTracking}
                        onChange={(e) => setDeliveryTracking(e.target.value)}
                        placeholder="Ex: Recebido na portaria, conferido"
                        className="w-full px-3.5 py-2 rounded-full border border-[#E6E6E6] text-xs"
                      />
                    </div>
                    <button
                      disabled={submitting}
                      onClick={() =>
                        handleTransition('CLICHE_ENTREGUE', { delivery_tracking: deliveryTracking })
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] text-white text-xs font-bold hover:bg-[#078735] cursor-pointer"
                    >
                      Confirmar Entrega / Recebimento do Clichê <Check className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {order.status === 'CLICHE_ENTREGUE' && (
                  <div className="p-3.5 rounded-2xl bg-[#99F90C]/20 border border-[#009C3B]/30 text-[#0E3801] text-xs font-bold">
                    Clichê entregue e conferido! Fluxo concluído com sucesso.
                    {order.delivery_tracking && (
                      <div className="mt-1 font-normal">Registro: {order.delivery_tracking}</div>
                    )}
                  </div>
                )}

                {canTransition('CANCELADO') && (
                  <div className="pt-2 border-t border-[#E6E6E6]">
                    {!showCancel ? (
                      <button
                        onClick={() => setShowCancel(true)}
                        className="inline-flex items-center gap-1 text-xs text-[#4D4D4D] hover:text-rose-600 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" /> Cancelar pedido
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 mt-2">
                        <input
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="Motivo do cancelamento..."
                          className="flex-1 px-3.5 py-1.5 rounded-full border border-rose-200 text-xs"
                        />
                        <button
                          disabled={submitting}
                          onClick={() => handleTransition('CANCELADO', { comment: cancelReason })}
                          className="px-4 py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
                        >
                          Confirmar
                        </button>
                        <button
                          onClick={() => setShowCancel(false)}
                          className="px-3 py-1.5 text-xs text-[#4D4D4D]"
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
                          onClick={() => copyText(draft.id, `${draft.subject}\n\n${draft.body}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-white"
                        >
                          {copiedId === draft.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" /> Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" /> Copiar Texto
                            </>
                          )}
                        </button>
                        <a
                          href={draft.mailtoUrl}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white"
                        >
                          <Mail className="w-3.5 h-3.5" /> Abrir E-mail
                        </a>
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
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Histórico Auditável do Pedido
                </h3>
                <div className="space-y-3">
                  {events.map((evt) => (
                    <div key={evt.id} className="flex gap-3 text-xs border-l-2 border-emerald-200 pl-3 py-0.5">
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800">
                            {evt.actor_name}{' '}
                            <span className="font-normal text-slate-400">({evt.actor_role})</span>
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatDateTime(evt.created_at)}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-0.5">{evt.comment}</p>
                        <span className="inline-block mt-1 text-[10px] font-mono text-slate-400">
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
