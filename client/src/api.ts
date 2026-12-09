import type {
  AnnotationSeverity,
  ArtAnnotation,
  ArtHistoryItem,
  ArtMetadata,
  AuthResponse,
  ChatMessage,
  ChatThreadsResponse,
  ClientRecord,
  ClicheriaCatalogItem,
  DevOverview,
  EmailLog,
  Order,
  OrderDetailResponse,
  OrderEvent,
  OrdersListResponse,
  QuoteAttachment,
  RegisterResponse,
  Role,
  SiteSettings,
  User,
} from './types';

const TOKEN_KEY = 'implasverde_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erro HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  me: () => request<{ user: User }>('/api/auth/me'),

  updatePreferences: (payload: { theme_preference: 'light' | 'dark' }) =>
    request<{ ok: boolean; user: User }>('/api/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  uploadAvatar: (payload: { mimeType: string; dataBase64: string }) =>
    request<{ ok: boolean; user: User }>('/api/auth/avatar', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAvatar: () =>
    request<{ ok: boolean; user: User }>('/api/auth/avatar', {
      method: 'DELETE',
    }),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    company_name?: string;
    requested_role?: Role;
  }) =>
    request<RegisterResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listUsers: () => request<{ users: User[] }>('/api/users'),

  createUser: (payload: {
    name: string;
    email: string;
    password: string;
    role: Role;
    company_name: string;
  }) =>
    request<{ user: User }>('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUser: (
    id: string,
    payload: Partial<Pick<User, 'name' | 'email' | 'role' | 'company_name' | 'active'>>
  ) =>
    request<{ user: User }>(`/api/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  approveUser: (id: string, payload: { decision: 'APROVADO' | 'REJEITADO'; role?: Role }) =>
    request<{ user: User; emailLog?: EmailLog }>(`/api/users/${id}/approval`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listOrders: (params?: { status?: string; search?: string; role?: string; includeCancelled?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    if (params?.role) qs.set('role', params.role);
    if (params?.includeCancelled) qs.set('includeCancelled', 'true');
    const q = qs.toString();
    return request<OrdersListResponse>(`/api/orders${q ? `?${q}` : ''}`);
  },

  deleteOrder: (id: string) =>
    request<{ ok: boolean; deletedId: string }>(`/api/orders/${id}`, {
      method: 'DELETE',
    }),

  listClients: () => request<{ clients: ClientRecord[] }>('/api/clients'),

  createClient: (payload: {
    client_code?: string;
    name: string;
    store_name: string;
    email?: string;
    phone?: string;
  }) =>
    request<{ client: ClientRecord }>('/api/clients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteClient: (id: string) =>
    request<{ ok: boolean; deletedId: string }>(`/api/clients/${id}`, {
      method: 'DELETE',
    }),

  createOrder: (
    payload: Omit<Partial<Order>, 'attachments'> & {
      attachments?: Array<{ filename: string; mimeType: string; dataBase64: string }>;
    }
  ) =>
    request<{ order: Order }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getOrder: (id: string) => request<OrderDetailResponse>(`/api/orders/${id}`),

  transitionOrder: (id: string, payload: Record<string, unknown>) =>
    request<{ order: Order }>(`/api/orders/${id}/transition`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  uploadQuoteAttachment: (
    id: string,
    payload: { filename: string; mimeType: string; dataBase64: string }
  ) =>
    request<{ order: Order; quote_attachment: QuoteAttachment }>(`/api/orders/${id}/quote-attachment`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  uploadArtwork: (
    id: string,
    payload: { filename: string; mimeType: string; dataBase64: string; notes?: string }
  ) =>
    request<{
      order: Order;
      event: OrderEvent;
      art_metadata: ArtMetadata;
      art_history: ArtHistoryItem[];
    }>(`/api/orders/${id}/artwork`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addAnnotation: (
    id: string,
    payload: { xPercent: number; yPercent: number; comment: string; severity: AnnotationSeverity }
  ) =>
    request<{ annotation: ArtAnnotation; annotations: ArtAnnotation[] }>(
      `/api/orders/${id}/annotations`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  resolveAnnotation: (id: string, annId: string, resolved = true) =>
    request<{ annotation: ArtAnnotation; annotations: ArtAnnotation[] }>(
      `/api/orders/${id}/annotations/${annId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ resolved }),
      }
    ),

  getClientPortal: (token: string) =>
    request<{ order: Order; events: any[]; statusMeta: any }>(`/api/public/client/${token}`),

  respondClientPortal: (
    token: string,
    payload: { action: 'APPROVE' | 'REJECT'; actor_name: string; comment?: string }
  ) =>
    request<{ order: Order }>(`/api/public/client/${token}/respond`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSupplierPortal: (token: string) =>
    request<{ order: Order; events: any[]; statusMeta: any }>(`/api/public/supplier/${token}`),

  respondSupplierPortal: (token: string, payload: Record<string, unknown>) =>
    request<{ order: Order }>(`/api/public/supplier/${token}/respond`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getChatThreads: () => request<ChatThreadsResponse>('/api/chat/threads'),

  getSseTicket: () =>
    request<{ ticket: string }>('/api/chat/sse-ticket', {
      method: 'POST',
    }),

  getChatMessages: (params: { orderId?: string; peerId?: string }) => {
    const qs = new URLSearchParams();
    if (params.orderId) qs.set('orderId', params.orderId);
    if (params.peerId) qs.set('peerId', params.peerId);
    return request<{ messages: ChatMessage[]; mentionCandidates?: import('./types').ChatMentionCandidate[] }>(
      `/api/chat/messages?${qs.toString()}`,
    );
  },

  sendChatMessage: (payload: { orderId?: string; peerId?: string; text: string; mentionedUserIds?: string[] }) =>
    request<{ message: ChatMessage; emailLogs: EmailLog[] }>('/api/chat/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  pinChatThread: (payload: { orderId?: string; peerId?: string; pinned: boolean }) =>
    request<{ ok: boolean; pinned_threads: string[] }>('/api/chat/threads/pin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteChatMessages: (params: { orderId?: string; peerId?: string }) => {
    const qs = new URLSearchParams();
    if (params.orderId) qs.set('orderId', params.orderId);
    if (params.peerId) qs.set('peerId', params.peerId);
    return request<{ ok: boolean; deletedCount: number }>(`/api/chat/messages?${qs.toString()}`, {
      method: 'DELETE',
    });
  },

  getEmailNotifications: () => request<{ emails: EmailLog[] }>('/api/notifications/emails'),

  getPublicSettings: () =>
    request<{
      site_name: string;
      announcement_banner: string;
      allow_client_registration: boolean;
    }>('/api/settings/public'),

  changeUserPassword: (id: string, password: string) =>
    request<{ ok: boolean; user: User }>(`/api/users/${id}/password`, {
      method: 'PATCH',
      body: JSON.stringify({ password }),
    }),

  deleteUser: (id: string) =>
    request<{ ok: boolean; deletedId: string }>(`/api/users/${id}`, {
      method: 'DELETE',
    }),

  getDevOverview: () => request<DevOverview>('/api/dev/overview'),

  getDevSettings: () =>
    request<{
      settings: SiteSettings;
      smtp_configured: boolean;
      smtp_host: string | null;
    }>('/api/dev/settings'),

  updateDevSettings: (payload: Partial<SiteSettings>) =>
    request<{
      settings: SiteSettings;
      smtp_configured?: boolean;
      smtp_host?: string | null;
    }>('/api/dev/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  testDevEmail: (to?: string) =>
    request<{ ok: boolean; message?: string; error?: string; logEntry?: EmailLog }>(
      '/api/dev/test-email',
      {
        method: 'POST',
        body: JSON.stringify({ to }),
      }
    ),

  devSyncClicheCodes: (payload: { csvText?: string; lastCode?: string; lastSeq?: number }) =>
    request<{ ok: boolean; last_seq: number; next_code: string; found_codes: number }>(
      '/api/dev/sync-cliche-codes',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  listClicherias: () => request<{ clicherias: ClicheriaCatalogItem[] }>('/api/clicherias'),

  createClicheria: (payload: { name: string; email: string; phone?: string; notes?: string }) =>
    request<{ clicheria: ClicheriaCatalogItem; updated?: boolean }>('/api/clicherias', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteClicheria: (id: string) =>
    request<{ ok: boolean; deletedId: string }>(`/api/clicherias/${id}`, {
      method: 'DELETE',
    }),

  revokeOtherSessions: () =>
    request<{ ok: boolean; revoked: number; remaining: number }>('/api/dev/sessions/revoke-all', {
      method: 'POST',
    }),

  downloadDevBackup: async () => {
    const token = getStoredToken();
    const res = await fetch('/api/dev/backup', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `Erro HTTP ${res.status}`);
    }
    return res.blob();
  },
};

export function formatBRL(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
