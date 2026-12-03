import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowRight, ShieldCheck, Sparkles, CheckCircle2, UserPlus, Building2, User as UserIcon, Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { ImplasverdeLogo } from '../components/ImplasverdeLogo';
import type { Role } from '../types';

const REQUESTABLE_ROLES: { value: Role; label: string }[] = [
  { value: 'COMERCIAL', label: 'Comercial' },
  { value: 'DESIGN', label: 'Design' },
  { value: 'CLIENTE', label: 'Cliente' },
  { value: 'CLICHERIA', label: 'Clicheria' },
  { value: 'GESTOR', label: 'Gestor' },
];

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [allowRegistration, setAllowRegistration] = useState(true);
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [requestedRole, setRequestedRole] = useState<Role>('CLIENTE');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    api
      .getPublicSettings()
      .then((s) => setAllowRegistration(s.allow_client_registration !== false))
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await register({
          name,
          email,
          password,
          company_name: companyName,
          requested_role: requestedRole,
        });
        setSuccessMsg(res.message || 'Solicitação enviada! Aguardando aprovação do administrador.');
        setName('');
        setCompanyName('');
        setEmail('');
        setPassword('');
      } else {
        await login(email, password);
        navigate('/', { replace: true });
      }
    } catch (err: any) {
      setError(err.message || 'Falha ao autenticar.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="lg:col-span-6 implas-gradient text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden">
        <div className="relative z-10 space-y-10">
          <ImplasverdeLogo variant="light" size="lg" layout="stacked" />

          <div className="space-y-4 max-w-xl">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#99F90C] text-[#0E3801] text-xs font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> Plataforma Clichê Flow v5
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
              Gestão integrada de artes, aprovações e clichês em um só fluxo.
            </h1>
            <p className="text-white/85 text-sm sm:text-base leading-relaxed">
              Do pedido comercial à entrega do clichê: cada equipe e parceiro acessa seu ambiente
              dedicado com segurança, rastreabilidade e agilidade.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-xl pt-2">
            {[
              { title: 'Comercial & Design', desc: 'Cadastro de pedidos, criação de arte e cotações.' },
              { title: 'Portal do Cliente', desc: 'Aprovação de arte e orçamento com dados isolados.' },
              { title: 'Clicheria Parceira', desc: 'Orçamentos e confirmação de entrega em tempo real.' },
              { title: 'Gestor / Admin', desc: 'KPIs executivos, auditoria e controle de acessos.' },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-4"
              >
                <div className="flex items-center gap-2 font-bold text-sm text-[#99F90C]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {item.title}
                </div>
                <p className="text-xs text-white/80 mt-1 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 pt-8 mt-8 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
          <span>Implasverde Indústria de Plástico Baixa Verde</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-white/90">
            <ShieldCheck className="w-4 h-4 text-[#99F90C]" /> Acesso Protegido por RBAC
          </span>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#E6E6E6] shadow-xl p-7 sm:p-9 space-y-6">
          {allowRegistration && (
            <div className="flex items-center gap-2 p-1 rounded-full bg-[#F5F5F5] border border-[#E6E6E6]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#009C3B] text-white shadow-xs'
                    : 'text-[#4D4D4D] hover:text-[#1A1A1A]'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#009C3B] text-white shadow-xs'
                    : 'text-[#4D4D4D] hover:text-[#1A1A1A]'
                }`}
              >
                Solicitar Acesso
              </button>
            </div>
          )}

          <div>
            <h2 className="text-2xl font-extrabold text-[#1A1A1A]">
              {mode === 'register' ? 'Solicitar Acesso' : 'Entrar na Plataforma'}
            </h2>
            <p className="text-sm text-[#4D4D4D] mt-1">
              {mode === 'register'
                ? 'Preencha seus dados para solicitar acesso. Um administrador aprovará sua conta.'
                : 'Informe seu e-mail e senha corporativa ou de parceiro.'}
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#009C3B] shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-wider mb-1.5">
                    Nome Completo
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#4D4D4D] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Seu nome completo"
                      className="w-full pl-11 pr-4 py-3 rounded-full border border-[#E6E6E6] text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#009C3B] focus:border-[#009C3B]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-wider mb-1.5">
                    Empresa / Setor
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-[#4D4D4D] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Nome da empresa ou setor"
                      className="w-full pl-11 pr-4 py-3 rounded-full border border-[#E6E6E6] text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#009C3B] focus:border-[#009C3B]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-wider mb-1.5">
                    Perfil Solicitado
                  </label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-[#4D4D4D] absolute left-4 top-1/2 -translate-y-1/2" />
                    <select
                      value={requestedRole}
                      onChange={(e) => setRequestedRole(e.target.value as Role)}
                      className="w-full pl-11 pr-4 py-3 rounded-full border border-[#E6E6E6] bg-white text-sm text-[#1A1A1A] font-semibold focus:outline-none focus:ring-2 focus:ring-[#009C3B] focus:border-[#009C3B]"
                    >
                      {REQUESTABLE_ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-wider mb-1.5">
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#4D4D4D] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seuemail@gmail.com"
                  className="w-full pl-11 pr-4 py-3 rounded-full border border-[#E6E6E6] text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#009C3B] focus:border-[#009C3B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-wider mb-1.5">
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#4D4D4D] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-3 rounded-full border border-[#E6E6E6] text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#009C3B] focus:border-[#009C3B]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#009C3B] hover:bg-[#078735] text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {mode === 'register' ? (
                <>
                  {loading ? 'Enviando solicitação...' : 'Enviar Solicitação de Acesso'}
                  <UserPlus className="w-4 h-4" />
                </>
              ) : (
                <>
                  {loading ? 'Autenticando...' : 'Entrar no Sistema'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
