import { useEffect, useState } from 'react';
import {
  X,
  Terminal,
  Users as UsersIcon,
  Settings,
  Database,
  UserPlus,
  KeyRound,
  Trash2,
  CheckCircle2,
  Ban,
  Download,
  ShieldAlert,
  Save,
  RefreshCw,
  Mail,
  Activity,
  Clock,
  Check,
  XCircle,
  Factory,
  Send,
  Pencil,
} from 'lucide-react';
import { api, formatDateTime } from '../api';
import { useAuth } from '../context/AuthContext';
import type { ClicheriaCatalogItem, DevOverview, Role, SiteSettings, User } from '../types';

interface DevControlPanelModalProps {
  onClose: () => void;
  onSettingsUpdated?: (settings: SiteSettings) => void;
  onUsersUpdated?: () => void;
}

type TabId = 'users' | 'settings' | 'clicherias' | 'database';

const ALL_ROLES: Role[] = ['COMERCIAL', 'DESIGN', 'CLIENTE', 'CLICHERIA', 'GESTOR', 'DEV'];

function formatUptime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function DevControlPanelModal({
  onClose,
  onSettingsUpdated,
  onUsersUpdated,
}: DevControlPanelModalProps) {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<TabId>('users');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Tab 1: Users & Passwords
  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [pendingRoleMap, setPendingRoleMap] = useState<Record<string, Role>>({});
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'COMERCIAL' as Role,
    company_name: 'Implasverde',
  });
  const [passwordTargetId, setPasswordTargetId] = useState<string | null>(null);
  const [newPasswordValue, setNewPasswordValue] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [emailTargetId, setEmailTargetId] = useState<string | null>(null);
  const [editUserForm, setEditUserForm] = useState({ name: '', email: '', company_name: '' });
  const [savingEmail, setSavingEmail] = useState(false);

  // Tab 2: Site Settings & SMTP
  const [settingsForm, setSettingsForm] = useState<SiteSettings>({
    site_name: 'Implasverde | Fluxo de Artes',
    announcement_banner: '',
    allow_client_registration: true,
    smtp_from_name: 'Implasverde | Fluxo de Artes',
    smtp: {
      host: '',
      port: 587,
      secure: false,
      user: '',
      has_password: false,
      pass: '',
      from_name: 'Implasverde | Fluxo de Artes',
      from_email: '',
    },
  });
  const [smtpInfo, setSmtpInfo] = useState<{ configured: boolean; host: string | null }>({
    configured: false,
    host: null,
  });
  const [storageInfo, setStorageInfo] = useState<{ mode: string; postgres_connected: boolean } | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState(currentUser?.email || '');
  const [testingEmail, setTestingEmail] = useState(false);
  const [testEmailStatus, setTestEmailStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [syncLastCode, setSyncLastCode] = useState('');
  const [syncCsvText, setSyncCsvText] = useState('');
  const [syncingCodes, setSyncingCodes] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{ ok: boolean; text: string } | null>(null);

  // Tab 3: Clicherias Catalog
  const [clicherias, setClicherias] = useState<ClicheriaCatalogItem[]>([]);
  const [loadingClicherias, setLoadingClicherias] = useState(true);
  const [savingClicheria, setSavingClicheria] = useState(false);
  const [newClicheria, setNewClicheria] = useState({ name: '', email: '', phone: '', notes: '' });

  // Tab 3: Database, Sessions & Backup
  const [overview, setOverview] = useState<DevOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [revokingSessions, setRevokingSessions] = useState(false);

  async function loadUsers() {
    setLoadingUsers(true);
    try {
      const res = await api.listUsers();
      setUsers(res.users);
      setPendingRoleMap((prev) => {
        const next = { ...prev };
        for (const u of res.users) {
          if (u.approval_status === 'PENDENTE' && !next[u.id]) {
            next[u.id] = u.requested_role || u.role;
          }
        }
        return next;
      });
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar usuários.');
    } finally {
      setLoadingUsers(false);
    }
  }

  async function loadSettings() {
    setLoadingSettings(true);
    try {
      const res = await api.getDevSettings();
      setSettingsForm({
        ...res.settings,
        smtp: {
          host: res.settings.smtp?.host || '',
          port: res.settings.smtp?.port || 587,
          secure: Boolean(res.settings.smtp?.secure),
          user: res.settings.smtp?.user || '',
          has_password: Boolean(res.settings.smtp?.has_password),
          pass: '',
          from_name: res.settings.smtp?.from_name || res.settings.smtp_from_name || 'Implasverde | Fluxo de Artes',
          from_email: res.settings.smtp?.from_email || '',
          https_provider: res.settings.smtp?.https_provider || '',
          https_webhook_url: res.settings.smtp?.https_webhook_url || '',
          https_api_key: '',
          has_https_api_key: Boolean(res.settings.smtp?.has_https_api_key),
          https_secret: '',
          has_https_secret: Boolean(res.settings.smtp?.has_https_secret),
          transport_mode: res.settings.smtp?.transport_mode || null,
        },
      });
      setSmtpInfo({ configured: res.smtp_configured, host: res.smtp_host });
      if ((res as any).storage) {
        setStorageInfo((res as any).storage);
      }
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar configurações.');
    } finally {
      setLoadingSettings(false);
    }
  }

  async function loadClicherias() {
    setLoadingClicherias(true);
    try {
      const res = await api.listClicherias();
      setClicherias(res.clicherias || []);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar catálogo de clicherias.');
    } finally {
      setLoadingClicherias(false);
    }
  }

  async function loadOverview() {
    setLoadingOverview(true);
    try {
      const res = await api.getDevOverview();
      setOverview(res);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar métricas do sistema.');
    } finally {
      setLoadingOverview(false);
    }
  }

  useEffect(() => {
    loadUsers();
    loadSettings();
    loadClicherias();
    loadOverview();
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  function clearFeedback() {
    setError('');
    setSuccess('');
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    setCreatingUser(true);
    try {
      await api.createUser(newUserForm);
      setNewUserForm({
        name: '',
        email: '',
        password: '',
        role: 'COMERCIAL',
        company_name: 'Implasverde',
      });
      setSuccess('Usuário criado com sucesso.');
      await loadUsers();
      await loadOverview();
      onUsersUpdated?.();
    } catch (err: any) {
      setError(err.message || 'Erro ao criar usuário.');
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleRoleChange(u: User, role: Role) {
    clearFeedback();
    if (u.id === currentUser?.id && role !== 'DEV') {
      setError('Você não pode remover seu próprio papel DEV.');
      return;
    }
    try {
      await api.updateUser(u.id, { role });
      setSuccess(`Papel de ${u.name} atualizado para ${role}.`);
      await loadUsers();
    } catch (err: any) {
      setError(err.message || 'Erro ao alterar papel.');
    }
  }

  async function handleToggleActive(u: User) {
    clearFeedback();
    if (u.id === currentUser?.id && u.active) {
      setError('Você não pode desativar sua própria conta.');
      return;
    }
    try {
      await api.updateUser(u.id, { active: !u.active });
      setSuccess(`Usuário ${u.name} ${!u.active ? 'reativado' : 'desativado'}.`);
      await loadUsers();
      await loadOverview();
      onUsersUpdated?.();
    } catch (err: any) {
      setError(err.message || 'Erro ao atualizar status.');
    }
  }

  async function handleSaveUserProfile(userId: string) {
    clearFeedback();
    const trimmedName = editUserForm.name.trim();
    const trimmedEmail = editUserForm.email.trim();
    const trimmedCompany = editUserForm.company_name.trim();
    if (!trimmedName || !trimmedEmail) {
      setError('Informe nome e e-mail válidos.');
      return;
    }
    setSavingEmail(true);
    try {
      await api.updateUser(userId, {
        name: trimmedName,
        email: trimmedEmail,
        company_name: trimmedCompany,
      });
      setEmailTargetId(null);
      setEditUserForm({ name: '', email: '', company_name: '' });
      await loadUsers();
      onUsersUpdated?.();
      setSuccess('Dados do usuário atualizados com sucesso.');
    } catch (err: any) {
      setError(err.message || 'Erro ao atualizar dados do usuário.');
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleSavePassword(userId: string) {
    clearFeedback();
    if (newPasswordValue.trim().length < 4) {
      setError('A nova senha deve ter pelo menos 4 caracteres.');
      return;
    }
    setSavingPassword(true);
    try {
      await api.changeUserPassword(userId, newPasswordValue.trim());
      setPasswordTargetId(null);
      setNewPasswordValue('');
      setSuccess('Senha alterada com sucesso.');
    } catch (err: any) {
      setError(err.message || 'Erro ao alterar senha.');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleApprovalDecision(u: User, decision: 'APROVADO' | 'REJEITADO') {
    clearFeedback();
    setApprovingId(u.id);
    try {
      const chosenRole = pendingRoleMap[u.id] || u.requested_role || u.role;
      await api.approveUser(u.id, {
        decision,
        role: decision === 'APROVADO' ? chosenRole : undefined,
      });
      setSuccess(
        decision === 'APROVADO'
          ? `Acesso de ${u.name} aprovado como ${chosenRole}! E-mail de notificação registrado.`
          : `Solicitação de ${u.name} rejeitada.`
      );
      await loadUsers();
      await loadOverview();
      onUsersUpdated?.();
    } catch (err: any) {
      setError(err.message || 'Erro ao processar solicitação.');
    } finally {
      setApprovingId(null);
    }
  }

  async function handleDeleteUser(u: User) {
    clearFeedback();
    if (u.id === currentUser?.id) {
      setError('Você não pode excluir sua própria conta.');
      return;
    }
    if (!window.confirm(`Excluir permanentemente o usuário "${u.name}" (${u.email})?`)) {
      return;
    }
    try {
      await api.deleteUser(u.id);
      setSuccess(`Usuário ${u.name} excluído.`);
      await loadUsers();
      await loadOverview();
      onUsersUpdated?.();
    } catch (err: any) {
      setError(err.message || 'Erro ao excluir usuário.');
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    setSavingSettings(true);
    try {
      const res = await api.updateDevSettings(settingsForm);
      setSettingsForm({
        ...res.settings,
        smtp: {
          host: res.settings.smtp?.host || '',
          port: res.settings.smtp?.port || 587,
          secure: Boolean(res.settings.smtp?.secure),
          user: res.settings.smtp?.user || '',
          has_password: Boolean(res.settings.smtp?.has_password),
          pass: '',
          from_name: res.settings.smtp?.from_name || res.settings.smtp_from_name || 'Implasverde | Fluxo de Artes',
          from_email: res.settings.smtp?.from_email || '',
          https_provider: res.settings.smtp?.https_provider || '',
          https_webhook_url: res.settings.smtp?.https_webhook_url || '',
          https_api_key: '',
          has_https_api_key: Boolean(res.settings.smtp?.has_https_api_key),
          https_secret: '',
          has_https_secret: Boolean(res.settings.smtp?.has_https_secret),
          transport_mode: res.settings.smtp?.transport_mode || null,
        },
      });
      if ((res as any).storage) {
        setStorageInfo((res as any).storage);
      }
      if (res.smtp_configured !== undefined) {
        setSmtpInfo({ configured: res.smtp_configured, host: res.smtp_host ?? null });
      }
      onSettingsUpdated?.(res.settings);
      setSuccess('Configurações do site e SMTP salvas com sucesso.');
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar configurações.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleTestEmail() {
    clearFeedback();
    setTestEmailStatus(null);
    setTestingEmail(true);
    try {
      const res = await api.testDevEmail(testEmailTo.trim() || undefined);
      setTestEmailStatus({
        ok: true,
        text: res.message || 'E-mail de teste enviado com sucesso!',
      });
      await loadOverview();
    } catch (err: any) {
      setTestEmailStatus({
        ok: false,
        text: err.message || 'Falha ao enviar e-mail de teste.',
      });
    } finally {
      setTestingEmail(false);
    }
  }

  async function handleCreateClicheria(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    setSavingClicheria(true);
    try {
      await api.createClicheria(newClicheria);
      setNewClicheria({ name: '', email: '', phone: '', notes: '' });
      setSuccess('Clicheria salva no catálogo.');
      await loadClicherias();
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar clicheria.');
    } finally {
      setSavingClicheria(false);
    }
  }

  async function handleDeleteClicheria(item: ClicheriaCatalogItem) {
    clearFeedback();
    try {
      await api.deleteClicheria(item.id);
      setSuccess(`Clicheria "${item.name}" removida do catálogo.`);
      await loadClicherias();
    } catch (err: any) {
      setError(err.message || 'Erro ao remover clicheria.');
    }
  }

  async function handleDownloadBackup() {
    clearFeedback();
    setDownloadingBackup(true);
    try {
      const blob = await api.downloadDevBackup();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `implasverde-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setSuccess('Backup JSON gerado e baixado.');
    } catch (err: any) {
      setError(err.message || 'Erro ao baixar backup.');
    } finally {
      setDownloadingBackup(false);
    }
  }

  async function handleRevokeOtherSessions() {
    clearFeedback();
    if (!window.confirm('Encerrar todas as outras sessões ativas no sistema?')) {
      return;
    }
    setRevokingSessions(true);
    try {
      const res = await api.revokeOtherSessions();
      setSuccess(`${res.revoked} outra(s) sessão(ões) encerrada(s).`);
      await loadOverview();
    } catch (err: any) {
      setError(err.message || 'Erro ao encerrar sessões.');
    } finally {
      setRevokingSessions(false);
    }
  }

  const pendingUsers = users.filter((u) => u.approval_status === 'PENDENTE');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E3801]/60 dark:bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#0F2414] rounded-none sm:rounded-3xl shadow-2xl w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] flex flex-col border-0 sm:border border-[#E6E6E6] dark:border-[#1D3B24] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E6E6E6] dark:border-[#1D3B24] bg-slate-900 dark:bg-[#08140B] text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#99F90C] text-[#0E3801] flex items-center justify-center shrink-0">
              <Terminal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight truncate">Painel Dev — Super Admin</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#99F90C] text-[#0E3801] text-[10px] font-extrabold uppercase tracking-wider">
                  DEV + DESIGN
                </span>
              </div>
              <p className="text-xs text-slate-300 dark:text-[#9DB8A3] line-clamp-1">
                Controle total de usuários, senhas, configurações do site, sessões e backup.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-[#F5F5F5] dark:bg-[#08140B] border-b border-[#E6E6E6] dark:border-[#1D3B24] overflow-x-auto no-scrollbar sm:flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('users');
              clearFeedback();
            }}
            className={`min-h-[40px] shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'users'
                ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white shadow-xs'
                : 'bg-white dark:bg-[#0F2414] text-[#4D4D4D] dark:text-[#9DB8A3] border border-[#E6E6E6] dark:border-[#1D3B24] hover:bg-slate-50 dark:hover:bg-[#132D19]'
            }`}
          >
            <UsersIcon className="w-4 h-4" /> Usuários & Senhas
            {pendingUsers.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-[#0E3801] text-[10px] font-extrabold leading-none">
                {pendingUsers.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('settings');
              clearFeedback();
            }}
            className={`min-h-[40px] shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white shadow-xs'
                : 'bg-white dark:bg-[#0F2414] text-[#4D4D4D] dark:text-[#9DB8A3] border border-[#E6E6E6] dark:border-[#1D3B24] hover:bg-slate-50 dark:hover:bg-[#132D19]'
            }`}
          >
            <Settings className="w-4 h-4" /> Configurações & SMTP
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('clicherias');
              clearFeedback();
              loadClicherias();
            }}
            className={`min-h-[40px] shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'clicherias'
                ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white shadow-xs'
                : 'bg-white dark:bg-[#0F2414] text-[#4D4D4D] dark:text-[#9DB8A3] border border-[#E6E6E6] dark:border-[#1D3B24] hover:bg-slate-50 dark:hover:bg-[#132D19]'
            }`}
          >
            <Factory className="w-4 h-4" /> Catálogo de Clicherias ({clicherias.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('database');
              clearFeedback();
              loadOverview();
            }}
            className={`min-h-[40px] shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'database'
                ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white shadow-xs'
                : 'bg-white dark:bg-[#0F2414] text-[#4D4D4D] dark:text-[#9DB8A3] border border-[#E6E6E6] dark:border-[#1D3B24] hover:bg-slate-50 dark:hover:bg-[#132D19]'
            }`}
          >
            <Database className="w-4 h-4" /> Banco, Sessões & Backup
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden space-y-5 flex-1">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
              {success}
            </div>
          )}

          {/* TAB 1: USUÁRIOS & SENHAS */}
          {activeTab === 'users' && (
            <div className="space-y-5">
              {pendingUsers.length > 0 && (
                <div className="bg-amber-50/90 dark:bg-amber-950/35 rounded-2xl p-4 border-2 border-amber-300 dark:border-amber-700/70 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      Solicitações de Acesso Pendentes ({pendingUsers.length})
                    </div>
                    <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-200/80">
                      Revise o perfil e aprove ou rejeite com 1 clique
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {pendingUsers.map((u) => {
                      const isProcessing = approvingId === u.id;
                      const selectedRole = pendingRoleMap[u.id] || u.requested_role || u.role;
                      return (
                        <div
                          key={u.id}
                          className="bg-white dark:bg-[#08140B] rounded-2xl p-3.5 border border-amber-200 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-3 shadow-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-extrabold text-sm text-[#1A1A1A] dark:text-[#F2F7F3]">{u.name}</span>
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[10px] font-extrabold uppercase">
                                Solicitou: {u.requested_role || u.role}
                              </span>
                            </div>
                            <div className="text-xs text-[#4D4D4D] dark:text-[#A7C4AE] mt-0.5">
                              {u.email} • <span className="font-semibold">{u.company_name}</span>
                              {u.created_at && ` • ${formatDateTime(u.created_at)}`}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={selectedRole}
                              disabled={isProcessing}
                              onChange={(e) =>
                                setPendingRoleMap((prev) => ({
                                  ...prev,
                                  [u.id]: e.target.value as Role,
                                }))
                              }
                              className="px-3 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#142E19] text-xs font-bold text-[#0E3801] dark:text-[#F2F7F3]"
                              title="Definir perfil ao aprovar"
                            >
                              {ALL_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => handleApprovalDecision(u, 'APROVADO')}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] dark:hover:bg-[#009C3B] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Aprovar
                            </button>

                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => handleApprovalDecision(u, 'REJEITADO')}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Rejeitar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <form
                onSubmit={handleCreateUser}
                className="bg-[#F5F5F5] dark:bg-[#08140B] rounded-2xl p-4 border border-[#E6E6E6] dark:border-[#1D3B24] space-y-3"
              >
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C] flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C]" /> Criar Novo Usuário (Qualquer Papel)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <input
                    required
                    placeholder="Nome completo"
                    value={newUserForm.name}
                    onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                    className="px-3.5 py-2 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] placeholder:text-[#4D4D4D]/60 dark:placeholder:text-[#A7C4AE]/60 focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#99F90C]"
                  />
                  <input
                    required
                    type="email"
                    placeholder="E-mail"
                    value={newUserForm.email}
                    onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                    className="px-3.5 py-2 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] placeholder:text-[#4D4D4D]/60 dark:placeholder:text-[#A7C4AE]/60 focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#99F90C]"
                  />
                  <input
                    required
                    type="password"
                    placeholder="Senha inicial"
                    value={newUserForm.password}
                    onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                    className="px-3.5 py-2 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] placeholder:text-[#4D4D4D]/60 dark:placeholder:text-[#A7C4AE]/60 focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#99F90C]"
                  />
                  <select
                    value={newUserForm.role}
                    onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value as Role })}
                    className="px-3.5 py-2 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs font-semibold text-[#1A1A1A] dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#99F90C]"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Empresa"
                    value={newUserForm.company_name}
                    onChange={(e) => setNewUserForm({ ...newUserForm, company_name: e.target.value })}
                    className="px-3.5 py-2 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] placeholder:text-[#4D4D4D]/60 dark:placeholder:text-[#A7C4AE]/60 focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#99F90C]"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] dark:hover:bg-[#009C3B] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {creatingUser ? 'Criando...' : 'Criar Usuário'}
                  </button>
                </div>
              </form>

              {/* Mobile (< md) cards for users */}
              <div className="md:hidden space-y-2.5">
                {loadingUsers ? (
                  <div className="py-8 text-center text-xs text-[#4D4D4D] dark:text-[#A7C4AE]">
                    Carregando usuários...
                  </div>
                ) : (
                  users.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    const isEditingPass = passwordTargetId === u.id;
                    const isEditingEmail = emailTargetId === u.id;

                    return (
                      <div
                        key={u.id}
                        className="p-3.5 rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] space-y-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-[#1A1A1A] dark:text-[#F2F7F3] truncate">
                              {u.name} {isSelf && <span className="text-[10px] text-[#009C3B] dark:text-[#99F90C]">(Você)</span>}
                            </div>
                            <div className="text-[11px] text-[#4D4D4D] dark:text-[#A7C4AE]">{u.company_name}</div>
                          </div>
                          <select
                            value={u.role}
                            onChange={(e) => handleRoleChange(u, e.target.value as Role)}
                            className="px-2.5 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#142E19] text-[11px] font-bold text-[#0E3801] dark:text-[#F2F7F3] shrink-0"
                          >
                            {ALL_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>

                        {isEditingEmail ? (
                          <div className="space-y-1.5 bg-[#F5F5F5] dark:bg-[#08140B] p-2.5 rounded-xl border border-[#009C3B]/40">
                            <input
                              type="text"
                              value={editUserForm.name}
                              onChange={(e) => setEditUserForm((p) => ({ ...p, name: e.target.value }))}
                              placeholder="Nome completo"
                              className="w-full px-2.5 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] text-[11px]"
                            />
                            <input
                              type="email"
                              value={editUserForm.email}
                              onChange={(e) => setEditUserForm((p) => ({ ...p, email: e.target.value }))}
                              placeholder="E-mail"
                              className="w-full px-2.5 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] text-[11px]"
                            />
                            <input
                              type="text"
                              value={editUserForm.company_name}
                              onChange={(e) => setEditUserForm((p) => ({ ...p, company_name: e.target.value }))}
                              placeholder="Empresa / Loja"
                              className="w-full px-2.5 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] text-[11px]"
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingEmail}
                                onClick={() => handleSaveUserProfile(u.id)}
                                className="px-3 py-1 rounded-full bg-[#009C3B] text-white text-[11px] font-bold"
                              >
                                {savingEmail ? '...' : 'Salvar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEmailTargetId(null)}
                                className="px-2.5 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[11px]"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-[11px] text-[#4D4D4D] dark:text-[#A7C4AE] break-all">
                            <span>{u.email}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEmailTargetId(u.id);
                                setEditUserForm({
                                  name: u.name,
                                  email: u.email,
                                  company_name: u.company_name || '',
                                });
                                clearFeedback();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#1a3a21] text-[#009C3B] dark:text-[#99F90C] font-bold"
                              title="Editar nome, e-mail e empresa"
                            >
                              <Pencil className="w-3 h-3" /> Editar
                            </button>
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-2">
                          <span className="text-[11px] font-bold text-[#009C3B] dark:text-[#99F90C]">
                            {u.active ? 'Ativo' : 'Inativo'}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#E6E6E6] dark:border-[#1D3B24]">
                          {isEditingPass ? (
                            <div className="flex items-center gap-1.5 w-full">
                              <input
                                type="password"
                                placeholder="Nova senha"
                                value={newPasswordValue}
                                onChange={(e) => setNewPasswordValue(e.target.value)}
                                className="flex-1 px-2.5 py-1.5 rounded-full border border-[#009C3B] bg-white dark:bg-[#08140B] text-[11px]"
                              />
                              <button
                                type="button"
                                disabled={savingPassword}
                                onClick={() => handleSavePassword(u.id)}
                                className="px-3 py-1 rounded-full bg-[#009C3B] text-white text-[11px] font-bold"
                              >
                                Salvar
                              </button>
                              <button
                                type="button"
                                onClick={() => setPasswordTargetId(null)}
                                className="px-2.5 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[11px]"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(u.id);
                                  setNewPasswordValue('');
                                  clearFeedback();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[11px] font-bold"
                              >
                                <KeyRound className="w-3 h-3 text-[#009C3B] dark:text-[#99F90C]" /> Trocar Senha
                              </button>
                              {!isSelf && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleActive(u)}
                                    className="px-2.5 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[11px] font-bold"
                                  >
                                    {u.active ? 'Desativar' : 'Reativar'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(u)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-rose-200 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-300"
                                  >
                                    <Trash2 className="w-3 h-3" /> Excluir
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="hidden md:block border border-[#E6E6E6] dark:border-[#1D3B24] rounded-2xl overflow-x-auto bg-white dark:bg-[#0F2414]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F5F5F5] dark:bg-[#08140B] border-b border-[#E6E6E6] dark:border-[#1D3B24] text-[#4D4D4D] dark:text-[#A7C4AE] uppercase tracking-wider font-bold">
                      <th className="py-3 px-4">Usuário</th>
                      <th className="py-3 px-4">Empresa</th>
                      <th className="py-3 px-4">Papel</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Ações DEV</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E6E6] dark:divide-[#1D3B24]">
                    {loadingUsers ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#4D4D4D] dark:text-[#A7C4AE]">
                          Carregando usuários...
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => {
                        const isSelf = u.id === currentUser?.id;
                        const isEditingPass = passwordTargetId === u.id;
                        const isEditingEmail = emailTargetId === u.id;

                        return (
                          <tr key={u.id} className="hover:bg-[#F5F5F5]/60 dark:hover:bg-[#142E19]/70 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">
                                {u.name} {isSelf && <span className="text-[10px] text-[#009C3B] dark:text-[#99F90C]">(Você)</span>}
                              </div>
                              {isEditingEmail ? (
                                <div className="mt-1 space-y-1.5 bg-[#F5F5F5] dark:bg-[#08140B] p-2 rounded-xl border border-[#009C3B]/40">
                                  <input
                                    type="text"
                                    value={editUserForm.name}
                                    onChange={(e) => setEditUserForm((p) => ({ ...p, name: e.target.value }))}
                                    placeholder="Nome completo"
                                    className="w-48 px-2.5 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] text-[11px]"
                                  />
                                  <input
                                    type="email"
                                    value={editUserForm.email}
                                    onChange={(e) => setEditUserForm((p) => ({ ...p, email: e.target.value }))}
                                    placeholder="E-mail"
                                    className="w-48 px-2.5 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] text-[11px]"
                                  />
                                  <input
                                    type="text"
                                    value={editUserForm.company_name}
                                    onChange={(e) => setEditUserForm((p) => ({ ...p, company_name: e.target.value }))}
                                    placeholder="Empresa / Loja"
                                    className="w-48 px-2.5 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#0F2414] text-[11px]"
                                  />
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={savingEmail}
                                      onClick={() => handleSaveUserProfile(u.id)}
                                      className="px-2.5 py-0.5 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      {savingEmail ? '...' : 'Salvar'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEmailTargetId(null)}
                                      className="px-2 py-0.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[10px] text-[#4D4D4D] dark:text-[#A7C4AE] cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 text-[11px] text-[#4D4D4D] dark:text-[#A7C4AE]">
                                  <span>{u.email}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEmailTargetId(u.id);
                                      setEditUserForm({
                                        name: u.name,
                                        email: u.email,
                                        company_name: u.company_name || '',
                                      });
                                      clearFeedback();
                                    }}
                                    className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-[#1a3a21] text-[#009C3B] dark:text-[#99F90C] cursor-pointer"
                                    title="Editar nome, e-mail e empresa"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-[#4D4D4D] dark:text-[#A7C4AE]">{u.company_name}</td>
                            <td className="py-3 px-4">
                              <select
                                value={u.role}
                                onChange={(e) => handleRoleChange(u, e.target.value as Role)}
                                className="px-3 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#142E19] text-[11px] font-bold text-[#0E3801] dark:text-[#F2F7F3]"
                              >
                                {ALL_ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 px-4">
                              {u.approval_status === 'PENDENTE' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-bold text-[11px]">
                                  <Clock className="w-3 h-3" /> Pendente
                                </span>
                              ) : u.approval_status === 'REJEITADO' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 font-bold text-[11px]">
                                  <XCircle className="w-3 h-3" /> Rejeitado
                                </span>
                              ) : u.active ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#99F90C]/30 dark:bg-[#99F90C]/20 text-[#0E3801] dark:text-[#99F90C] font-bold text-[11px]">
                                  <CheckCircle2 className="w-3 h-3" /> Ativo
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 font-bold text-[11px]">
                                  <Ban className="w-3 h-3" /> Inativo
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                {isEditingPass ? (
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="password"
                                      placeholder="Nova senha"
                                      value={newPasswordValue}
                                      onChange={(e) => setNewPasswordValue(e.target.value)}
                                      className="w-28 px-2.5 py-1 rounded-full border border-[#009C3B] dark:border-[#99F90C] bg-white dark:bg-[#08140B] text-[11px] text-[#1A1A1A] dark:text-[#F2F7F3] placeholder:text-[#4D4D4D]/60 dark:placeholder:text-[#A7C4AE]/60 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      disabled={savingPassword}
                                      onClick={() => handleSavePassword(u.id)}
                                      className="px-2.5 py-1 rounded-full bg-[#009C3B] dark:bg-[#00A63C] text-white text-[11px] font-bold cursor-pointer"
                                    >
                                      Salvar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPasswordTargetId(null);
                                        setNewPasswordValue('');
                                      }}
                                      className="px-2 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#142E19] text-[11px] text-[#4D4D4D] dark:text-[#A7C4AE] cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPasswordTargetId(u.id);
                                      setNewPasswordValue('');
                                      clearFeedback();
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#142E19] text-[11px] font-bold text-[#1A1A1A] dark:text-[#F2F7F3] hover:bg-slate-100 dark:hover:bg-[#1a3a21] cursor-pointer"
                                  >
                                    <KeyRound className="w-3 h-3 text-[#009C3B] dark:text-[#99F90C]" /> Trocar Senha
                                  </button>
                                )}

                                {!isSelf && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleActive(u)}
                                    className="px-2.5 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#142E19] text-[11px] font-bold text-[#4D4D4D] dark:text-[#A7C4AE] hover:bg-[#F5F5F5] dark:hover:bg-[#1a3a21] cursor-pointer"
                                  >
                                    {u.active ? 'Desativar' : 'Reativar'}
                                  </button>
                                )}

                                {!isSelf && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(u)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-rose-200 dark:border-rose-800 bg-white dark:bg-rose-950/40 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-900/60 cursor-pointer"
                                    title="Excluir usuário"
                                  >
                                    <Trash2 className="w-3 h-3" /> Excluir
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: CONFIGURAÇÕES DO SITE */}
          {activeTab === 'settings' && (
            <div className="space-y-5">
              {loadingSettings ? (
                <div className="py-8 text-center text-xs text-[#4D4D4D] dark:text-[#A7C4AE]">Carregando configurações...</div>
              ) : (
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-[#F5F5F5] dark:bg-[#08140B] rounded-2xl p-4 border border-[#E6E6E6] dark:border-[#1D3B24] space-y-2">
                      <label className="block text-xs font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C]">
                        Nome do Sistema / Site
                      </label>
                      <input
                        required
                        value={settingsForm.site_name}
                        onChange={(e) => setSettingsForm({ ...settingsForm, site_name: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#99F90C]"
                      />
                    </div>

                    <div className="bg-[#F5F5F5] dark:bg-[#08140B] rounded-2xl p-4 border border-[#E6E6E6] dark:border-[#1D3B24] space-y-2">
                      <label className="block text-xs font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C]">
                        Nome do Remetente (SMTP)
                      </label>
                      <input
                        required
                        value={settingsForm.smtp_from_name}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, smtp_from_name: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#99F90C]"
                      />
                    </div>
                  </div>

                  <div className="bg-[#F5F5F5] dark:bg-[#08140B] rounded-2xl p-4 border border-[#E6E6E6] dark:border-[#1D3B24] space-y-2">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C]">
                      Banner de Aviso Global (exibido no topo do Dashboard quando preenchido)
                    </label>
                    <input
                      value={settingsForm.announcement_banner}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, announcement_banner: e.target.value })
                      }
                      placeholder="Ex: Manutenção programada hoje às 19h. Deixe vazio para ocultar."
                      className="w-full px-3.5 py-2.5 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] placeholder:text-[#4D4D4D]/60 dark:placeholder:text-[#A7C4AE]/60 focus:outline-none focus:ring-2 focus:ring-[#009C3B] dark:focus:ring-[#99F90C]"
                    />
                  </div>

                  <div className="bg-[#F5F5F5] dark:bg-[#08140B] rounded-2xl p-4 border border-[#E6E6E6] dark:border-[#1D3B24] flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3]">
                        Permitir Auto-Cadastro de Clientes na Tela de Login
                      </div>
                      <div className="text-[11px] text-[#4D4D4D] dark:text-[#A7C4AE]">
                        Quando desativado, apenas Gestores ou DEV podem criar contas de clientes.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSettingsForm({
                          ...settingsForm,
                          allow_client_registration: !settingsForm.allow_client_registration,
                        })
                      }
                      className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-colors cursor-pointer shrink-0 ${
                        settingsForm.allow_client_registration
                          ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white'
                          : 'bg-slate-300 dark:bg-[#142E19] text-slate-700 dark:text-[#A7C4AE] border border-transparent dark:border-[#1D3B24]'
                      }`}
                    >
                      {settingsForm.allow_client_registration ? 'Ativado' : 'Desativado'}
                    </button>
                  </div>

                  <div className="bg-white dark:bg-[#08140B] rounded-2xl p-4 border border-[#E6E6E6] dark:border-[#1D3B24] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Mail className="w-5 h-5 text-[#009C3B] dark:text-[#99F90C]" />
                        <div>
                          <div className="text-xs font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">
                            Configuração de E-mail Real (HTTPS ou SMTP)
                          </div>
                          <div className="text-[11px] text-[#4D4D4D] dark:text-[#A7C4AE]">
                            {smtpInfo.configured
                              ? `Configurado (${smtpInfo.host})`
                              : 'Modo Simulado (configure HTTPS ou SMTP abaixo para envio real)'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {storageInfo && (
                          <span
                            className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                              storageInfo.postgres_connected
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {storageInfo.postgres_connected ? 'PostgreSQL Ativo' : 'JSON Local'}
                          </span>
                        )}
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                            smtpInfo.configured
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {smtpInfo.configured ? 'Envio Ativo' : 'Simulado'}
                        </span>
                      </div>
                    </div>

                    {/* Envio via HTTPS (Porta 443 - funciona no Render Free) */}
                    <div className="p-3 rounded-2xl bg-[#F5F9F5] dark:bg-[#142E19]/70 border border-[#009C3B]/25 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C]">
                          Envio via HTTPS (Recomendado para Render Gratuito)
                        </div>
                        {settingsForm.smtp?.https_provider === 'apps_script' && (
                          <button
                            type="button"
                            onClick={() => {
                              const code = `function doPost(e) {\n  var d = JSON.parse(e.postData.contents);\n  GmailApp.sendEmail(d.to, d.subject, d.text || '', {\n    name: d.from_name || 'Implasverde | Fluxo de Artes',\n    replyTo: d.reply_to || undefined,\n    htmlBody: d.html || undefined\n  });\n  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);\n}`;
                              navigator.clipboard?.writeText(code);
                              setCopiedScript(true);
                              setTimeout(() => setCopiedScript(false), 2500);
                            }}
                            className="px-2.5 py-1 rounded-full bg-[#009C3B] text-white text-[10px] font-bold cursor-pointer hover:bg-[#008230]"
                          >
                            {copiedScript ? 'Código Copiado!' : 'Copiar Código Apps Script'}
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-[#4D4D4D] dark:text-[#A7C4AE] mb-1">
                            Provedor HTTPS (Porta 443)
                          </label>
                          <select
                            value={settingsForm.smtp?.https_provider || ''}
                            onChange={(e) =>
                              setSettingsForm({
                                ...settingsForm,
                                smtp: { ...(settingsForm.smtp as any), https_provider: e.target.value },
                              })
                            }
                            className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#102514] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                          >
                            <option value="">Usar apenas SMTP tradicional</option>
                            <option value="apps_script">Google Apps Script (Grátis via Gmail)</option>
                            <option value="brevo">Brevo API (Grátis 300/dia)</option>
                            <option value="resend">Resend API (Grátis 3.000/mês)</option>
                          </select>
                        </div>
                        {settingsForm.smtp?.https_provider === 'apps_script' ? (
                          <div>
                            <label className="block text-[11px] font-bold text-[#4D4D4D] dark:text-[#A7C4AE] mb-1">
                              URL do Web App (script.google.com)
                            </label>
                            <input
                              value={settingsForm.smtp?.https_webhook_url || ''}
                              onChange={(e) =>
                                setSettingsForm({
                                  ...settingsForm,
                                  smtp: { ...(settingsForm.smtp as any), https_webhook_url: e.target.value },
                                })
                              }
                              placeholder="https://script.google.com/macros/s/.../exec"
                              className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#102514] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                            />
                          </div>
                        ) : settingsForm.smtp?.https_provider ? (
                          <div>
                            <label className="block text-[11px] font-bold text-[#4D4D4D] dark:text-[#A7C4AE] mb-1">
                              API Key HTTPS{' '}
                              {settingsForm.smtp?.has_https_api_key && (
                                <span className="text-emerald-600 dark:text-[#99F90C]">(salva)</span>
                              )}
                            </label>
                            <input
                              type="password"
                              value={settingsForm.smtp?.https_api_key || ''}
                              onChange={(e) =>
                                setSettingsForm({
                                  ...settingsForm,
                                  smtp: { ...(settingsForm.smtp as any), https_api_key: e.target.value },
                                })
                              }
                              placeholder={
                                settingsForm.smtp?.has_https_api_key
                                  ? '•••••••• (deixe vazio para manter)'
                                  : 'Cole sua API Key aqui'
                              }
                              className="w-full px-3.5 py-2 rounded-full bg-white dark:bg-[#102514] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                            />
                          </div>
                        ) : (
                          <div className="flex items-center text-[11px] text-[#4D4D4D] dark:text-[#A7C4AE]">
                            No Render gratuito, portas SMTP (587/465) sofrem timeout. Escolha Google Apps Script ou Brevo para enviar via HTTPS.
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-[#4D4D4D] dark:text-[#A7C4AE] mb-1">
                          Host SMTP (ex: smtp.gmail.com)
                        </label>
                        <input
                          value={settingsForm.smtp?.host || ''}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              smtp: { ...(settingsForm.smtp as any), host: e.target.value },
                            })
                          }
                          placeholder="smtp.gmail.com"
                          className="w-full px-3.5 py-2 rounded-full bg-[#F5F5F5] dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#4D4D4D] dark:text-[#A7C4AE] mb-1">
                          Porta (587 / 465)
                        </label>
                        <input
                          type="number"
                          value={settingsForm.smtp?.port || 587}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              smtp: { ...(settingsForm.smtp as any), port: Number(e.target.value) || 587 },
                            })
                          }
                          className="w-full px-3.5 py-2 rounded-full bg-[#F5F5F5] dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#4D4D4D] dark:text-[#A7C4AE] mb-1">
                          Usuário SMTP {settingsForm.smtp?.user ? `(atual: ${settingsForm.smtp.user})` : ''}
                        </label>
                        <input
                          value={settingsForm.smtp?.user || ''}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              smtp: { ...(settingsForm.smtp as any), user: e.target.value },
                            })
                          }
                          placeholder="seu-email@dominio.com"
                          className="w-full px-3.5 py-2 rounded-full bg-[#F5F5F5] dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#4D4D4D] dark:text-[#A7C4AE] mb-1">
                          Senha / App Password{' '}
                          {settingsForm.smtp?.has_password && (
                            <span className="text-emerald-600 dark:text-[#99F90C]">(salva)</span>
                          )}
                        </label>
                        <input
                          type="password"
                          value={settingsForm.smtp?.pass || ''}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              smtp: { ...(settingsForm.smtp as any), pass: e.target.value },
                            })
                          }
                          placeholder={
                            settingsForm.smtp?.has_password
                              ? '•••••••• (deixe vazio para manter)'
                              : 'Senha SMTP ou App Password'
                          }
                          className="w-full px-3.5 py-2 rounded-full bg-[#F5F5F5] dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                      <div>
                        <label className="block text-[11px] font-bold text-[#4D4D4D] dark:text-[#A7C4AE] mb-1">
                          E-mail Remetente (From)
                        </label>
                        <input
                          value={settingsForm.smtp?.from_email || ''}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              smtp: { ...(settingsForm.smtp as any), from_email: e.target.value },
                            })
                          }
                          placeholder="noreply@implasverde.com.br"
                          className="w-full px-3.5 py-2 rounded-full bg-[#F5F5F5] dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#4D4D4D] dark:text-[#A7C4AE] mb-1">
                          Nome Remetente (From)
                        </label>
                        <input
                          value={settingsForm.smtp?.from_name || ''}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              smtp_from_name: e.target.value,
                              smtp: { ...(settingsForm.smtp as any), from_name: e.target.value },
                            })
                          }
                          placeholder="Implasverde | Fluxo de Artes"
                          className="w-full px-3.5 py-2 rounded-full bg-[#F5F5F5] dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                        />
                      </div>
                      <label className="flex items-center gap-2 px-3 py-2 rounded-full bg-[#F5F5F5] dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs font-semibold text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(settingsForm.smtp?.secure)}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              smtp: { ...(settingsForm.smtp as any), secure: e.target.checked },
                            })
                          }
                          className="w-4 h-4 accent-[#009C3B]"
                        />
                        SSL/TLS Direto (Porta 465)
                      </label>
                    </div>

                    {/* 1-Click Test Email */}
                    <div className="pt-3 border-t border-[#E6E6E6] dark:border-[#1D3B24] space-y-2">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C]">
                        Testar Entrega SMTP (1 Clique)
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="email"
                          value={testEmailTo}
                          onChange={(e) => setTestEmailTo(e.target.value)}
                          placeholder="E-mail destinatário para teste..."
                          className="flex-1 px-3.5 py-2 rounded-full bg-[#F5F5F5] dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                        />
                        <button
                          type="button"
                          disabled={testingEmail}
                          onClick={handleTestEmail}
                          className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full bg-slate-900 dark:bg-[#142E19] border border-transparent dark:border-[#99F90C]/40 text-[#99F90C] hover:bg-slate-800 text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {testingEmail ? 'Enviando Teste...' : 'Enviar E-mail de Teste'}
                        </button>
                      </div>
                      {testEmailStatus && (
                        <div
                          className={`p-2.5 rounded-xl text-xs font-semibold ${
                            testEmailStatus.ok
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                              : 'bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {testEmailStatus.text}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-[#F5F5F5] dark:bg-[#08140B] rounded-2xl p-4 border border-[#E6E6E6] dark:border-[#1D3B24] space-y-3">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C]">
                      Sincronização de Códigos de Clichê (Planilha)
                    </div>
                    <p className="text-[11px] text-[#4D4D4D] dark:text-[#9DB8A3]">
                      Importe um arquivo <code>.csv</code> / <code>.txt</code> da planilha ou informe o último código
                      utilizado (ex: <code>IMP0001-480</code>). Os próximos códigos serão gerados em sequência apenas
                      quando a confecção do clichê for aprovada.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={syncLastCode}
                        onChange={(e) => setSyncLastCode(e.target.value)}
                        placeholder="Último código (ex: IMP0001-480)"
                        className="flex-1 min-w-[200px] px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                      />
                      <label className="px-4 py-2 rounded-full border border-dashed border-[#009C3B]/40 bg-white dark:bg-[#0F2414] text-xs font-semibold text-[#1A1A1A] dark:text-[#F2F7F3] cursor-pointer">
                        <span>{syncCsvText ? 'Planilha carregada' : 'Carregar .CSV / .TXT'}</span>
                        <input
                          type="file"
                          accept=".csv,.txt"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => setSyncCsvText(String(reader.result || ''));
                            reader.readAsText(file);
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={syncingCodes || (!syncLastCode.trim() && !syncCsvText.trim())}
                        onClick={async () => {
                          setSyncingCodes(true);
                          setSyncStatus(null);
                          try {
                            const res = await api.devSyncClicheCodes({
                              lastCode: syncLastCode.trim() || undefined,
                              csvText: syncCsvText || undefined,
                            });
                            setSyncStatus({
                              ok: true,
                              text: `Sincronizado! Último código: IMP0001-${res.last_seq}. Próximo código ao aprovar produção: ${res.next_code}.`,
                            });
                            setSyncLastCode('');
                            setSyncCsvText('');
                          } catch (err: any) {
                            setSyncStatus({ ok: false, text: err.message || 'Erro ao sincronizar códigos.' });
                          } finally {
                            setSyncingCodes(false);
                          }
                        }}
                        className="px-4 py-2 rounded-full bg-[#009C3B] hover:bg-[#078735] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        {syncingCodes ? 'Sincronizando...' : 'Sincronizar Sequência'}
                      </button>
                    </div>
                    {syncStatus && (
                      <div
                        className={`p-2.5 rounded-xl text-xs font-semibold ${
                          syncStatus.ok
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                        }`}
                      >
                        {syncStatus.text}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] dark:hover:bg-[#009C3B] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      {savingSettings ? 'Salvando...' : 'Salvar Configurações'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* TAB 3: CATÁLOGO DE CLICHERIAS */}
          {activeTab === 'clicherias' && (
            <div className="space-y-5">
              <form
                onSubmit={handleCreateClicheria}
                className="bg-[#F5F5F5] dark:bg-[#08140B] rounded-2xl p-4 border border-[#E6E6E6] dark:border-[#1D3B24] space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C]">
                  <Factory className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C]" /> Cadastrar Clicheria Parceira
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <input
                    required
                    placeholder="Nome da Clicheria *"
                    value={newClicheria.name}
                    onChange={(e) => setNewClicheria({ ...newClicheria, name: e.target.value })}
                    className="px-3.5 py-2 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                  />
                  <input
                    required
                    type="email"
                    placeholder="E-mail para cotações *"
                    value={newClicheria.email}
                    onChange={(e) => setNewClicheria({ ...newClicheria, email: e.target.value })}
                    className="px-3.5 py-2 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                  />
                  <input
                    placeholder="Telefone / WhatsApp"
                    value={newClicheria.phone}
                    onChange={(e) => setNewClicheria({ ...newClicheria, phone: e.target.value })}
                    className="px-3.5 py-2 rounded-full bg-white dark:bg-[#142E19] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3]"
                  />
                  <button
                    type="submit"
                    disabled={savingClicheria}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#009C3B] hover:bg-[#078735] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {savingClicheria ? 'Salvando...' : '+ Adicionar Clicheria'}
                  </button>
                </div>
              </form>

              <div className="bg-white dark:bg-[#08140B] rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] overflow-hidden">
                {loadingClicherias ? (
                  <div className="p-8 text-center text-xs text-[#4D4D4D] dark:text-[#A7C4AE]">
                    Carregando catálogo...
                  </div>
                ) : clicherias.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#4D4D4D] dark:text-[#A7C4AE]">
                    Nenhuma clicheria cadastrada ainda. Adicione acima ou salve diretamente ao solicitar um orçamento.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F5F5F5] dark:bg-[#0F2414] border-b border-[#E6E6E6] dark:border-[#1D3B24] text-[11px] font-bold uppercase text-[#4D4D4D] dark:text-[#9DB8A3]">
                        <th className="py-3 px-4">Nome</th>
                        <th className="py-3 px-4">E-mail</th>
                        <th className="py-3 px-4">Telefone</th>
                        <th className="py-3 px-4 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E6E6] dark:divide-[#1D3B24]">
                      {clicherias.map((c) => (
                        <tr key={c.id} className="hover:bg-[#F5F5F5]/60 dark:hover:bg-[#142E19]/60">
                          <td className="py-3 px-4 font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">{c.name}</td>
                          <td className="py-3 px-4 text-[#4D4D4D] dark:text-[#A7C4AE]">{c.email}</td>
                          <td className="py-3 px-4 text-[#4D4D4D] dark:text-[#A7C4AE]">{c.phone || '—'}</td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteClicheria(c)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 font-bold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" /> Remover
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: BANCO, SESSÕES & BACKUP */}
          {activeTab === 'database' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C]">
                  <Activity className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C]" /> Saúde do Sistema & Contagens ao Vivo
                </div>
                <button
                  type="button"
                  onClick={loadOverview}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#142E19] text-xs font-bold text-[#4D4D4D] dark:text-[#A7C4AE] hover:bg-[#F5F5F5] dark:hover:bg-[#1a3a21] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
              </div>

              {overview && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Pedidos', value: overview.counts.orders },
                      {
                        label: 'Usuários (Ativos)',
                        value: `${overview.counts.users} (${overview.counts.active_users})`,
                      },
                      { label: 'Sessões Ativas', value: overview.counts.active_sessions },
                      { label: 'Mensagens no Chat', value: overview.counts.chat_messages },
                      { label: 'Logs de E-mail', value: overview.counts.email_logs },
                      { label: 'Eventos de Auditoria', value: overview.counts.events },
                      { label: 'Uptime da API', value: formatUptime(overview.uptime_seconds) },
                      { label: 'Runtime', value: `${overview.node_version} • v${overview.version}` },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="bg-[#F5F5F5] dark:bg-[#08140B] rounded-2xl p-3.5 border border-[#E6E6E6] dark:border-[#1D3B24]"
                      >
                        <div className="text-[11px] font-semibold text-[#4D4D4D] dark:text-[#9DB8A3]">{stat.label}</div>
                        <div className="text-lg font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] mt-0.5">{stat.value}</div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="bg-white dark:bg-[#08140B] rounded-2xl p-5 border border-[#E6E6E6] dark:border-[#1D3B24] flex flex-col justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] flex items-center gap-2">
                          <Download className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C]" /> Backup Completo (JSON)
                        </h3>
                        <p className="text-xs text-[#4D4D4D] dark:text-[#9DB8A3] mt-1">
                          Baixe um snapshot completo do banco de dados (`db.json`) contendo pedidos,
                          usuários, eventos, mensagens e configurações.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={downloadingBackup}
                        onClick={handleDownloadBackup}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        {downloadingBackup ? 'Gerando Backup...' : 'Baixar Backup JSON'}
                      </button>
                    </div>

                    <div className="bg-white dark:bg-[#08140B] rounded-2xl p-5 border border-rose-200 dark:border-rose-900 flex flex-col justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-extrabold text-rose-800 dark:text-rose-300 flex items-center gap-2">
                          <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" /> Controle de Sessões
                        </h3>
                        <p className="text-xs text-[#4D4D4D] dark:text-[#9DB8A3] mt-1">
                          Encerra imediatamente todas as outras sessões autenticadas, mantendo apenas
                          a sua sessão atual conectada.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={revokingSessions}
                        onClick={handleRevokeOtherSessions}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <ShieldAlert className="w-4 h-4" />
                        {revokingSessions ? 'Encerrando...' : 'Encerrar outras sessões'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
