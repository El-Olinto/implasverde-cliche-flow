import { useEffect, useState } from 'react';
import { X, Mail, ExternalLink, RefreshCw, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { api, formatDateTime } from '../api';
import type { EmailLog } from '../types';

interface EmailNotificationsModalProps {
  onClose: () => void;
}

export function EmailNotificationsModal({ onClose }: EmailNotificationsModalProps) {
  const [emails, setEmails] = useState<EmailLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getEmailNotifications();
      setEmails(res.emails);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar avisos por e-mail.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function renderStatusBadge(status: EmailLog['status']) {
    if (status === 'enviado_smtp') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#99F90C]/30 text-[#0E3801] text-[10px] font-extrabold">
          <CheckCircle2 className="w-3 h-3" /> Enviado via SMTP
        </span>
      );
    }
    if (status === 'erro_smtp') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold">
          <AlertCircle className="w-3 h-3" /> Erro SMTP
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
        <Clock className="w-3 h-3" /> Simulado (sem SMTP)
      </span>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E3801]/50 dark:bg-black/70 backdrop-blur-xs p-0 sm:p-4">
      <div className="bg-white dark:bg-[#0F2414] rounded-none sm:rounded-3xl shadow-2xl w-full max-w-3xl h-[100dvh] sm:h-auto sm:max-h-[90dvh] flex flex-col border-0 sm:border border-[#E6E6E6] dark:border-[#1D3B24] overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-[#E6E6E6] dark:border-[#1D3B24] flex items-center justify-between bg-[#F5F5F5] dark:bg-[#08140B] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#009C3B]/10 dark:bg-[#00A63C]/20 text-[#009C3B] dark:text-[#99F90C] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] truncate">
                Avisos por E-mail
              </h2>
              <p className="text-xs text-[#4D4D4D] dark:text-[#9DB8A3] line-clamp-1">
                Notificações disparadas pelo chat (SMTP real quando configurado, ou log simulado com fallback mailto).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={load}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-[#4D4D4D] dark:text-[#F2F7F3] hover:bg-white dark:hover:bg-[#132D19] cursor-pointer"
              title="Atualizar"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-[#4D4D4D] dark:text-[#F2F7F3] hover:bg-white dark:hover:bg-[#132D19] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-3">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center text-xs text-[#4D4D4D] dark:text-[#9DB8A3]">
              Carregando avisos...
            </div>
          ) : emails.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#4D4D4D] dark:text-[#9DB8A3]">
              Nenhum aviso por e-mail registrado ainda.
            </div>
          ) : (
            emails.map((eml) => {
              const mailtoHref = `mailto:${encodeURIComponent(eml.to)}?subject=${encodeURIComponent(
                eml.subject
              )}&body=${encodeURIComponent(eml.body)}`;
              return (
                <div
                  key={eml.id}
                  className="rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] p-4 bg-[#F5F5F5]/50 dark:bg-[#08140B] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {renderStatusBadge(eml.status)}
                      {eml.order_code && (
                        <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#0F2414] border border-[#E6E6E6] dark:border-[#1D3B24] text-[10px] font-bold text-[#0E3801] dark:text-[#99F90C]">
                          {eml.order_code}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#4D4D4D] dark:text-[#9DB8A3]">
                      {formatDateTime(eml.created_at)}
                    </span>
                  </div>

                  <div className="text-xs">
                    <span className="font-bold text-[#1A1A1A] dark:text-[#F2F7F3]">Para:</span>{' '}
                    <span className="text-[#4D4D4D] dark:text-[#9DB8A3]">
                      {eml.to_name} ({eml.to})
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-[#0E3801] dark:text-[#99F90C]">
                    {eml.subject}
                  </div>
                  <pre className="text-xs text-[#1A1A1A] dark:text-[#F2F7F3] bg-white dark:bg-[#0F2414] p-3 rounded-xl border border-[#E6E6E6] dark:border-[#1D3B24] whitespace-pre-wrap font-sans">
                    {eml.body}
                  </pre>

                  {eml.error && (
                    <div className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                      Detalhe SMTP: {eml.error}
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <a
                      href={mailtoHref}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#009C3B] hover:bg-[#078735] dark:bg-[#00A63C] text-white text-[11px] font-bold"
                    >
                      <ExternalLink className="w-3 h-3" /> Abrir no Cliente de E-mail (mailto)
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
