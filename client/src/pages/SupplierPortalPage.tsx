import { lazy, Suspense, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, Send, PackageCheck, Upload, FileText, Download } from 'lucide-react';
import { api, formatBRL, formatDateTime } from '../api';
import type { Order, OrderEvent } from '../types';
import { BagArtPreview } from '../components/BagArtPreview';
import { StatusBadge } from '../components/StatusBadge';
import { PortalShell } from '../components/PortalShell';

const ArtworkInspectorModal = lazy(() =>
  import('../components/ArtworkInspectorModal').then((m) => ({ default: m.ArtworkInspectorModal }))
);

export function SupplierPortalPage() {
  const { token } = useParams<{ token: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [doneMessage, setDoneMessage] = useState('');

  const [actorName, setActorName] = useState('');
  const [quoteValue, setQuoteValue] = useState('');
  const [quoteDays, setQuoteDays] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteFile, setQuoteFile] = useState<{
    filename: string;
    mimeType: string;
    dataBase64: string;
  } | null>(null);
  const [deliveryTracking, setDeliveryTracking] = useState('');
  const [showInspector, setShowInspector] = useState(false);

  async function load() {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.getSupplierPortal(token);
      setOrder(res.order);
      setEvents(res.events || []);
      setActorName(res.order.clicheria_name || 'Clicheria');
    } catch (err: any) {
      setError(err.message || 'Link inválido.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [token]);

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError('');
    try {
      await api.respondSupplierPortal(token, {
        action: 'SUBMIT_QUOTE',
        actor_name: actorName,
        quote_value_brl: Number(quoteValue),
        quote_lead_time_days: Number(quoteDays),
        quote_notes: quoteNotes,
        quote_attachment: quoteFile || undefined,
      });
      setDoneMessage('Orçamento enviado para a Implasverde com sucesso!');
      await load();
    } catch (err: any) {
      setError(err.message || 'Erro ao enviar orçamento.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkDelivered(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError('');
    try {
      await api.respondSupplierPortal(token, {
        action: 'MARK_DELIVERED',
        actor_name: actorName,
        delivery_tracking: deliveryTracking,
      });
      setDoneMessage('Entrega/despacho do clichê registrado com sucesso!');
      await load();
    } catch (err: any) {
      setError(err.message || 'Erro ao registrar entrega.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] dark:bg-[#08140B] flex items-center justify-center p-6 text-[#4D4D4D] dark:text-[#9DB8A3]">
        Carregando portal da clicheria...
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

  const isWaitingQuote = order.status === 'AGUARDANDO_ORCAMENTO_CLICHERIA';
  const isInProduction = order.status === 'EM_PRODUCAO_CLICHE';

  return (
    <PortalShell
      title="Portal da Clicheria"
      subtitle={<>Pedido {order.code || 'Aguardando código'}{order.cliche_code ? ` (${order.cliche_code})` : ''} • Cliente: {order.client_name}</>}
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

        <div className="bg-white dark:bg-[#0F2414] rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] p-6 shadow-xs space-y-6">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D] dark:text-[#9DB8A3] mb-3">
              Especificações Técnicas para Clichê
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-[#F5F5F5] dark:bg-[#08140B] p-4 rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24]">
              <div>
                <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Tipo de Sacola</span>
                <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">{order.bag_type}</span>
              </div>
              <div>
                <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Dimensões</span>
                <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">
                  {[order.dimensions, ...(order.extra_dimensions || [])].join(' • ')}
                </span>
              </div>
              <div>
                <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Material</span>
                <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">{order.material}</span>
              </div>
              <div>
                <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Cores / Lados</span>
                <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">
                  {order.print_colors} ({order.print_sides === 'FRENTE_VERSO' ? 'Frente e Verso' : 'Somente Frente'})
                </span>
              </div>
              <div>
                <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Arte Aprovada</span>
                <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">Versão v{order.art_version}</span>
              </div>
              <div>
                <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Peso</span>
                <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F7F3]">
                  {Number(order.quantity).toLocaleString('pt-BR')} kg
                </span>
              </div>
              {order.cliche_code && (
                <div>
                  <span className="text-[#4D4D4D] dark:text-[#9DB8A3] block">Código Clichê</span>
                  <span className="font-mono font-bold text-emerald-700">{order.cliche_code}</span>
                </div>
              )}
            </div>
            {((order.size_cliche_codes && order.size_cliche_codes.length > 0) ||
              order.request_advance_nf ||
              order.cliche_cost_bearer ||
              order.payment_proof_attachment ||
              (order.corel_files && order.corel_files.length > 0)) && (
              <div className="mt-3 p-4 rounded-2xl bg-emerald-50/70 dark:bg-[#08140B] border border-[#009C3B]/25 dark:border-[#1D3B24] space-y-2.5 text-xs">
                <div className="flex flex-wrap gap-2">
                  {order.request_advance_nf && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold text-[11px]">
                      NF Prévia Solicitada
                    </span>
                  )}
                  {order.cliche_cost_bearer && (
                    <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#0F2414] border border-[#009C3B]/30 text-[#0E3801] dark:text-[#99F90C] font-bold text-[11px]">
                      Custeio: {order.cliche_cost_bearer === 'CLIENTE' ? 'Pelo Cliente' : 'Pela Fábrica (Implasverde)'}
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
                        {sc.size}:{' '}
                        <strong className="font-mono text-[#009C3B] dark:text-[#99F90C]">{sc.cliche_code}</strong>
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
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] font-bold text-[#009C3B] dark:text-[#99F90C]"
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
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#009C3B] text-white font-bold hover:bg-[#078735]"
                      >
                        <Download className="w-3.5 h-3.5" /> {cf.renamed_filename}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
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

          {isWaitingQuote && (
            <form onSubmit={handleSubmitQuote} className="border-t border-[#E6E6E6] dark:border-[#1D3B24] pt-5 space-y-4">
              <h3 className="text-base font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">Enviar Orçamento do Clichê</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4D4D4D] dark:text-[#C8DACD] mb-1">
                    Responsável / Clicheria
                  </label>
                  <input
                    required
                    value={actorName}
                    onChange={(e) => setActorName(e.target.value)}
                    className="w-full px-3 py-2 rounded-2xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4D4D4D] dark:text-[#C8DACD] mb-1">
                    Valor Total (R$) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={quoteValue}
                    onChange={(e) => setQuoteValue(e.target.value)}
                    placeholder="680.00"
                    className="w-full px-3 py-2 rounded-2xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4D4D4D] dark:text-[#C8DACD] mb-1">
                    Prazo (dias úteis) *
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={quoteDays}
                    onChange={(e) => setQuoteDays(e.target.value)}
                    placeholder="5"
                    className="w-full px-3 py-2 rounded-2xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4D4D4D] dark:text-[#C8DACD] mb-1">
                  Observações Técnicas (espessura, montagem, etc.)
                </label>
                <textarea
                  rows={2}
                  value={quoteNotes}
                  onChange={(e) => setQuoteNotes(e.target.value)}
                  placeholder="Ex: Fotopolímero 1.7mm incluso montagem."
                  className="w-full px-3 py-2 rounded-2xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4D4D4D] dark:text-[#C8DACD] mb-1">
                  Anexar Orçamento Próprio (PDF ou Imagem — opcional)
                </label>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-dashed border-slate-300 dark:border-[#1D3B24] bg-[#F5F5F5] dark:bg-[#08140B] hover:bg-slate-100 dark:hover:bg-[#132D19] text-xs font-semibold text-[#4D4D4D] dark:text-[#C8DACD] cursor-pointer">
                  <Upload className="w-4 h-4 text-purple-600" />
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
                {order.quote_attachment && !quoteFile && (
                  <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-purple-700">
                    <FileText className="w-3.5 h-3.5" />
                    <span>Anexo atual: {order.quote_attachment.filename}</span>
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#009C3B] text-white font-bold text-sm hover:bg-purple-700 disabled:opacity-50"
              >
                <Send className="w-4 h-4" /> Enviar Orçamento para Implasverde
              </button>
            </form>
          )}

          {isInProduction && (
            <form onSubmit={handleMarkDelivered} className="border-t border-[#E6E6E6] dark:border-[#1D3B24] pt-5 space-y-4">
              <div className="p-4 rounded-2xl bg-cyan-50 border border-cyan-200 text-sm text-cyan-900">
                <strong>Ordem de Produção Autorizada!</strong> Valor aprovado:{' '}
                {formatBRL(order.quote_value_brl)} • Prazo: {order.quote_lead_time_days} dias úteis.
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4D4D4D] dark:text-[#C8DACD] mb-1">
                  Rastreio / Comprovante de Entrega
                </label>
                <input
                  value={deliveryTracking}
                  onChange={(e) => setDeliveryTracking(e.target.value)}
                  placeholder="Ex: Motoboy João - entregue em 02/12"
                  className="w-full px-3 py-2 rounded-2xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#009C3B] text-white font-bold text-sm hover:bg-[#078735] disabled:opacity-50"
              >
                <PackageCheck className="w-4 h-4" /> Confirmar Entrega do Clichê
              </button>
            </form>
          )}

          {!isWaitingQuote && !isInProduction && (
            <div className="border-t border-[#E6E6E6] dark:border-[#1D3B24] pt-4 text-sm text-[#4D4D4D] dark:text-[#C8DACD]">
              Status atual do pedido: <strong>{order.status}</strong>.
              {order.quote_value_brl && (
                <span className="ml-2">
                  Orçamento registrado: {formatBRL(order.quote_value_brl)} (
                  {order.quote_lead_time_days} dias úteis).
                </span>
              )}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#0F2414] rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] p-5 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D] dark:text-[#9DB8A3]">
            Histórico do Pedido
          </h3>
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
