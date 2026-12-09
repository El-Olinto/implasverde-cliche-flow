export type Role = 'COMERCIAL' | 'DESIGN' | 'CLIENTE' | 'CLICHERIA' | 'GESTOR' | 'DEV';

export type OrderStatus =
  | 'PEDIDO_RECEBIDO'
  | 'EM_CRIACAO_ARTE'
  | 'AGUARDANDO_APROVACAO_ARTE'
  | 'AJUSTE_ARTE_SOLICITADO'
  | 'ARTE_APROVADA'
  | 'AGUARDANDO_ORCAMENTO_CLICHERIA'
  | 'ORCAMENTO_RECEBIDO'
  | 'AGUARDANDO_APROVACAO_ORCAMENTO'
  | 'ORCAMENTO_RECUSADO'
  | 'ORCAMENTO_APROVADO'
  | 'EM_PRODUCAO_CLICHE'
  | 'CLICHE_ENTREGUE'
  | 'CANCELADO';

export type ActorRole = Role;

export type ApprovalStatus = 'PENDENTE' | 'APROVADO' | 'REJEITADO';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  requested_role?: Role;
  company_name: string;
  approval_status?: ApprovalStatus;
  active: boolean;
  theme_preference?: 'light' | 'dark';
  avatar_url?: string | null;
  created_at?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface RegisterResponse {
  ok: boolean;
  message: string;
  user: User;
}

export interface StatusMetaItem {
  key: OrderStatus;
  step: number;
  label: string;
  shortLabel: string;
  ownerRole: string;
  stageGroup: string;
  color: string;
  description: string;
}

export interface ArtMetadata {
  filename: string;
  savedFilename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
}

export interface ArtHistoryItem {
  version: number;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  notes?: string;
  uploaded_by: string;
  uploaded_at: string;
}

export type AnnotationSeverity = 'erro' | 'ajuste' | 'ok';

export interface ArtAnnotation {
  id: string;
  number: number;
  xPercent: number;
  yPercent: number;
  comment: string;
  severity: AnnotationSeverity;
  art_version: number;
  author_id: string;
  author_name: string;
  author_role: Role;
  resolved: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface QuoteAttachment {
  filename: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  uploaded_at: string;
}

export interface OrderAttachment {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  uploaded_at: string;
}

export interface ClientRecord {
  id: string;
  client_code: string;
  name: string;
  store_name: string;
  email: string;
  phone: string;
  created_at: string;
}

export interface Order {
  id: string;
  code: string;
  client_record_id?: string | null;
  client_code?: string;
  cliche_code?: string;
  client_name: string;
  client_store?: string;
  client_company?: string;
  client_email: string;
  client_phone: string;
  client_user_id?: string | null;
  created_by_user_id?: string | null;
  commercial_owner: string;
  bag_type: string;
  dimensions: string;
  extra_dimensions?: string[];
  material: string;
  material_color?: string;
  print_colors: string;
  print_sides?: 'FRENTE' | 'FRENTE_VERSO' | string;
  quantity: number;
  desired_deadline?: string;
  assigned_designer_id?: string | null;
  assigned_designer_name?: string;
  notes: string;
  attachments?: OrderAttachment[];
  status: OrderStatus;
  art_version: number;
  art_url: string;
  art_preview_url?: string;
  art_metadata?: ArtMetadata | null;
  art_history?: ArtHistoryItem[];
  art_annotations?: ArtAnnotation[];
  art_notes: string;
  clicheria_name: string;
  clicheria_email: string;
  quote_value_brl: number | null;
  quote_lead_time_days: number | null;
  quote_notes: string;
  quote_attachment?: QuoteAttachment | null;
  size_cliche_codes?: Array<{ size: string; cliche_code: string }>;
  request_advance_nf?: boolean;
  cliche_cost_bearer?: 'CLIENTE' | 'FABRICA' | '';
  payment_proof_attachment?: QuoteAttachment | null;
  corel_files?: Array<{
    id: string;
    size: string;
    cliche_code: string;
    original_filename: string;
    renamed_filename: string;
    url: string;
    download_url?: string;
    sizeBytes?: number;
  }>;
  delivery_tracking: string;
  client_token: string;
  supplier_token: string;
  created_at: string;
  updated_at: string;
}

export interface OrderEvent {
  id: string;
  order_id: string;
  actor_role: ActorRole;
  actor_name: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  comment: string;
  created_at: string;
}

export interface MessageDraft {
  id: string;
  targetRole: string;
  targetLabel: string;
  title: string;
  subject: string;
  body: string;
  to: string;
  phone: string;
  link: string;
  mailtoUrl: string;
  whatsappUrl: string;
}

export interface OrderDetailResponse {
  order: Order;
  events: OrderEvent[];
  drafts: MessageDraft[];
  validTransitions: StatusMetaItem[];
  statusMeta: Record<OrderStatus, StatusMetaItem>;
}

export interface OrdersListResponse {
  orders: Order[];
  counts: {
    total: number;
    byStatus: Record<string, number>;
    byOwnerRole: Record<string, number>;
  };
  statusMeta: Record<OrderStatus, StatusMetaItem>;
}

export interface ChatMessage {
  id: string;
  type: 'ORDER' | 'DIRECT';
  order_id: string | null;
  thread_key: string;
  sender_id: string;
  sender_name: string;
  sender_role: Role;
  sender_avatar_url?: string | null;
  recipient_id: string | null;
  text: string;
  read_by: string[];
  created_at: string;
}

export interface ChatMentionCandidate {
  id: string;
  name: string;
  role: Role;
  avatar_url?: string | null;
}

export interface OrderChatThread {
  thread_key?: string;
  pinned?: boolean;
  order_id: string;
  code: string;
  client_code?: string;
  cliche_code: string;
  client_name: string;
  client_store?: string;
  status: OrderStatus;
  last_message: ChatMessage | null;
  unread_count: number;
}

export interface DirectChatThread {
  thread_key?: string;
  pinned?: boolean;
  peer: User;
  last_message: ChatMessage | null;
  unread_count: number;
}

export interface ChatThreadsResponse {
  orderThreads: OrderChatThread[];
  directThreads: DirectChatThread[];
  totalUnread: number;
}

export interface EmailLog {
  id: string;
  to: string;
  to_name: string;
  subject: string;
  body: string;
  order_id: string | null;
  order_code: string | null;
  triggered_by: string | null;
  status: 'simulado_sem_smtp' | 'enviado_smtp' | 'erro_smtp' | 'ignorado_sem_destinatario';
  error: string | null;
  created_at: string;
}

export interface SmtpSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  has_password?: boolean;
  pass?: string;
  clear_password?: boolean;
  from_name: string;
  from_email: string;
  https_provider?: string;
  https_webhook_url?: string;
  https_api_key?: string;
  has_https_api_key?: boolean;
  clear_https_api_key?: boolean;
  https_secret?: string;
  has_https_secret?: boolean;
  transport_mode?: string | null;
}

export interface SiteSettings {
  site_name: string;
  announcement_banner: string;
  allow_client_registration: boolean;
  smtp_from_name: string;
  smtp?: SmtpSettings;
}

export interface ClicheriaCatalogItem {
  id: string;
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  created_at: string;
}

export interface DevOverview {
  counts: {
    orders: number;
    users: number;
    active_users: number;
    active_sessions: number;
    chat_messages: number;
    email_logs: number;
    events: number;
  };
  uptime_seconds: number;
  node_version: string;
  smtp_configured: boolean;
  smtp_host: string | null;
  smtp_from: string | null;
  version: string;
}
