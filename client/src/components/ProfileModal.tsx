import { useEffect, useRef, useState } from 'react';
import { X, Camera, Sun, Moon, LogOut, Trash2, Check, Building2, Mail, Shield } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { Role } from '../types';

interface ProfileModalProps {
  onClose: () => void;
}

const ROLE_LABELS: Record<Role, string> = {
  COMERCIAL: 'Comercial',
  DESIGN: 'Design',
  CLIENTE: 'Cliente',
  CLICHERIA: 'Clicheria',
  GESTOR: 'Gestor / Admin',
  DEV: 'DEV + DESIGN',
};

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

export function getUserInitials(name?: string | null): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileModal({ onClose }: ProfileModalProps) {
  const { user, logout, updateUser } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [stagedDataUrl, setStagedDataUrl] = useState<string | null>(null);
  const [stagedMime, setStagedMime] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!user) return null;

  const displayAvatar = stagedDataUrl || user.avatar_url || null;

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    setError('');
    setSuccess('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const mime = file.type.toLowerCase();
    if (!ALLOWED_TYPES.includes(mime)) {
      setError('Formato inválido. Selecione uma imagem PNG, JPG ou WebP.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError('A imagem excede o limite de 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setStagedDataUrl(reader.result);
        setStagedMime(mime);
      }
    };
    reader.onerror = () => {
      setError('Não foi possível ler o arquivo selecionado.');
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveAvatar() {
    if (!stagedDataUrl || !stagedMime) return;
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const res = await api.uploadAvatar({
        mimeType: stagedMime,
        dataBase64: stagedDataUrl,
      });
      updateUser(res.user);
      setStagedDataUrl(null);
      setStagedMime('');
      setSuccess('Foto de perfil atualizada!');
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar foto de perfil.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveAvatar() {
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const res = await api.deleteAvatar();
      updateUser(res.user);
      setStagedDataUrl(null);
      setStagedMime('');
      setSuccess('Foto de perfil removida.');
    } catch (err: any) {
      setError(err.message || 'Erro ao remover foto de perfil.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E3801]/60 dark:bg-black/75 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#0F2414] rounded-3xl shadow-2xl w-full max-w-md border border-[#E6E6E6] dark:border-[#1D3B24] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E6E6E6] dark:border-[#1D3B24] bg-[#F5F5F5] dark:bg-[#08140B]">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C]" />
            <h2 className="text-sm font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3] tracking-tight">
              Meu Perfil
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-full text-[#4D4D4D] dark:text-[#A7C4AE] hover:bg-black/5 dark:hover:bg-[#142E19] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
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

          {/* Avatar + Identity */}
          <div className="flex flex-col items-center text-center gap-3">
            <div className="relative">
              {displayAvatar ? (
                <img
                  src={displayAvatar}
                  alt={user.name}
                  className="w-24 h-24 rounded-full object-cover border-2 border-[#009C3B] dark:border-[#99F90C] shadow-md bg-[#F5F5F5] dark:bg-[#08140B]"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#009C3B] to-[#0E3801] dark:from-[#00A63C] dark:to-[#142E19] text-white flex items-center justify-center text-2xl font-extrabold border-2 border-[#99F90C] shadow-md">
                  {getUserInitials(user.name)}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={saving}
                aria-label="Alterar Foto de Perfil"
                title="Alterar Foto de Perfil"
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#99F90C] hover:bg-[#8be30b] text-[#0E3801] flex items-center justify-center shadow-md border-2 border-white dark:border-[#0F2414] cursor-pointer transition-transform hover:scale-105 disabled:opacity-60"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h3 className="text-base font-extrabold text-[#1A1A1A] dark:text-[#F2F7F3]">
                {user.name}
              </h3>
              <div className="mt-1 inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#99F90C] text-[#0E3801] text-[10px] font-extrabold uppercase tracking-wider">
                {ROLE_LABELS[user.role]}
              </div>
            </div>
          </div>

          {/* Photo Picker / Preview Controls */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileSelected}
            className="hidden"
          />

          {stagedDataUrl ? (
            <div className="flex items-center justify-center gap-2 bg-[#F5F5F5] dark:bg-[#142E19] p-3 rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24]">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveAvatar}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#009C3B] dark:bg-[#00A63C] hover:bg-[#078735] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5" />
                {saving ? 'Salvando...' : 'Salvar Foto'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setStagedDataUrl(null);
                  setStagedMime('');
                }}
                className="px-4 py-2 rounded-full border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#08140B] text-xs font-bold text-[#4D4D4D] dark:text-[#A7C4AE] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#009C3B] dark:border-[#00A63C] text-[#009C3B] dark:text-[#99F90C] hover:bg-[#009C3B]/10 dark:hover:bg-[#142E19] text-xs font-bold cursor-pointer transition-colors disabled:opacity-60"
              >
                <Camera className="w-3.5 h-3.5" />
                Alterar Foto de Perfil
              </button>
              {user.avatar_url && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remover
                </button>
              )}
            </div>
          )}

          <p className="text-[11px] text-center text-[#4D4D4D] dark:text-[#A7C4AE]">
            PNG, JPG ou WebP até 2 MB.
          </p>

          {/* Info Card */}
          <div className="bg-[#F5F5F5] dark:bg-[#08140B] rounded-2xl p-3.5 border border-[#E6E6E6] dark:border-[#1D3B24] space-y-2 text-xs">
            <div className="flex items-center gap-2.5 text-[#1A1A1A] dark:text-[#F2F7F3]">
              <Mail className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C] shrink-0" />
              <span className="truncate font-medium">{user.email}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#4D4D4D] dark:text-[#A7C4AE]">
              <Building2 className="w-4 h-4 text-[#009C3B] dark:text-[#99F90C] shrink-0" />
              <span className="truncate">{user.company_name || 'Implasverde'}</span>
            </div>
          </div>

          {/* Actions: Theme + Logout */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl border border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#142E19] text-[#1A1A1A] dark:text-[#F2F7F3] hover:bg-[#F5F5F5] dark:hover:bg-[#1a3a21] text-xs font-bold cursor-pointer transition-colors"
            >
              {isDark ? (
                <>
                  <Sun className="w-4 h-4 text-[#99F90C]" /> Tema Claro
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[#009C3B]" /> Tema Escuro
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                logout();
              }}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-xs font-bold cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" /> Sair
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
