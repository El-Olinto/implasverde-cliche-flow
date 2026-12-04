import { lazy, Suspense, useEffect, useState } from 'react';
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
  Sun,
  Moon,
  Menu,
  X,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import { api, formatBRL, getStoredToken } from '../api';
import { getOrderSlaInfo } from '../utils/sla';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { Order, OrdersListResponse, Role } from '../types';
import { ImplasverdeLogo } from '../components/ImplasverdeLogo';
import { PipelineBoard } from '../components/PipelineBoard';

const NewOrderModal = lazy(() =>
  import('../components/NewOrderModal').then((m) => ({ default: m.NewOrderModal }))
);
const OrderDetailModal = lazy(() =>
  import('../components/OrderDetailModal').then((m) => ({ default: m.OrderDetailModal }))
);
const UsersModal = lazy(() =>
  import('../components/UsersModal').then((m) => ({ default: m.UsersModal }))
);
const ChatDrawer = lazy(() =>
  import('../components/ChatDrawer').then((m) => ({ default: m.ChatDrawer }))
);
const EmailNotificationsModal = lazy(() =>
  import('../components/EmailNotificationsModal').then((m) => ({
    default: m.EmailNotificationsModal,
  }))
);
const DevControlPanelModal = lazy(() =>
  import('../components/DevControlPanelModal').then((m) => ({ default: m.DevControlPanelModal }))
);
const ProfileModal = lazy(() =>
  import('../components/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);

function getInitials(name?: string | null): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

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

function readOrdersCache(userId: string | undefined, roleFilter: string): OrdersListResponse | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(`implasverde_orders_cache_${userId}_${roleFilter}`);
    return raw ? (JSON.parse(raw) as OrdersListResponse) : null;
  } catch {
    return null;
  }
}

function writeOrdersCache(
  userId: string | undefined,
  roleFilter: string,
  payload: OrdersListResponse
) {
  if (!userId) return;
  try {
    localStorage.setItem(`implasverde_orders_cache_${userId}_${roleFilter}`, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

function readUnreadCache(userId: string | undefined): number {
  if (!userId) return 0;
  try {
    const raw = localStorage.getItem(`implasverde_unread_cache_${userId}`);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeUnreadCache(userId: string | undefined, total: number) {
  if (!userId) return;
  try {
    localStorage.setItem(`implasverde_unread_cache_${userId}`, String(total));
  } catch {
    // ignore
  }
}

export function DashboardPage() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [data, setData] = useState<OrdersListResponse | null>(() =>
    readOrdersCache(user?.id, 'ALL')
  );
  const [loading, setLoading] = useState(() => !readOrdersCache(user?.id, 'ALL'));
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>(
    user?.role === 'CLIENTE' || user?.role === 'CLICHERIA' ? 'table' : 'kanban'
  );
  const [search, setSearch] = useState('');
  const [onlyDelayed, setOnlyDelayed] = useState(false);
  const [clientFilter, setClientFilter] = useState('ALL');
  const [showNewModal, setShowNewModal] = useState(false);
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [showEmailsModal, setShowEmailsModal] = useState(false);
  const [showDevModal, setShowDevModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [announcementBanner, setAnnouncementBanner] = useState('');
  const [ordersError, setOrdersError] = useState('');
  const [unreadChatCount, setUnreadChatCount] = useState(() => readUnreadCache(user?.id));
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
      writeUnreadCache(user?.id, res.totalUnread);
    } catch {
      // ignore
    }
  }

  async function loadOrders() {
    const trimmedSearch = search.trim();
    if (!trimmedSearch) {
      const cached = readOrdersCache(user?.id, roleFilter);
      if (cached) {
        setData(cached);
      }
    }
    setLoading(true);
    setOrdersError('');
    try {
      const res = await api.listOrders({
        role: roleFilter !== 'ALL' ? roleFilter : undefined,
        search: trimmedSearch || undefined,
      });
      setData(res);
      if (!trimmedSearch) {
        writeOrdersCache(user?.id, roleFilter, res);
      }
    } catch (err: any) {
      setOrdersError(err?.message || 'Não foi possível carregar os pedidos.');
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

    const token = getStoredToken();
    let es: EventSource | null = null;
    let cancelled = false;
    if (token) {
      api
        .getSseTicket()
        .then(({ ticket }) => {
          if (cancelled || !ticket) return;
          es = new EventSource(`/api/chat/stream?ticket=${encodeURIComponent(ticket)}`);
          es.addEventListener('chat_message', () => {
            loadUnreadCount();
          });
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      clearInterval(timer);
      if (es) es.close();
    };
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    loadOrders();
  }

  const role: Role = user?.role || 'COMERCIAL';
  const counts = data?.counts;
  const filters = ROLE_FILTERS_BY_USER[role];
  const workspace = WORKSPACE_INFO[role];
  const canCreateOrder =
    role === 'COMERCIAL' || role === 'CLIENTE' || role === 'GESTOR' || role === 'DEV';
  const canManageUsers = role === 'GESTOR';
  const isDev = role === 'DEV';

  const quotedOrders = (data?.orders || []).filter((o) => typeof o.quote_value_brl === 'number');
  const avgQuoteValue =
    quotedOrders.length > 0
      ? quotedOrders.reduce((acc, o) => acc + (o.quote_value_brl || 0), 0) / quotedOrders.length
      : null;

  const allOrders = data?.orders || [];
  const delayedCount = allOrders.filter((o) => getOrderSlaInfo(o).isDelayed).length;
  const uniqueClients = Array.from(
    new Set(
      allOrders
        .map((o) => (o.client_company || o.client_name || '').trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const displayedOrders = allOrders.filter((o) => {
    if (onlyDelayed && !getOrderSlaInfo(o).isDelayed) return false;
    if (clientFilter !== 'ALL') {
      const label = (o.client_company || o.client_name || '').trim();
      if (label !== clientFilter) return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F5F5] dark:bg-[#08140B] flex flex-col transition-colors">
      {/* Top Navbar */}
      <header className="w-full bg-white dark:bg-[#0F2414] border-b border-[#E6E6E6] dark:border-[#1D3B24] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1 md:flex-initial overflow-hidden">
            <ImplasverdeLogo variant="dark" size="sm" iconOnlyOnMobile />
          </div>

          {/* Mobile (< md) compact action bar */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowChatDrawer(true)}
              className="relative min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1 px-2.5 rounded-full border border-[#009C3B]/40 dark:border-[#1D3B24] bg-emerald-50/70 dark:bg-[#08140B] text-[#0E3801] dark:text-[#F2F7F3] text-xs font-bold cursor-pointer"
              title="Abrir Chat Interno"
              aria-label="Abrir Chat Interno"
            >
              <MessageSquare className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C]" />
              {unreadChatCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#99F90C] text-[#0E3801] text-[10px] font-extrabold leading-none">
                  {unreadChatCount}
                </span>
              )}
            </button>

            {canCreateOrder && (
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] text-white text-xs font-bold cursor-pointer"
                title={role === 'CLIENTE' ? 'Solicitar Novo Pedido' : 'Novo Pedido'}
              >
                <Plus className="w-4 h-4" />
                <span>{role === 'CLIENTE' ? 'Solicitar' : 'Novo'}</span>
              </button>
            )}

            {user && (
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                aria-label="Abrir perfil do usuário"
                title={`${user.name} (${ROLE_LABELS[user.role]}) — Abrir Perfil`}
                className="relative w-9 h-9 rounded-full border-2 border-[#009C3B]/40 dark:border-[#1D3B24] bg-[#F5F5F5] dark:bg-[#08140B] flex items-center justify-center cursor-pointer shrink-0"
              >
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] font-extrabold text-[#0E3801] dark:text-[#F2F7F3]">
                    {getInitials(user.name)}
                  </span>
                )}
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#99F90C] border-2 border-white dark:border-[#0F2414]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[#4D4D4D] dark:text-[#F2F7F3] hover:bg-[#F5F5F5] dark:hover:bg-[#132D19] cursor-pointer"
              aria-label="Abrir menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {/* Desktop (>= md) full action bar */}
          <div className="hidden md:flex flex-wrap items-center gap-2.5">
            {user && (
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                title={`${user.name} (${ROLE_LABELS[user.role]}) — Abrir Perfil`}
                aria-label="Abrir perfil do usuário"
                className="relative w-10 h-10 rounded-full border-2 border-[#009C3B]/40 dark:border-[#1D3B24] hover:border-[#009C3B] dark:hover:border-[#99F90C] bg-[#F5F5F5] dark:bg-[#08140B] flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-xs"
              >
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <span className="text-xs font-extrabold text-[#0E3801] dark:text-[#F2F7F3]">
                    {getInitials(user.name)}
                  </span>
                )}
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#99F90C] border-2 border-white dark:border-[#0F2414]"
                  title={ROLE_LABELS[user.role]}
                />
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[#4D4D4D] dark:text-[#F2F7F3] hover:bg-[#F5F5F5] dark:hover:bg-[#132D19] cursor-pointer transition-colors"
              title={isDark ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
            >
              {isDark ? <Sun className="w-4 h-4 text-[#99F90C]" /> : <Moon className="w-4 h-4 text-[#009C3B]" />}
            </button>

            <button
              type="button"
              onClick={() => setShowChatDrawer(true)}
              className="relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#009C3B]/40 dark:border-[#1D3B24] bg-emerald-50/70 dark:bg-[#08140B] text-[#0E3801] dark:text-[#F2F7F3] hover:bg-[#009C3B] dark:hover:bg-[#00A63C] hover:text-white text-xs font-bold cursor-pointer transition-colors"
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
              type="button"
              onClick={() => setShowEmailsModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[#4D4D4D] dark:text-[#F2F7F3] hover:bg-[#F5F5F5] dark:hover:bg-[#132D19] text-xs font-bold cursor-pointer"
              title="Ver Avisos por E-mail"
            >
              <Mail className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C]" />
              <span className="hidden lg:inline">Avisos</span>
            </button>

            <button
              type="button"
              onClick={loadOrders}
              className="p-2.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[#4D4D4D] dark:text-[#F2F7F3] hover:bg-[#F5F5F5] dark:hover:bg-[#132D19] cursor-pointer"
              title="Atualizar lista"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {isDev && (
              <button
                type="button"
                onClick={() => setShowDevModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 dark:bg-[#08140B] border border-transparent dark:border-[#1D3B24] text-[#99F90C] hover:bg-slate-800 dark:hover:bg-[#132D19] text-xs font-extrabold cursor-pointer shadow-xs transition-colors"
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
                type="button"
                onClick={() => setShowUsersModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#009C3B] dark:border-[#00A63C] text-[#009C3B] dark:text-[#99F90C] hover:bg-[#009C3B]/10 text-xs font-bold cursor-pointer"
              >
                <Users className="w-4 h-4" /> Usuários
              </button>
            )}

            {canCreateOrder && (
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] dark:hover:bg-[#009C3B] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" /> {role === 'CLIENTE' ? 'Solicitar Novo Pedido' : 'Novo Pedido'}
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[#4D4D4D] dark:text-[#9DB8A3] hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 text-xs font-bold cursor-pointer"
              title="Sair da conta"
            >
              <LogOut className="w-3.5 h-3.5" /> Sair
            </button>
          </div>
        </div>

        {/* Mobile expandable menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E6E6E6] dark:border-[#1D3B24] bg-[#F5F5F5] dark:bg-[#08140B] px-3 py-3 space-y-2.5">
            {user && (
              <div className="flex items-center justify-between px-3.5 py-2 rounded-2xl bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24]">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3] truncate">
                    {user.name}
                  </div>
                  <div className="text-[11px] text-[#4D4D4D] dark:text-[#9DB8A3] truncate">
                    {user.company_name}
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#99F90C] text-[#0E3801] text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                  {ROLE_LABELS[user.role]}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  loadOrders();
                  setMobileMenuOpen(false);
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-[#1A1A1A] dark:text-[#F2F7F3] text-xs font-bold cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 text-[#009C3B] dark:text-[#99F90C] ${loading ? 'animate-spin' : ''}`} />
                Atualizar
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowEmailsModal(true);
                  setMobileMenuOpen(false);
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-[#1A1A1A] dark:text-[#F2F7F3] text-xs font-bold cursor-pointer"
              >
                <Mail className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C]" />
                Avisos
              </button>

              {isDev && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDevModal(true);
                    setMobileMenuOpen(false);
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-900 dark:bg-[#0F2414] border border-transparent dark:border-[#1D3B24] text-[#99F90C] text-xs font-extrabold cursor-pointer"
                >
                  <Terminal className="w-4 h-4" />
                  Painel Dev
                  {pendingUsersCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-[#0E3801] text-[10px] font-extrabold leading-none">
                      {pendingUsersCount}
                    </span>
                  )}
                </button>
              )}

              {canManageUsers && (
                <button
                  type="button"
                  onClick={() => {
                    setShowUsersModal(true);
                    setMobileMenuOpen(false);
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-white dark:bg-[#0F2414] border border-[#009C3B] text-[#009C3B] dark:text-[#99F90C] text-xs font-bold cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  Usuários
                </button>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-[#1A1A1A] dark:text-[#F2F7F3] text-xs font-bold cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-[#99F90C]" /> : <Moon className="w-4 h-4 text-[#009C3B]" />}
                {isDark ? 'Tema Claro' : 'Tema Escuro'}
              </button>

              <button
                type="button"
                onClick={logout}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-white dark:bg-[#0F2414] border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-bold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sair da conta
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6 flex-1">
        {announcementBanner && (
          <div className="flex items-center gap-3 px-4 sm:px-5 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-semibold shadow-xs">
            <Megaphone className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{announcementBanner}</span>
          </div>
        )}

        {ordersError && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold shadow-xs">
            <span>{ordersError}</span>
            <button
              type="button"
              onClick={loadOrders}
              className="px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {/* Role Workspace Banner */}
        <div className="implas-gradient rounded-2xl sm:rounded-3xl px-5 sm:px-6 py-4 sm:py-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div>
            <span className="inline-block px-3 py-0.5 rounded-full bg-[#99F90C] text-[#0E3801] text-[10px] font-extrabold uppercase tracking-wider mb-1.5">
              Perfil: {ROLE_LABELS[role]}
            </span>
            <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight">{workspace.title}</h1>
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
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
          <div className="bg-white dark:bg-[#0F2414] rounded-2xl p-3.5 sm:p-4 border border-[#E6E6E6] dark:border-[#1D3B24] shadow-xs">
            <div className="flex items-center justify-between gap-2 text-[#4D4D4D] dark:text-[#9DB8A3] text-xs font-semibold">
              <span className="leading-tight">{role === 'CLIENTE' ? 'Meus Pedidos' : 'Total de Pedidos'}</span>
              <Layers className="w-4 h-4 shrink-0 text-[#009C3B] dark:text-[#99F90C]" />
            </div>
            <div className="text-2xl font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] mt-1">
              {counts?.total ?? '—'}
            </div>
          </div>

          {role !== 'CLICHERIA' && (
            <div className="bg-white dark:bg-[#0F2414] rounded-2xl p-3.5 sm:p-4 border border-[#E6E6E6] dark:border-[#1D3B24] shadow-xs">
              <div className="flex items-center justify-between gap-2 text-blue-600 dark:text-blue-400 text-xs font-semibold">
                <span className="leading-tight">Com o Design</span>
                <Palette className="w-4 h-4 shrink-0" />
              </div>
              <div className="text-2xl font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] mt-1">
                {counts?.byOwnerRole?.DESIGN ?? 0}
              </div>
            </div>
          )}

          <div className="bg-white dark:bg-[#0F2414] rounded-2xl p-3.5 sm:p-4 border border-[#E6E6E6] dark:border-[#1D3B24] shadow-xs">
            <div className="flex items-center justify-between gap-2 text-amber-600 dark:text-amber-400 text-xs font-semibold">
              <span className="leading-tight">{role === 'CLIENTE' ? 'Aguardando Você' : 'Aguardando Cliente'}</span>
              <UserCheck className="w-4 h-4 shrink-0" />
            </div>
            <div className="text-2xl font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] mt-1">
              {counts?.byOwnerRole?.CLIENTE ?? 0}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0F2414] rounded-2xl p-3.5 sm:p-4 border border-[#E6E6E6] dark:border-[#1D3B24] shadow-xs">
            <div className="flex items-center justify-between gap-2 text-purple-600 dark:text-purple-400 text-xs font-semibold">
              <span className="leading-tight">{role === 'CLICHERIA' ? 'Sua Fila (Clicheria)' : 'Com a Clicheria'}</span>
              <Factory className="w-4 h-4 shrink-0" />
            </div>
            <div className="text-2xl font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] mt-1">
              {counts?.byOwnerRole?.CLICHERIA ?? 0}
            </div>
          </div>

          {role === 'GESTOR' ? (
            <div className="bg-white dark:bg-[#0F2414] rounded-2xl p-3.5 sm:p-4 border border-[#E6E6E6] dark:border-[#1D3B24] shadow-xs col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between text-[#009C3B] dark:text-[#99F90C] text-xs font-semibold">
                <span>Média Orçamento</span>
                <DollarSign className="w-4 h-4" />
              </div>
              <div className="text-xl font-extrabold text-[#0E3801] dark:text-[#99F90C] mt-1">
                {avgQuoteValue !== null ? formatBRL(avgQuoteValue) : '—'}
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#0F2414] rounded-2xl p-3.5 sm:p-4 border border-[#E6E6E6] dark:border-[#1D3B24] shadow-xs col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between text-[#009C3B] dark:text-[#99F90C] text-xs font-semibold">
                <span>Clichês Entregues</span>
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="text-2xl font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] mt-1">
                {counts?.byOwnerRole?.CONCLUIDO ?? 0}
              </div>
            </div>
          )}
        </div>

        {/* Filters & View Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-[#0F2414] p-3 rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] shadow-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRoleFilter(f.id)}
                className={`min-h-[40px] sm:min-h-0 shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  roleFilter === f.id
                    ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white'
                    : 'bg-[#F5F5F5] dark:bg-[#08140B] text-[#4D4D4D] dark:text-[#9DB8A3] hover:bg-[#E6E6E6] dark:hover:bg-[#132D19]'
                }`}
              >
                {f.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setOnlyDelayed((v) => !v)}
              className={`min-h-[40px] sm:min-h-0 shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer border ${
                onlyDelayed
                  ? 'bg-rose-600 text-white border-rose-600'
                  : delayedCount > 0
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-950/80'
                  : 'bg-[#F5F5F5] dark:bg-[#08140B] text-[#4D4D4D] dark:text-[#9DB8A3] border-transparent hover:bg-[#E6E6E6] dark:hover:bg-[#132D19]'
              }`}
              title="Pedidos aguardando cliente (>48h) ou clicheria (>72h)"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Atrasados (SLA)
              {delayedCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                    onlyDelayed
                      ? 'bg-white text-rose-700'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {delayedCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setRoleFilter(roleFilter === 'CANCELADO' ? 'ALL' : 'CANCELADO')}
              className={`min-h-[40px] sm:min-h-0 shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer border ${
                roleFilter === 'CANCELADO'
                  ? 'bg-slate-700 text-white border-slate-700'
                  : 'bg-[#F5F5F5] dark:bg-[#08140B] text-[#4D4D4D] dark:text-[#9DB8A3] border-transparent hover:bg-[#E6E6E6] dark:hover:bg-[#132D19]'
              }`}
              title="Visualizar pedidos cancelados (ex.: testes) para controle ou exclusão"
            >
              Cancelados
              {(counts?.byOwnerRole?.CANCELADO ?? 0) > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-[#1D3B24] text-slate-700 dark:text-[#F2F7F3] text-[10px] font-extrabold leading-none">
                  {counts?.byOwnerRole?.CANCELADO}
                </span>
              )}
            </button>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full lg:w-auto">
            {uniqueClients.length > 0 && (
              <div className="relative flex-1 sm:flex-initial">
                <Building2 className="w-3.5 h-3.5 text-[#4D4D4D] dark:text-[#9DB8A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={clientFilter}
                  onChange={(e) => setClientFilter(e.target.value)}
                  aria-label="Filtrar por Cliente ou Empresa"
                  className="w-full sm:w-48 min-h-[40px] sm:min-h-0 pl-8 pr-3 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-xs font-semibold text-[#1A1A1A] dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#00A63C]"
                >
                  <option value="ALL">Todos os Clientes</option>
                  {uniqueClients.map((clientName) => (
                    <option key={clientName} value={clientName}>
                      {clientName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#4D4D4D] dark:text-[#9DB8A3] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente, IMP-2026, IMP0001-N..."
                className="w-full min-h-[40px] sm:min-h-0 pl-9 pr-3.5 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] placeholder:text-[#4D4D4D]/60 dark:placeholder:text-[#9DB8A3]/60 focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#00A63C]"
              />
            </form>

            <div className="flex items-center bg-[#F5F5F5] dark:bg-[#08140B] p-1 rounded-full shrink-0 border border-transparent dark:border-[#1D3B24]">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`p-2 sm:p-1.5 rounded-full cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-white dark:bg-[#0F2414] text-[#0E3801] dark:text-[#99F90C] shadow-xs'
                    : 'text-[#4D4D4D] dark:text-[#9DB8A3] hover:text-[#1A1A1A] dark:hover:text-[#F2F7F3]'
                }`}
                title="Visão Kanban"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-2 sm:p-1.5 rounded-full cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-[#0F2414] text-[#0E3801] dark:text-[#99F90C] shadow-xs'
                    : 'text-[#4D4D4D] dark:text-[#9DB8A3] hover:text-[#1A1A1A] dark:hover:text-[#F2F7F3]'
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
          orders={displayedOrders}
          viewMode={viewMode}
          onSelectOrder={(o: Order) => setSelectedOrderId(o.id)}
          canDeleteOrder={role === 'COMERCIAL' || role === 'DESIGN' || role === 'GESTOR' || role === 'DEV'}
          onDeleteOrder={async (o: Order) => {
            if (!window.confirm(`Apagar permanentemente o pedido ${o.code || o.id} (${o.client_name})?`)) {
              return;
            }
            try {
              await api.deleteOrder(o.id);
              await loadOrders();
            } catch (err: any) {
              setOrdersError(err?.message || 'Erro ao apagar pedido.');
            }
          }}
        />
      </main>

      <Suspense fallback={null}>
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
            onUnreadChange={(total) => {
              setUnreadChatCount(total);
              writeUnreadCache(user?.id, total);
            }}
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

        {showProfileModal && (
          <ProfileModal onClose={() => setShowProfileModal(false)} />
        )}
      </Suspense>
    </div>
  );
}
