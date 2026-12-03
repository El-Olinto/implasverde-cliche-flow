import { useEffect, useState } from 'react';
import { X, PlusCircle, UserPlus } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import type { ClientRecord } from '../types';

interface NewOrderModalProps {
  onClose: () => void;
  onCreated: () => void;
}

const DIMENSION_PRESETS = [
  '30x40 cm',
  '38x48 cm',
  '40x50 cm',
  '50x60 cm',
  '56x80 cm',
  '60x70 cm',
  '80x90 cm',
  '100x60 cm (Bobina)',
];

const BAG_TYPES = [
  'Sacola Alça Camiseta',
  'Sacola Alça Camiseta Reforçada',
  'Sacola Boca de Palhaço (Vazada)',
  'Sacola Alça Fita',
  'Bobina Impressa',
];

export function NewOrderModal({ onClose, onCreated }: NewOrderModalProps) {
  const { user } = useAuth();
  const isClient = user?.role === 'CLIENTE';
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [showNewClientForm, setShowNewClientForm] = useState(false);
  const [savingClient, setSavingClient] = useState(false);
  const [newClientForm, setNewClientForm] = useState({
    client_code: '',
    name: '',
    store_name: '',
    email: '',
    phone: '',
  });
  const [form, setForm] = useState({
    client_record_id: '',
    client_code: '',
    client_name: isClient ? (user?.name || '') : '',
    client_store: isClient ? (user?.company_name || '') : '',
    client_email: isClient ? (user?.email || '') : '',
    client_phone: '',
    commercial_owner: isClient ? 'Portal do Cliente' : 'Mariana (Comercial)',
    bag_type: 'Sacola Alça Camiseta',
    dimensions: '40x50 cm',
    material: 'PEAD Virgem 0,04mm',
    print_colors: '2 cores (Verde + Branco)',
    quantity: 100,
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isClient) {
      api
        .listClients()
        .then((res) => setClients(res.clients || []))
        .catch(() => {});
    }
  }, [isClient]);

  function handleSelectClient(clientId: string) {
    const found = clients.find((c) => c.id === clientId);
    if (!found) {
      setForm((prev) => ({ ...prev, client_record_id: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      client_record_id: found.id,
      client_code: found.client_code,
      client_name: found.name,
      client_store: found.store_name,
      client_email: found.email || prev.client_email,
      client_phone: found.phone || prev.client_phone,
    }));
  }

  async function handleCreateClient() {
    setError('');
    setSavingClient(true);
    try {
      const res = await api.createClient(newClientForm);
      const created = res.client;
      setClients((prev) => [...prev, created]);
      setForm((prev) => ({
        ...prev,
        client_record_id: created.id,
        client_code: created.client_code,
        client_name: created.name,
        client_store: created.store_name,
        client_email: created.email || prev.client_email,
        client_phone: created.phone || prev.client_phone,
      }));
      setNewClientForm({ client_code: '', name: '', store_name: '', email: '', phone: '' });
      setShowNewClientForm(false);
    } catch (err: any) {
      setError(err.message || 'Erro ao cadastrar cliente.');
    } finally {
      setSavingClient(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.createOrder(form);
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Erro ao criar pedido.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs p-0 sm:p-4">
      <div className="bg-white dark:bg-[#0F2414] rounded-none sm:rounded-2xl shadow-2xl w-full max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] flex flex-col border-0 sm:border border-slate-200 dark:border-[#1D3B24] overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-[#1D3B24] sticky top-0 bg-white dark:bg-[#0F2414] z-10 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#F2F7F3]">
              {isClient ? 'Solicitar Novo Pedido' : 'Novo Pedido — Comercial'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#9DB8A3]">
              {isClient
                ? 'Envie as especificações da sua sacola para iniciarmos a criação da arte.'
                : 'Cadastre as especificações da sacola para iniciar o fluxo no Design.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-slate-400 dark:text-[#9DB8A3] hover:text-slate-600 dark:hover:text-[#F2F7F3] hover:bg-slate-100 dark:hover:bg-[#132D19] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
              {error}
            </div>
          )}

          {!isClient && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#08140B] border border-slate-200 dark:border-[#1D3B24] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 dark:text-[#F2F7F3]">
                  Cliente Cadastrado (ID + Nome + Loja)
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewClientForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#009C3B] dark:text-[#99F90C] hover:underline cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {showNewClientForm ? 'Fechar cadastro' : '+ Cadastrar Cliente'}
                </button>
              </div>

              <select
                value={form.client_record_id}
                onChange={(e) => handleSelectClient(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] text-sm text-slate-900 dark:text-[#F2F7F3]"
              >
                <option value="">— Selecionar cliente cadastrado (ou preencher manualmente) —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.client_code} • {c.name} — {c.store_name}
                  </option>
                ))}
              </select>

              {showNewClientForm && (
                <div className="p-3 rounded-lg bg-white dark:bg-[#0F2414] border border-emerald-200 dark:border-[#1D3B24] space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      value={newClientForm.client_code}
                      onChange={(e) => setNewClientForm({ ...newClientForm, client_code: e.target.value })}
                      placeholder="ID (auto: CLI-001)"
                      className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-xs"
                    />
                    <input
                      value={newClientForm.name}
                      onChange={(e) => setNewClientForm({ ...newClientForm, name: e.target.value })}
                      placeholder="Nome do Cliente *"
                      className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-xs"
                    />
                    <input
                      value={newClientForm.store_name}
                      onChange={(e) => setNewClientForm({ ...newClientForm, store_name: e.target.value })}
                      placeholder="Loja / Estabelecimento *"
                      className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="email"
                      value={newClientForm.email}
                      onChange={(e) => setNewClientForm({ ...newClientForm, email: e.target.value })}
                      placeholder="E-mail (opcional)"
                      className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-xs"
                    />
                    <input
                      value={newClientForm.phone}
                      onChange={(e) => setNewClientForm({ ...newClientForm, phone: e.target.value })}
                      placeholder="WhatsApp (opcional)"
                      className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={savingClient}
                    onClick={handleCreateClient}
                    className="px-3.5 py-1.5 rounded-lg bg-[#009C3B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {savingClient ? 'Cadastrando...' : 'Salvar Cliente no Cadastro'}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {!isClient && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                  ID do Cliente
                </label>
                <input
                  value={form.client_code}
                  onChange={(e) => setForm({ ...form, client_code: e.target.value.toUpperCase() })}
                  placeholder="Ex: CLI-001"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm font-mono text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                Nome do Cliente *
              </label>
              <input
                required
                value={form.client_name}
                onChange={(e) => setForm({ ...form, client_name: e.target.value })}
                placeholder="Ex: João Silva"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                Loja / Estabelecimento *
              </label>
              <input
                required
                value={form.client_store}
                onChange={(e) => setForm({ ...form, client_store: e.target.value })}
                placeholder="Ex: Supermercado Bom Preço"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!isClient && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                  Responsável Comercial
                </label>
                <input
                  value={form.commercial_owner}
                  onChange={(e) => setForm({ ...form, commercial_owner: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                E-mail do Cliente
              </label>
              <input
                type="email"
                disabled={isClient}
                value={form.client_email}
                onChange={(e) => setForm({ ...form, client_email: e.target.value })}
                placeholder="compras@cliente.com.br"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] disabled:opacity-70 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                WhatsApp do Cliente (com DDI/DDD)
              </label>
              <input
                value={form.client_phone}
                onChange={(e) => setForm({ ...form, client_phone: e.target.value })}
                placeholder="5511999998888"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                Tipo de Sacola *
              </label>
              <select
                value={form.bag_type}
                onChange={(e) => setForm({ ...form, bag_type: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
              >
                {BAG_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                Dimensão (Padrões Implasverde) *
              </label>
              <input
                required
                list="dimension-presets"
                value={form.dimensions}
                onChange={(e) => setForm({ ...form, dimensions: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
              />
              <datalist id="dimension-presets">
                {DIMENSION_PRESETS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                Material / Espessura *
              </label>
              <input
                required
                value={form.material}
                onChange={(e) => setForm({ ...form, material: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                Cores de Impressão *
              </label>
              <input
                required
                value={form.print_colors}
                onChange={(e) => setForm({ ...form, print_colors: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
                Peso (kg)
              </label>
              <input
                type="number"
                min={1}
                step="0.5"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#F2F7F3] mb-1">
              Observações do Comercial / Briefing da Arte
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Detalhes do logo, cores Pantone, prazo desejado pelo cliente..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-sm text-slate-900 dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#00A63C]"
            />
          </div>

          </div>

          <div className="flex justify-end gap-3 px-4 sm:px-6 py-3.5 border-t border-slate-100 dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-[#9DB8A3] hover:bg-slate-100 dark:hover:bg-[#132D19] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] dark:hover:bg-[#009C3B] text-white disabled:opacity-50 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              {loading ? 'Salvando...' : 'Criar Pedido'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
