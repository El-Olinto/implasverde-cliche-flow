import { useEffect, useState } from 'react';
import { X, UserPlus, Users as UsersIcon, CheckCircle2, Ban } from 'lucide-react';
import { api } from '../api';
import type { Role, User } from '../types';

interface UsersModalProps {
  onClose: () => void;
}

const ROLES: Role[] = ['COMERCIAL', 'DESIGN', 'CLIENTE', 'CLICHERIA', 'GESTOR'];

export function UsersModal({ onClose }: UsersModalProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'COMERCIAL' as Role,
    company_name: 'Implasverde',
  });

  async function loadUsers() {
    setLoading(true);
    setError('');
    try {
      const res = await api.listUsers();
      setUsers(res.users);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar usuários.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      await api.createUser(form);
      setForm({
        name: '',
        email: '',
        password: '',
        role: 'COMERCIAL',
        company_name: 'Implasverde',
      });
      await loadUsers();
    } catch (err: any) {
      setError(err.message || 'Erro ao criar usuário.');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleActive(u: User) {
    setError('');
    try {
      await api.updateUser(u.id, { active: !u.active });
      await loadUsers();
    } catch (err: any) {
      setError(err.message || 'Erro ao atualizar usuário.');
    }
  }

  async function handleRoleChange(u: User, role: Role) {
    setError('');
    try {
      await api.updateUser(u.id, { role });
      await loadUsers();
    } catch (err: any) {
      setError(err.message || 'Erro ao alterar papel.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E3801]/50 dark:bg-black/70 backdrop-blur-xs p-0 sm:p-4">
      <div className="bg-white dark:bg-[#0F2414] rounded-none sm:rounded-3xl shadow-2xl w-full max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] flex flex-col border-0 sm:border border-[#E6E6E6] dark:border-[#1D3B24] overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-[#E6E6E6] dark:border-[#1D3B24] sticky top-0 bg-white dark:bg-[#0F2414] z-10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#009C3B]/10 dark:bg-[#00A63C]/20 text-[#009C3B] dark:text-[#99F90C] flex items-center justify-center shrink-0">
              <UsersIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] truncate">
                Gestão de Usuários & Acessos
              </h2>
              <p className="text-xs text-[#4D4D4D] dark:text-[#9DB8A3] line-clamp-1">
                Controle exclusivo do Gestor para equipe interna, clientes e clicherias.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-[#4D4D4D] dark:text-[#F2F7F3] hover:bg-[#F5F5F5] dark:hover:bg-[#132D19] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-6">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Create user form */}
          <form
            onSubmit={handleCreate}
            className="bg-[#F5F5F5] dark:bg-[#08140B] rounded-2xl p-4 border border-[#E6E6E6] dark:border-[#1D3B24] space-y-3"
          >
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#0E3801] dark:text-[#99F90C] flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C]" /> Cadastrar Novo Usuário
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <input
                required
                placeholder="Nome completo"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-[#009C3B]"
              />
              <input
                required
                type="email"
                placeholder="E-mail (ex: nome@gmail.com)"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-[#009C3B]"
              />
              <input
                required
                type="password"
                placeholder="Senha"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-[#009C3B]"
              />
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs font-semibold text-[#1A1A1A] dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-[#009C3B]"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <input
                placeholder="Empresa"
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-xs text-[#1A1A1A] dark:text-[#F2F7F3] focus:outline-none focus:ring-2 focus:ring-[#009C3B]"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creating}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {creating ? 'Criando...' : 'Adicionar Usuário'}
              </button>
            </div>
          </form>

          {/* Users table */}
          <div className="border border-[#E6E6E6] dark:border-[#1D3B24] rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F5F5F5] dark:bg-[#08140B] border-b border-[#E6E6E6] dark:border-[#1D3B24] text-[#4D4D4D] dark:text-[#9DB8A3] uppercase tracking-wider font-bold">
                  <th className="py-3 px-4">Usuário</th>
                  <th className="py-3 px-4">Empresa</th>
                  <th className="py-3 px-4">Papel (RBAC)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E6E6] dark:divide-[#1D3B24]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#4D4D4D] dark:text-[#9DB8A3]">
                      Carregando usuários...
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#F5F5F5]/60 dark:hover:bg-[#132D19]">
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">{u.name}</div>
                        <div className="text-[11px] text-[#4D4D4D] dark:text-[#9DB8A3]">{u.email}</div>
                      </td>
                      <td className="py-3 px-4 text-[#4D4D4D] dark:text-[#9DB8A3]">{u.company_name}</td>
                      <td className="py-3 px-4">
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u, e.target.value as Role)}
                          className="px-3 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-[11px] font-bold text-[#0E3801] dark:text-[#99F90C]"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        {u.active ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#99F90C]/30 text-[#0E3801] dark:text-[#99F90C] font-bold text-[11px]">
                            <CheckCircle2 className="w-3 h-3" /> Ativo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-[11px]">
                            <Ban className="w-3 h-3" /> Inativo
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className="px-3 py-1 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] text-[11px] font-bold text-[#4D4D4D] dark:text-[#F2F7F3] hover:bg-[#F5F5F5] dark:hover:bg-[#132D19] cursor-pointer"
                        >
                          {u.active ? 'Desativar' : 'Reativar'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
