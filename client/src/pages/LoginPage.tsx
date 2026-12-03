import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowRight, ShieldCheck, Sparkles, Layers, CheckCircle2, UserPlus, Building2, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { ImplasverdeLogo } from '../components/ImplasverdeLogo';
import type { Role } from '../types';

interface DemoAccount {
  role: Role;
  label: string;
  sublabel: string;
  email: string;
  badgeClass: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'COMERCIAL',
    label: 'Comercial',
    sublabel: 'Mariana Silva',
    email: 'comercial@implasverde.ind.br',
    badgeClass: 'bg-emerald-50 text-[#064C26] border-[#009C3B]/30 hover:bg-[#009C3B] hover:text-white',
  },
  {
    role: 'DEV',
    label: 'Dev + Design',
    sublabel: 'Fabricio Olinto',
    email: 'fabricioguilherme445@gmail.com',
    badgeClass: 'bg-slate-900 text-[#99F90C] border-slate-900 hover:bg-slate-800',
  },
  {
    role: 'CLIENTE',
    label: 'Cliente (Verde Vale)',
    sublabel: 'João Mendes',
    email: 'compras@verdevale.com.br',
    badgeClass: 'bg-lime-50 text-[#0E3801] border-[#99F90C] hover:bg-[#99F90C] hover:text-[#0E3801]',
  },
  {
    role: 'CLIENTE',
    label: 'Cliente (Pão Dourado)',
    sublabel: 'Carla Souza',
    email: 'contato@paodourado.com.br',
    badgeClass: 'bg-lime-50 text-[#0E3801] border-[#99F90C] hover:bg-[#99F90C] hover:text-[#0E3801]',
  },
  {
    role: 'CLICHERIA',
    label: 'Clicheria',
    sublabel: 'Clicheria Paulista',
    email: 'orcamentos@clicheriapaulista.com.br',
    badgeClass: 'bg-emerald-50 text-[#064C26] border-[#009C3B]/30 hover:bg-[#009C3B] hover:text-white',
  },
  {
    role: 'GESTOR',
    label: 'Gestor / Admin',
    sublabel: 'Diretoria',
    email: 'gestor@implasverde.ind.br',
    badgeClass: 'bg-[#0E3801] text-[#99F90C] border-[#0E3801] hover:bg-[#064C26]',
  },
];

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [allowRegistration, setAllowRegistration] = useState(true);
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getPublicSettings()
      .then((s) => setAllowRegistration(s.allow_client_registration !== false))
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        await register({ name, email, password, company_name: companyName });
      } else {
        await login(email, password);
      }
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Falha ao autenticar.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoEmail: string) {
    setError('');
    setEmail(demoEmail);
    setPassword('implas123');
    setLoading(true);
    try {
      await login(demoEmail, 'implas123');
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Falha no acesso demo.');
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
              <Sparkles className="w-3.5 h-3.5" /> Plataforma Clichê Flow v4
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
                }}
                className={`flex-1 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#009C3B] text-white shadow-xs'
                    : 'text-[#4D4D4D] hover:text-[#1A1A1A]'
                }`}
              >
                Criar conta (Cliente)
              </button>
            </div>
          )}

          <div>
            <h2 className="text-2xl font-extrabold text-[#1A1A1A]">
              {mode === 'register' ? 'Criar Conta de Cliente' : 'Entrar na Plataforma'}
            </h2>
            <p className="text-sm text-[#4D4D4D] mt-1">
              {mode === 'register'
                ? 'Use qualquer e-mail pessoal ou comercial (Gmail, Outlook, etc.).'
                : 'Informe seu e-mail e senha ou use o acesso rápido de demonstração.'}
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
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
                      placeholder="Seu nome"
                      className="w-full pl-11 pr-4 py-3 rounded-full border border-[#E6E6E6] text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#009C3B] focus:border-[#009C3B]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-wider mb-1.5">
                    Empresa
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-[#4D4D4D] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Nome da sua empresa (opcional)"
                      className="w-full pl-11 pr-4 py-3 rounded-full border border-[#E6E6E6] text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#009C3B] focus:border-[#009C3B]"
                    />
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
                  {loading ? 'Criando conta...' : 'Criar Conta e Entrar'}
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

          {/* 1-Click Demo Role Login */}
          <div className="pt-5 border-t border-[#E6E6E6] space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0E3801]">
                <Layers className="w-3.5 h-3.5 text-[#009C3B]" /> Acesso Rápido Demo (1 clique)
              </span>
              <span className="text-[11px] text-[#4D4D4D] font-mono">senha: implas123</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin(acc.email)}
                  className={`px-3.5 py-2.5 rounded-full border text-left transition-all cursor-pointer disabled:opacity-50 ${acc.badgeClass}`}
                >
                  <div className="text-xs font-extrabold leading-tight">{acc.label}</div>
                  <div className="text-[10px] opacity-80 truncate">{acc.sublabel}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
