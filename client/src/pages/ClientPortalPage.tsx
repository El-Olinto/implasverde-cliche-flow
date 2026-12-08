import { lazy, Suspense, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, ThumbsUp, MessageSquareWarning, FileText, Download } from 'lucide-react';
import { api, formatBRL, formatDateTime } from '../api';
import type { Order, OrderEvent } from '../types';
import { BagArtPreview } from '../components/BagArtPreview';
import { StatusBadge } from '../components/StatusBadge';
import { PortalShell } from '../components/PortalShell';

const ArtworkInspectorModal = lazy(() =>
  import('../components/ArtworkInspectorModal').then((m) => ({ default: m.ArtworkInspectorModal }))
);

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
  const [showInspector, setShowInspector] = useState(false);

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
      <div className="min-h-screen bg-[#F5F5F5] dark:bg-[#08140B] flex items-center justify-center p-6 text-[#4D4D4D] dark:text-[#9DB8A3]">
        Carregando portal de aprovação...
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] dark:bg-[#08140B] flex items-center justify-center p-6">
        <div className="bg-white dark:bg-[#0F2414] rounded-2xl border border-rose-200 dark:border-rose-800 p-8 max-w-md text-center space-y-2">
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">Link não encontrado</h1>
          <p className="text-sm text-[#4D4D4D] dark:text-[#C8DACD]">{error}</p>
        </div>
      </div>
    );
  }

  if (!order) return null;

  const isArtApproval = order.status === 'AGUARDANDO_APROVACAO_ARTE';
  const isQuoteApproval = order.status === 'AGUARDANDO_APROVACAO_ORCAMENTO';
  const canRespond = isArtApproval || isQuoteApproval;

  return (
    <PortalShell
      title="Portal do Cliente"
      subtitle={<>Pedido {order.code || 'Aguardando código'} • {order.client_name}</>}
      badge={<StatusBadge status={order.status} />}
    >

        {doneMessage && (
          <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[#0E3801] dark:text-[#99F90C] rounded-2xl p-4 flex items-center gap-3 text-sm font-medium">
            <CheckCircle2 className="w-5 h-5 text-[#009C3B] dark:text-[#99F90C] shrink-0" />
            {doneMessage}
          </div>
        )}

        {error && (
          <div className="bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-2xl p-4 text-sm">
            {error}
          </div>
        )}

        {/* Main Content */}
        <div className="bg-white dark:bg-[#0F2414] rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] p-6 shadow-xs space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#F5F5F5] dark:bg-[#08140B] p-4 rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24]">
            <div>
              <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Sacola</span>
              <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">{order.bag_type}</span>
            </div>
            <div>
              <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">
                {order.extra_dimensions && order.extra_dimensions.length > 0 ? 'Dimensões' : 'Dimensão'}
              </span>
              <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">
                {[order.dimensions, ...(order.extra_dimensions || [])].join(' • ')}
              </span>
            </div>
            <div>
              <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Material</span>
              <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">{order.material}</span>
            </div>
            <div>
              <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Impressão</span>
              <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">
                {order.print_colors} ({order.print_sides === 'FRENTE_VERSO' ? 'Frente e Verso' : 'Somente Frente'})
              </span>
            </div>
            <div>
              <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Peso</span>
              <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">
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
            openAnnotationsCount={(order.art_annotations || []).filter((a) => !a.resolved).length}
            onInspect={order.art_url ? () => setShowInspector(true) : undefined}
          />

          {order.art_notes && (
            <div className="text-sm bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-800 rounded-2xl p-3.5 text-[#4D4D4D] dark:text-[#C8DACD]">
              <strong className="text-blue-900 dark:text-blue-200">Observações do Design:</strong> {order.art_notes}
            </div>
          )}

          {isQuoteApproval && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-5 space-y-2">
              <h2 className="text-sm font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                Orçamento do Clichê para Aprovação
              </h2>
              <div className="flex flex-wrap items-baseline gap-6">
                <div>
                  <span className="text-xs text-amber-700 dark:text-amber-300 block">Valor do Clichê</span>
                  <span className="text-3xl font-black text-[#1A1A1A] dark:text-[#F2F7F3]">
                    {formatBRL(order.quote_value_brl)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-amber-700 dark:text-amber-300 block">Prazo de Confecção</span>
                  <span className="text-xl font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">
                    {order.quote_lead_time_days} dias úteis
                  </span>
                </div>
              </div>
              {order.quote_notes && (
                <p className="text-xs text-amber-900 dark:text-amber-200 pt-1">{order.quote_notes}</p>
              )}
              {order.quote_attachment && order.quote_attachment.url && (
                <div className="pt-2">
                  <a
                    href={order.quote_attachment.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-amber-900/40"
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
            <div className="border-t border-[#E6E6E6] dark:border-[#1D3B24] pt-5 space-y-4">
              <h3 className="text-base font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">
                {isArtApproval
                  ? `Você aprova a arte (versão v${order.art_version})?`
                  : 'Você aprova o orçamento do clichê para iniciar a produção?'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4D4D4D] dark:text-[#C8DACD] mb-1">
                    Seu Nome / Responsável
                  </label>
                  <input
                    value={actorName}
                    onChange={(e) => setActorName(e.target.value)}
                    className="w-full px-3 py-2 rounded-2xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4D4D4D] dark:text-[#C8DACD] mb-1">
                  Comentários ou Solicitação de Ajuste (obrigatório caso não aprove)
                </label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Ex: Tudo certo, pode seguir! Ou descreva o ajuste necessário..."
                  className="w-full px-3 py-2 rounded-2xl border border-slate-300 text-sm"
                />
              </div>

              {isArtApproval && (
                <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-4 space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
                    Checklist Pré-Impressão Obrigatório
                  </p>
                  <label className="flex items-center gap-2.5 text-xs text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkSpelling}
                      onChange={(e) => setChkSpelling(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#009C3B]"
                    />
                    Ortografia, telefones e textos conferidos
                  </label>
                  <label className="flex items-center gap-2.5 text-xs text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkDimensions}
                      onChange={(e) => setChkDimensions(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#009C3B]"
                    />
                    Dimensões da sacola conferidas ({order.dimensions})
                  </label>
                  <label className="flex items-center gap-2.5 text-xs text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkColors}
                      onChange={(e) => setChkColors(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#009C3B]"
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
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#009C3B] text-white font-bold text-sm hover:bg-[#078735] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                >
                  <ThumbsUp className="w-4 h-4" />
                  {isArtApproval ? 'Aprovar Arte' : 'Aprovar Orçamento'}
                </button>
                <button
                  disabled={submitting}
                  onClick={() => respond('REJECT')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white dark:bg-[#0F2414] border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold text-sm hover:bg-rose-50 dark:hover:bg-rose-950/40 dark:bg-rose-950/50 disabled:opacity-50"
                >
                  <MessageSquareWarning className="w-4 h-4" />
                  {isArtApproval ? 'Solicitar Ajuste na Arte' : 'Recusar Orçamento'}
                </button>
              </div>
            </div>
          ) : (
            <div className="border-t border-[#E6E6E6] dark:border-[#1D3B24] pt-4 text-sm text-[#4D4D4D] dark:text-[#C8DACD]">
              Nenhuma ação pendente sua neste momento. Status atual: <strong>{order.status}</strong>.
            </div>
          )}
        </div>

        {/* Simple Timeline */}
        <div className="bg-white dark:bg-[#0F2414] rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D] dark:text-[#9DB8A3]">
            Histórico do Pedido
          </h3>
          <div className="space-y-2.5">
            {events.map((evt) => (
              <div key={evt.id} className="text-xs flex justify-between gap-3 border-b border-[#E6E6E6] dark:border-[#1D3B24] pb-2">
                <div>
                  <span className="font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">{evt.actor_name}: </span>
                  <span className="text-[#4D4D4D] dark:text-[#C8DACD]">{evt.comment}</span>
                </div>
                <span className="text-[#4D4D4D] dark:text-[#9DB8A3] shrink-0">{formatDateTime(evt.created_at)}</span>
              </div>
            ))}
          </div>
        </div>

        <Suspense fallback={null}>
          {showInspector && (
            <ArtworkInspectorModal
              order={order}
              allowAnnotations={false}
              onClose={() => setShowInspector(false)}
            />
          )}
        </Suspense>
    </PortalShell>
  );
}
