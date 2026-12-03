import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, ThumbsUp, MessageSquareWarning, FileText, Download } from 'lucide-react';
import { api, formatBRL, formatDateTime } from '../api';
import type { Order, OrderEvent } from '../types';
import { BagArtPreview } from '../components/BagArtPreview';
import { StatusBadge } from '../components/StatusBadge';

export function ClientPortalPage() {
  const { token } = useParams<{ token: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actorName, setActorName] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [doneMessage, setDoneMessage] = useState('');
  const [chkSpelling, setChkSpelling] = useState(false);
  const [chkDimensions, setChkDimensions] = useState(false);
  const [chkColors, setChkColors] = useState(false);

  async function load() {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.getClientPortal(token);
      setOrder(res.order);
      setEvents(res.events || []);
      setActorName(res.order.client_name);
    } catch (err: any) {
      setError(err.message || 'Link inválido.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [token]);

  async function respond(action: 'APPROVE' | 'REJECT') {
    if (!token) return;
    const isArt = order?.status === 'AGUARDANDO_APROVACAO_ARTE';
    if (action === 'APPROVE' && isArt && (!chkSpelling || !chkDimensions || !chkColors)) {
      setError('Confirme todos os itens do checklist pré-impressão antes de aprovar a arte.');
      return;
    }
    if (action === 'REJECT' && !comment.trim()) {
      setError('Por favor, descreva o motivo ou os ajustes desejados no campo abaixo.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const checklistNote =
        action === 'APPROVE' && isArt
          ? '[Checklist Pré-Impressão: Ortografia/telefones/textos OK • Dimensões da sacola OK • Cores de impressão OK]'
          : '';
      const finalComment = [checklistNote, comment.trim()].filter(Boolean).join(' — ');
      await api.respondClientPortal(token, {
        action,
        actor_name: actorName || order?.client_name || 'Cliente',
        comment: finalComment,
      });
      setDoneMessage(
        action === 'APPROVE'
          ? 'Aprovação registrada com sucesso! Nossa equipe já foi notificada.'
          : 'Solicitação registrada! Nossa equipe de Design/Atendimento já recebeu suas observações.'
      );
      setComment('');
      await load();
    } catch (err: any) {
      setError(err.message || 'Erro ao registrar resposta.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-500">
        Carregando portal de aprovação...
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-rose-200 p-8 max-w-md text-center space-y-2">
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">Link não encontrado</h1>
          <p className="text-sm text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!order) return null;

  const isArtApproval = order.status === 'AGUARDANDO_APROVACAO_ARTE';
  const isQuoteApproval = order.status === 'AGUARDANDO_APROVACAO_ORCAMENTO';
  const canRespond = isArtApproval || isQuoteApproval;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Brand Header */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black">
              IV
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900">
                Implasverde — Portal do Cliente
              </h1>
              <p className="text-xs text-slate-500">
                Pedido {order.code || 'Aguardando código'} • {order.client_name}
              </p>
            </div>
          </div>
          <StatusBadge status={order.status} />
        </div>

        {doneMessage && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl p-4 flex items-center gap-3 text-sm font-medium">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            {doneMessage}
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-sm">
            {error}
          </div>
        )}

        {/* Main Content */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <span className="text-slate-400 block">Sacola</span>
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
              <span className="text-slate-400 block">Impressão</span>
              <span className="font-semibold text-slate-800">{order.print_colors}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Peso</span>
              <span className="font-semibold text-slate-800">
                {Number(order.quantity).toLocaleString('pt-BR')} kg
              </span>
            </div>
          </div>

          <BagArtPreview
            artUrl={order.art_url}
            artVersion={order.art_version}
            clientName={order.client_name}
            dimensions={order.dimensions}
            printColors={order.print_colors}
          />

          {order.art_notes && (
            <div className="text-sm bg-blue-50/70 border border-blue-100 rounded-xl p-3.5 text-slate-700">
              <strong className="text-blue-900">Observações do Design:</strong> {order.art_notes}
            </div>
          )}

          {isQuoteApproval && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-2">
              <h2 className="text-sm font-bold text-amber-900 uppercase tracking-wider">
                Orçamento do Clichê para Aprovação
              </h2>
              <div className="flex flex-wrap items-baseline gap-6">
                <div>
                  <span className="text-xs text-amber-700 block">Valor do Clichê</span>
                  <span className="text-3xl font-black text-slate-900">
                    {formatBRL(order.quote_value_brl)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-amber-700 block">Prazo de Confecção</span>
                  <span className="text-xl font-bold text-slate-800">
                    {order.quote_lead_time_days} dias úteis
                  </span>
                </div>
              </div>
              {order.quote_notes && (
                <p className="text-xs text-amber-900 pt-1">{order.quote_notes}</p>
              )}
              {order.quote_attachment && order.quote_attachment.url && (
                <div className="pt-2">
                  <a
                    href={order.quote_attachment.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold text-amber-900 hover:bg-amber-100/60"
                  >
                    <FileText className="w-4 h-4" />
                    <span>{order.quote_attachment.filename || 'Orçamento anexo'}</span>
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}

          {canRespond ? (
            <div className="border-t border-slate-200 pt-5 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                {isArtApproval
                  ? `Você aprova a arte (versão v${order.art_version})?`
                  : 'Você aprova o orçamento do clichê para iniciar a produção?'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Seu Nome / Responsável
                  </label>
                  <input
                    value={actorName}
                    onChange={(e) => setActorName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Comentários ou Solicitação de Ajuste (obrigatório caso não aprove)
                </label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Ex: Tudo certo, pode seguir! Ou descreva o ajuste necessário..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              {isArtApproval && (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                    Checklist Pré-Impressão Obrigatório
                  </p>
                  <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkSpelling}
                      onChange={(e) => setChkSpelling(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-600"
                    />
                    Ortografia, telefones e textos conferidos
                  </label>
                  <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkDimensions}
                      onChange={(e) => setChkDimensions(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-600"
                    />
                    Dimensões da sacola conferidas ({order.dimensions})
                  </label>
                  <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkColors}
                      onChange={(e) => setChkColors(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-600"
                    />
                    Cores de impressão conferidas ({order.print_colors})
                  </label>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  disabled={
                    submitting ||
                    (isArtApproval && (!chkSpelling || !chkDimensions || !chkColors))
                  }
                  onClick={() => respond('APPROVE')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                >
                  <ThumbsUp className="w-4 h-4" />
                  {isArtApproval ? 'Aprovar Arte' : 'Aprovar Orçamento'}
                </button>
                <button
                  disabled={submitting}
                  onClick={() => respond('REJECT')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-rose-300 text-rose-700 font-semibold text-sm hover:bg-rose-50 disabled:opacity-50"
                >
                  <MessageSquareWarning className="w-4 h-4" />
                  {isArtApproval ? 'Solicitar Ajuste na Arte' : 'Recusar Orçamento'}
                </button>
              </div>
            </div>
          ) : (
            <div className="border-t border-slate-200 pt-4 text-sm text-slate-600">
              Nenhuma ação pendente sua neste momento. Status atual: <strong>{order.status}</strong>.
            </div>
          )}
        </div>

        {/* Simple Timeline */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Histórico do Pedido
          </h3>
          <div className="space-y-2.5">
            {events.map((evt) => (
              <div key={evt.id} className="text-xs flex justify-between gap-3 border-b border-slate-100 pb-2">
                <div>
                  <span className="font-bold text-slate-800">{evt.actor_name}: </span>
                  <span className="text-slate-600">{evt.comment}</span>
                </div>
                <span className="text-slate-400 shrink-0">{formatDateTime(evt.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
