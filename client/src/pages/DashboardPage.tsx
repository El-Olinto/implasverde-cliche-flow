import { useEffect, useState } from 'react';
import {
  LayoutGrid,
  Table as TableIcon,
  Plus,
  Search,
  RefreshCw,
  Layers,
  UserCheck,
  Factory,
  CheckCircle2,
  Palette,
  LogOut,
  Users,
  DollarSign,
  MessageSquare,
  Mail,
  Terminal,
  Megaphone,
} from 'lucide-react';
import { api, formatBRL } from '../api';
import { useAuth } from '../context/AuthContext';
import type { Order, OrdersListResponse, Role } from '../types';
import { ImplasverdeLogo } from '../components/ImplasverdeLogo';
import { PipelineBoard } from '../components/PipelineBoard';
import { NewOrderModal } from '../components/NewOrderModal';
import { OrderDetailModal } from '../components/OrderDetailModal';
import { UsersModal } from '../components/UsersModal';
import { ChatDrawer } from '../components/ChatDrawer';
import { EmailNotificationsModal } from '../components/EmailNotificationsModal';
import { DevControlPanelModal } from '../components/DevControlPanelModal';

const ROLE_LABELS: Record<Role, string> = {
  COMERCIAL: 'Comercial',
  DESIGN: 'Design',
  CLIENTE: 'Cliente',
  CLICHERIA: 'Clicheria',
  GESTOR: 'Gestor / Admin',
  DEV: 'DEV + DESIGN',
};

const WORKSPACE_INFO: Record<Role, { title: string; subtitle: string }> = {
  COMERCIAL: {
    title: 'Workspace Comercial',
    subtitle: 'Cadastre novos pedidos, acompanhe aprovações e gerencie o contato com o cliente.',
  },
  DESIGN: {
    title: 'Workspace de Design & Marketing',
    subtitle: 'Assuma pedidos, envie artes para aprovação, solicite cotações e confira clichês.',
  },
  CLIENTE: {
    title: 'Meus Pedidos — Portal do Cliente',
    subtitle: 'Visualize apenas os pedidos da sua empresa, aprove artes e autorize orçamentos.',
  },
  CLICHERIA: {
    title: 'Cotações e Ordens de Clichê',
    subtitle: 'Envie orçamentos com valor e prazo e confirme a entrega dos clichês em produção.',
  },
  GESTOR: {
    title: 'Painel Executivo — Gestor Implasverde',
    subtitle: 'Visão completa do pipeline, KPIs consolidados, auditoria e gestão de usuários.',
  },
  DEV: {
    title: 'Workspace Dev & Design — Super Admin',
    subtitle: 'Fluxo completo de Design + controle total de usuários, configurações e banco de dados.',
  },
};

const ROLE_FILTERS_BY_USER: Record<Role, { id: string; label: string }[]> = {
  COMERCIAL: [
    { id: 'ALL', label: 'Todos' },
    { id: 'DESIGN', label: 'Com o Design' },
    { id: 'CLIENTE', label: 'Aguardando Cliente' },
    { id: 'CLICHERIA', label: 'Na Clicheria' },
    { id: 'CONCLUIDO', label: 'Concluídos' },
  ],
  DESIGN: [
    { id: 'ALL', label: 'Todos' },
    { id: 'DESIGN', label: 'Minha Fila (Design)' },
    { id: 'CLIENTE', label: 'Aguardando Cliente' },
    { id: 'CLICHERIA', label: 'Na Clicheria' },
    { id: 'CONCLUIDO', label: 'Concluídos' },
  ],
  CLIENTE: [
    { id: 'ALL', label: 'Meus Pedidos' },
    { id: 'CLIENTE', label: 'Pendentes de Minha Ação' },
    { id: 'CLICHERIA', label: 'Em Produção / Clicheria' },
    { id: 'CONCLUIDO', label: 'Concluídos' },
  ],
  CLICHERIA: [
    { id: 'ALL', label: 'Todas as Ordens' },
    { id: 'CLICHERIA', label: 'Aguardando Minha Ação' },
    { id: 'CONCLUIDO', label: 'Entregues' },
  ],
  GESTOR: [
    { id: 'ALL', label: 'Todos' },
    { id: 'DESIGN', label: 'Com o Design' },
    { id: 'CLIENTE', label: 'Aguardando Cliente' },
    { id: 'CLICHERIA', label: 'Na Clicheria' },
    { id: 'CONCLUIDO', label: 'Concluídos' },
  ],
  DEV: [
    { id: 'ALL', label: 'Todos' },
    { id: 'DESIGN', label: 'Minha Fila (Design)' },
    { id: 'CLIENTE', label: 'Aguardando Cliente' },
    { id: 'CLICHERIA', label: 'Na Clicheria' },
    { id: 'CONCLUIDO', label: 'Concluídos' },
  ],
};

export function DashboardPage() {
  const { user, logout } = useAuth();
  const [data, setData] = useState<OrdersListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>(
    user?.role === 'CLIENTE' || user?.role === 'CLICHERIA' ? 'table' : 'kanban'
  );
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [showEmailsModal, setShowEmailsModal] = useState(false);
  const [showDevModal, setShowDevModal] = useState(false);
  const [announcementBanner, setAnnouncementBanner] = useState('');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [pendingUsersCount, setPendingUsersCount] = useState(0);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  async function loadPendingUsersCount() {
    if (user?.role !== 'DEV') return;
    try {
      const res = await api.listUsers();
      setPendingUsersCount(res.users.filter((u) => u.approval_status === 'PENDENTE').length);
    } catch {
      // ignore
    }
  }

  async function loadUnreadCount() {
    try {
      const res = await api.getChatThreads();
      setUnreadChatCount(res.totalUnread);
    } catch {
      // ignore
    }
  }

  async function loadOrders() {
    setLoading(true);
    try {
      const res = await api.listOrders({
        role: roleFilter !== 'ALL' ? roleFilter : undefined,
        search: search.trim() || undefined,
      });
      setData(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, [roleFilter]);

  useEffect(() => {
    loadUnreadCount();
    loadPendingUsersCount();
    api
      .getPublicSettings()
      .then((s) => setAnnouncementBanner(s.announcement_banner || ''))
      .catch(() => {});
    const timer = setInterval(() => {
      loadUnreadCount();
      loadPendingUsersCount();
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    loadOrders();
  }

  const role: Role = user?.role || 'COMERCIAL';
  const counts = data?.counts;
  const filters = ROLE_FILTERS_BY_USER[role];
  const workspace = WORKSPACE_INFO[role];
  const canCreateOrder = role === 'COMERCIAL' || role === 'GESTOR' || role === 'DEV';
  const canManageUsers = role === 'GESTOR';
  const isDev = role === 'DEV';

  const quotedOrders = (data?.orders || []).filter((o) => typeof o.quote_value_brl === 'number');
  const avgQuoteValue =
    quotedOrders.length > 0
      ? quotedOrders.reduce((acc, o) => acc + (o.quote_value_brl || 0), 0) / quotedOrders.length
      : null;

  return (
    <div className="min-h-screen bg-[#F5F5F5] flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-[#E6E6E6] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <ImplasverdeLogo variant="dark" size="sm" />

          <div className="flex flex-wrap items-center gap-2.5">
            {user && (
              <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F5F5F5] border border-[#E6E6E6]">
                <div className="text-right leading-tight">
                  <div className="text-xs font-bold text-[#1A1A1A]">{user.name}</div>
                  <div className="text-[10px] text-[#4D4D4D]">{user.company_name}</div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#99F90C] text-[#0E3801] text-[10px] font-extrabold uppercase tracking-wider">
                  {ROLE_LABELS[user.role]}
                </span>
              </div>
            )}

            <button
              onClick={() => setShowChatDrawer(true)}
              className="relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#009C3B]/40 bg-emerald-50/70 text-[#0E3801] hover:bg-[#009C3B] hover:text-white text-xs font-bold cursor-pointer transition-colors"
              title="Abrir Chat Interno"
            >
              <MessageSquare className="w-4 h-4" />
              Chat
              {unreadChatCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#99F90C] text-[#0E3801] text-[10px] font-extrabold leading-none">
                  {unreadChatCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setShowEmailsModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E6E6E6] text-[#4D4D4D] hover:bg-[#F5F5F5] text-xs font-bold cursor-pointer"
              title="Ver Avisos por E-mail"
            >
              <Mail className="w-4 h-4 text-[#009C3B]" />
              <span className="hidden md:inline">Avisos</span>
            </button>

            <button
              onClick={loadOrders}
              className="p-2.5 rounded-full border border-[#E6E6E6] text-[#4D4D4D] hover:bg-[#F5F5F5] cursor-pointer"
              title="Atualizar lista"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {isDev && (
              <button
                onClick={() => setShowDevModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 text-[#99F90C] hover:bg-slate-800 text-xs font-extrabold cursor-pointer shadow-xs transition-colors"
                title="Abrir Painel de Controle DEV"
              >
                <Terminal className="w-4 h-4" /> Painel Dev
                {pendingUsersCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-[#0E3801] text-[10px] font-extrabold leading-none">
                    {pendingUsersCount}
                  </span>
                )}
              </button>
            )}

            {canManageUsers && (
              <button
                onClick={() => setShowUsersModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#009C3B] text-[#009C3B] hover:bg-[#009C3B]/10 text-xs font-bold cursor-pointer"
              >
                <Users className="w-4 h-4" /> Usuários
              </button>
            )}

            {canCreateOrder && (
              <button
                onClick={() => setShowNewModal(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#009C3B] hover:bg-[#078735] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" /> Novo Pedido
              </button>
            )}

            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E6E6E6] text-[#4D4D4D] hover:text-rose-600 hover:border-rose-200 text-xs font-bold cursor-pointer"
              title="Sair da conta"
            >
              <LogOut className="w-3.5 h-3.5" /> Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 flex-1">
        {announcementBanner && (
          <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold shadow-xs">
            <Megaphone className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{announcementBanner}</span>
          </div>
        )}

        {/* Role Workspace Banner */}
        <div className="implas-gradient rounded-3xl px-6 py-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div>
            <span className="inline-block px-3 py-0.5 rounded-full bg-[#99F90C] text-[#0E3801] text-[10px] font-extrabold uppercase tracking-wider mb-1.5">
              Perfil: {ROLE_LABELS[role]}
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{workspace.title}</h1>
            <p className="text-xs sm:text-sm text-white/85 mt-0.5">{workspace.subtitle}</p>
          </div>
          <div className="text-right hidden sm:block">
            <div className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">
              Pedidos Visíveis
            </div>
            <div className="text-3xl font-extrabold text-[#99F90C]">{counts?.total ?? 0}</div>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white rounded-2xl p-4 border border-[#E6E6E6] shadow-xs">
            <div className="flex items-center justify-between text-[#4D4D4D] text-xs font-semibold">
              <span>{role === 'CLIENTE' ? 'Meus Pedidos' : 'Total de Pedidos'}</span>
              <Layers className="w-4 h-4 text-[#009C3B]" />
            </div>
            <div className="text-2xl font-extrabold text-[#1A1A1A] mt-1">
              {counts?.total ?? '—'}
            </div>
          </div>

          {role !== 'CLICHERIA' && (
            <div className="bg-white rounded-2xl p-4 border border-[#E6E6E6] shadow-xs">
              <div className="flex items-center justify-between text-blue-600 text-xs font-semibold">
                <span>Com o Design</span>
                <Palette className="w-4 h-4" />
              </div>
              <div className="text-2xl font-extrabold text-[#1A1A1A] mt-1">
                {counts?.byOwnerRole?.DESIGN ?? 0}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl p-4 border border-[#E6E6E6] shadow-xs">
            <div className="flex items-center justify-between text-amber-600 text-xs font-semibold">
              <span>{role === 'CLIENTE' ? 'Aguardando Você' : 'Aguardando Cliente'}</span>
              <UserCheck className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold text-[#1A1A1A] mt-1">
              {counts?.byOwnerRole?.CLIENTE ?? 0}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-[#E6E6E6] shadow-xs">
            <div className="flex items-center justify-between text-purple-600 text-xs font-semibold">
              <span>{role === 'CLICHERIA' ? 'Sua Fila (Clicheria)' : 'Com a Clicheria'}</span>
              <Factory className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold text-[#1A1A1A] mt-1">
              {counts?.byOwnerRole?.CLICHERIA ?? 0}
            </div>
          </div>

          {role === 'GESTOR' ? (
            <div className="bg-white rounded-2xl p-4 border border-[#E6E6E6] shadow-xs col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between text-[#009C3B] text-xs font-semibold">
                <span>Média Orçamento</span>
                <DollarSign className="w-4 h-4" />
              </div>
              <div className="text-xl font-extrabold text-[#0E3801] mt-1">
                {avgQuoteValue !== null ? formatBRL(avgQuoteValue) : '—'}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-4 border border-[#E6E6E6] shadow-xs col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between text-[#009C3B] text-xs font-semibold">
                <span>Clichês Entregues</span>
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="text-2xl font-extrabold text-[#1A1A1A] mt-1">
                {counts?.byOwnerRole?.CONCLUIDO ?? 0}
              </div>
            </div>
          )}
        </div>

        {/* Filters & View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-[#E6E6E6] shadow-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {filters.map((f) => (
              <button
                key={f.id}
                onClick={() => setRoleFilter(f.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  roleFilter === f.id
                    ? 'bg-[#009C3B] text-white'
                    : 'bg-[#F5F5F5] text-[#4D4D4D] hover:bg-[#E6E6E6]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#4D4D4D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente, IMP-2026, IMP0001..."
                className="w-full pl-9 pr-3.5 py-1.5 rounded-full border border-[#E6E6E6] text-xs focus:outline-none focus:ring-2 focus:ring-[#009C3B]"
              />
            </form>

            <div className="flex items-center bg-[#F5F5F5] p-1 rounded-full">
              <button
                onClick={() => setViewMode('kanban')}
                className={`p-1.5 rounded-full cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-white text-[#0E3801] shadow-xs'
                    : 'text-[#4D4D4D] hover:text-[#1A1A1A]'
                }`}
                title="Visão Kanban"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-full cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-[#0E3801] shadow-xs'
                    : 'text-[#4D4D4D] hover:text-[#1A1A1A]'
                }`}
                title="Visão Tabela"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Main Pipeline */}
        <PipelineBoard
          orders={data?.orders || []}
          viewMode={viewMode}
          onSelectOrder={(o: Order) => setSelectedOrderId(o.id)}
        />
      </main>

      {showNewModal && (
        <NewOrderModal onClose={() => setShowNewModal(false)} onCreated={loadOrders} />
      )}

      {showUsersModal && <UsersModal onClose={() => setShowUsersModal(false)} />}

      {selectedOrderId && (
        <OrderDetailModal
          orderId={selectedOrderId}
          onClose={() => {
            setSelectedOrderId(null);
            loadUnreadCount();
          }}
          onUpdated={() => {
            loadOrders();
            loadUnreadCount();
          }}
        />
      )}

      {showChatDrawer && (
        <ChatDrawer
          onClose={() => {
            setShowChatDrawer(false);
            loadUnreadCount();
          }}
          onUnreadChange={(total) => setUnreadChatCount(total)}
        />
      )}

      {showEmailsModal && (
        <EmailNotificationsModal onClose={() => setShowEmailsModal(false)} />
      )}

      {showDevModal && (
        <DevControlPanelModal
          onClose={() => {
            setShowDevModal(false);
            loadPendingUsersCount();
          }}
          onSettingsUpdated={(s) => setAnnouncementBanner(s.announcement_banner || '')}
          onUsersUpdated={loadPendingUsersCount}
        />
      )}
    </div>
  );
}
