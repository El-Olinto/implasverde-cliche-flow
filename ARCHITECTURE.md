# Arquitetura e Plano de Execução — Implasverde Clichê Flow (v2)

## 1. Visão Geral e Objetivo

O **Implasverde Clichê Flow v2** evolui o sistema para uma **plataforma web protegida por login e controle de acesso baseado em papéis (RBAC)**, com identidade visual oficial da **Implasverde** (`https://implasverde.ind.br/`).

Cada participante do fluxo acessa um ambiente dedicado às suas responsabilidades, eliminando trocas manuais de e-mail e garantindo isolamento de dados entre clientes e fornecedores:

- **Comercial** (`COMERCIAL`): cadastra novos pedidos, acompanha aprovações e gerencia a comunicação com o cliente.
- **Design / Marketing** (`DESIGN`): cria/envia versões da arte, encaminha para aprovação do cliente, solicita orçamento à clicheria, envia orçamento ao cliente, emite ordem de produção e confirma o recebimento do clichê.
- **Cliente** (`CLIENTE`): faz login para visualizar **exclusivamente os seus próprios pedidos**, aprovar ou solicitar ajustes na arte e aprovar ou recusar o orçamento do clichê.
- **Clicheria** (`CLICHERIA`): fornecedor faz login para visualizar **apenas solicitações de orçamento e ordens de clichê**, informar valor/prazo e marcar o clichê como entregue.
- **Gestor / Admin** (`GESTOR`): visão gerencial completa do pipeline, KPIs consolidados, trilha de auditoria e gestão de usuários/equipe.

---

## 2. Papéis de Usuário (RBAC) e Matriz de Permissões

### 2.1 Papéis Disponíveis

| Papel (`role`) | Descrição | Visibilidade de Pedidos (`GET /api/orders`) |
| :--- | :--- | :--- |
| `COMERCIAL` | Equipe Comercial Implasverde | Todos os pedidos da empresa |
| `DESIGN` | Equipe de Design / Marketing | Todos os pedidos da empresa |
| `CLIENTE` | Cliente final (conta vinculada à empresa) | **Somente pedidos vinculados ao seu usuário** (`client_user_id === user.id` ou `client_email === user.email`) |
| `CLICHERIA` | Fornecedor de clichês | **Somente pedidos em etapa de cotação/produção/entrega** (`AGUARDANDO_ORCAMENTO_CLICHERIA`, `ORCAMENTO_RECEBIDO`, `AGUARDANDO_APROVACAO_ORCAMENTO`, `ORCAMENTO_RECUSADO`, `ORCAMENTO_APROVADO`, `EM_PRODUCAO_CLICHE`, `CLICHE_ENTREGUE`) |
| `GESTOR` | Gestor / Administrador | Todos os pedidos + KPIs gerenciais + Gestão de Usuários (`/api/users`) |

### 2.2 Matriz de Permissões por Ação

| Ação / Recurso | `COMERCIAL` | `DESIGN` | `CLIENTE` | `CLICHERIA` | `GESTOR` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Login / Logout / Perfil (`/api/auth/*`) | Sim | Sim | Sim | Sim | Sim |
| Criar Pedido (`POST /api/orders`) | **Sim** | Não | Não | Não | **Sim** |
| Ver Detalhe (`GET /api/orders/:id`) | Todos | Todos | **Apenas seus** | **Apenas etapas de clichê** | Todos |
| Gerar Rascunhos (E-mail / WhatsApp) | Sim | Sim | Não | Não | Sim |
| Gerenciar Usuários (`GET/POST/PATCH /api/users`) | Não | Não | Não | Não | **Sim** |

### 2.3 Matriz de Transições de Estado Permitidas por Papel (`PATCH /api/orders/:id/transition`)

Qualquer tentativa de transição por um papel não autorizado retorna **`403 Forbidden`**. Requisições sem autenticação válida retornam **`401 Unauthorized`**.

| Estado Atual | Próximo Estado | Papéis Autorizados | Regra / Campos Obrigatórios |
| :--- | :--- | :--- | :--- |
| `PEDIDO_RECEBIDO` | `EM_CRIACAO_ARTE` | `DESIGN`, `GESTOR` | Design assume o pedido |
| `EM_CRIACAO_ARTE` | `AGUARDANDO_APROVACAO_ARTE` | `DESIGN`, `GESTOR` | Exige `art_url`; opcional `art_notes` |
| `AGUARDANDO_APROVACAO_ARTE` | `ARTE_APROVADA` | `CLIENTE` (dono do pedido), `GESTOR` | Aprovação formal da arte |
| `AGUARDANDO_APROVACAO_ARTE` | `AJUSTE_ARTE_SOLICITADO` | `CLIENTE` (dono do pedido), `GESTOR` | Exige `comment` descrevendo o ajuste |
| `AJUSTE_ARTE_SOLICITADO` | `EM_CRIACAO_ARTE` | `DESIGN`, `GESTOR` | Incrementa `art_version` (`v1` → `v2`) |
| `ARTE_APROVADA` | `AGUARDANDO_ORCAMENTO_CLICHERIA` | `DESIGN`, `GESTOR` | Exige `clicheria_name`; opcional `clicheria_email` |
| `AGUARDANDO_ORCAMENTO_CLICHERIA` | `ORCAMENTO_RECEBIDO` | `CLICHERIA`, `DESIGN`, `GESTOR` | Exige `quote_value_brl > 0` e `quote_lead_time_days > 0` |
| `ORCAMENTO_RECEBIDO` | `AGUARDANDO_APROVACAO_ORCAMENTO` | `DESIGN`, `COMERCIAL`, `GESTOR` | Encaminha orçamento ao cliente |
| `AGUARDANDO_APROVACAO_ORCAMENTO` | `ORCAMENTO_APROVADO` | `CLIENTE` (dono do pedido), `GESTOR` | Aprovação financeira do clichê |
| `AGUARDANDO_APROVACAO_ORCAMENTO` | `ORCAMENTO_RECUSADO` | `CLIENTE` (dono do pedido), `GESTOR` | Exige `comment` com motivo da recusa |
| `ORCAMENTO_RECUSADO` | `AGUARDANDO_ORCAMENTO_CLICHERIA` | `DESIGN`, `GESTOR` | Re-cotação com clicheria |
| `ORCAMENTO_APROVADO` | `EM_PRODUCAO_CLICHE` | `DESIGN`, `GESTOR` | Emissão da ordem final de produção |
| `EM_PRODUCAO_CLICHE` | `CLICHE_ENTREGUE` | `CLICHERIA`, `DESIGN`, `GESTOR` | Opcional `delivery_tracking`; confirma entrega/recebimento |
| Qualquer (exceto `CLICHE_ENTREGUE`, `CANCELADO`) | `CANCELADO` | `COMERCIAL`, `DESIGN`, `GESTOR` | Exige `comment` com motivo |

> **Observação sobre Actor na v2**: Nas rotas autenticadas (`POST /api/orders`, `PATCH /api/orders/:id/transition`), o backend **sempre deriva `actor_role` e `actor_name` do usuário autenticado** (`req.user`), nunca confiando em valores enviados livremente pelo cliente.

---

## 3. Máquina de Estados (Workflow States)

```text
[1. PEDIDO_RECEBIDO]
        │ (Design assume)
        ▼
[2. EM_CRIACAO_ARTE] ◄─────────────────────────┐
        │ (Design envia arte para aprovação)    │
        ▼                                       │ (Cliente pede ajuste:
[3. AGUARDANDO_APROVACAO_ARTE]                  │  Design incrementa v1 -> v2)
        │                                       │
        ├──► [AJUSTE_ARTE_SOLICITADO] ──────────┘
        │ (Cliente aprova arte)
        ▼
[4. ARTE_APROVADA]
        │ (Design solicita orçamento à Clicheria)
        ▼
[5. AGUARDANDO_ORCAMENTO_CLICHERIA] ◄───────────┐
        │ (Clicheria informa valor e prazo)     │ (Cliente recusa /
        ▼                                       │  re-cotação)
[6. ORCAMENTO_RECEBIDO]                         │
        │ (Design/Comercial envia ao Cliente)   │
        ▼                                       │
[7. AGUARDANDO_APROVACAO_ORCAMENTO] ────────────┘ (ORCAMENTO_RECUSADO)
        │ (Cliente aprova orçamento)
        ▼
[8. ORCAMENTO_APROVADO]
        │ (Design emite ordem de produção)
        ▼
[9. EM_PRODUCAO_CLICHE]
        │ (Clicheria entrega / Design confirma recebimento)
        ▼
[10. CLICHE_ENTREGUE] (Fim)
```

---

## 4. Modelo de Dados (Data Model — `server/data/db.json`)

### 4.1 Entidade `users`
```json
{
  "id": "usr_comercial_1",
  "name": "Mariana Silva",
  "email": "comercial@implasverde.ind.br",
  "password_hash": "<salt>:<scrypt_hex>",
  "role": "COMERCIAL",
  "company_name": "Implasverde",
  "active": true,
  "created_at": "2026-12-03T09:00:00Z"
}
```

### 4.2 Entidade `sessions`
```json
{
  "token": "tok_<random_hex>",
  "user_id": "usr_comercial_1",
  "created_at": "2026-12-03T09:00:00Z",
  "expires_at": "2026-12-10T09:00:00Z"
}
```

### 4.3 Entidade `orders` (atualizada com vínculo de cliente)
Mantém todos os campos da v1 (`id`, `code`, `cliche_code`, `client_name`, `client_email`, `client_phone`, `commercial_owner`, `bag_type`, `dimensions`, `material`, `print_colors`, `quantity`, `notes`, `status`, `art_version`, `art_url`, `art_notes`, `clicheria_name`, `clicheria_email`, `quote_value_brl`, `quote_lead_time_days`, `quote_notes`, `delivery_tracking`, `client_token`, `supplier_token`, `created_at`, `updated_at`), adicionando:
- `client_user_id`: string | null — ID do usuário `CLIENTE` dono do pedido (garante isolamento estrito no RBAC).
- `created_by_user_id`: string | null — ID do usuário que criou o pedido.

> **Padrão real da Implasverde**:
> - `cliche_code`: padrão `IMP0001-<N>` (ex.: `IMP0001-452`).
> - Dimensões padrão da fábrica: `30x40`, `38x48`, `40x50`, `50x60`, `56x80`, `60x70`, `80x90`, `100x60`.

### 4.4 Contas Demo Pré-Cadastradas (Seed)

Para facilitar demonstração, testes automatizados e validação de isolamento:

| Papel | E-mail | Senha | Nome / Empresa |
| :--- | :--- | :--- | :--- |
| `COMERCIAL` | `comercial@implasverde.ind.br` | `implas123` | Mariana Silva (Implasverde) |
| `DESIGN` | `design@implasverde.ind.br` | `implas123` | Fabricio Olinto (Implasverde) |
| `CLIENTE` (1) | `compras@verdevale.com.br` | `implas123` | João Mendes (Supermercado Verde Vale) — dono de `IMP-2026-001` e `IMP-2026-003` |
| `CLIENTE` (2) | `contato@paodourado.com.br` | `implas123` | Carla Souza (Padaria Pão Dourado) — dona de `IMP-2026-002` |
| `CLICHERIA` | `orcamentos@clicheriapaulista.com.br` | `implas123` | Carlos Lima (Clicheria Paulista) |
| `GESTOR` | `gestor@implasverde.ind.br` | `implas123` | Diretoria Implasverde (Implasverde) |

---

## 5. Contratos de API (v2)

### 5.1 Autenticação (`/api/auth`)
- `POST /api/auth/login`
  - **Body**: `{ "email": string, "password": string }`
  - **200 OK**: `{ "token": string, "user": { id, name, email, role, company_name } }`
  - **401 Unauthorized**: Credenciais inválidas ou usuário inativo.
- `POST /api/auth/logout` *(requer `Authorization: Bearer <token>`)*
  - Remove a sessão ativa no servidor. Retorna `{ "ok": true }`.
- `GET /api/auth/me` *(requer `Authorization: Bearer <token>`)*
  - **200 OK**: `{ "user": { id, name, email, role, company_name } }`
  - **401 Unauthorized**: Token ausente, inválido ou expirado.

### 5.2 Gestão de Usuários (`/api/users`) — Exclusivo `GESTOR`
- `GET /api/users` — Lista todos os usuários (sem `password_hash`). Retorna `403` para outros papéis.
- `POST /api/users` — Cria novo usuário (`name`, `email`, `password`, `role`, `company_name`). Retorna `201`.
- `PATCH /api/users/:id` — Atualiza `active`, `role`, `name` ou `company_name`.

### 5.3 Pedidos (`/api/orders`) — Protegido por Login + RBAC
Todas as rotas abaixo exigem `Authorization: Bearer <token>` (retornam **`401`** se não autenticado):
- `GET /api/orders` — Aplica filtro automático pelo papel do usuário logado (`CLIENTE` vê apenas os seus; `CLICHERIA` vê apenas etapas de orçamento/produção/entrega) + filtros `?status=`, `?search=`, `?role=` e contadores recalculados sobre os pedidos visíveis ao usuário.
- `POST /api/orders` — Permitido apenas para `COMERCIAL` e `GESTOR` (`403` para demais). Se `client_email` corresponder a um usuário `CLIENTE` existente (ou se `client_user_id` for informado), vincula automaticamente `client_user_id`.
- `GET /api/orders/:id` — Verifica permissão de leitura (`403` se `CLIENTE` tentar acessar pedido de outro cliente ou `CLICHERIA` tentar acessar pedido ainda em criação de arte). Retorna `order`, `events`, `drafts` (apenas para papéis internos), `validTransitions` (filtradas pelo papel atual) e `statusMeta`.
- `PATCH /api/orders/:id/transition` — Valida máquina de estados **e** permissão do papel do usuário logado (`403` se o papel não puder executar aquela transição ou não for dono do pedido no caso de `CLIENTE`).

### 5.4 Rotas Públicas Mantidas
- `GET /api/health` — Healthcheck público.
- `GET /api/assets/:name` — SVGs de preview de arte.
- `GET/POST /api/public/client/:token` e `/api/public/supplier/:token` — Mantidos opcionalmente para compatibilidade com links diretos, enquanto o fluxo principal da v2 é 100% autenticado via `/login`.

---

## 6. Identidade Visual Oficial — Implasverde Design System

Baseado no site oficial da Implasverde (`https://implasverde.ind.br/`):

### 6.1 Paleta de Cores (Tokens CSS / Tailwind)
- **Primary Green**: `#009C3B` / `#00A63C` (hover: `#078735`)
- **Dark Forest Green**: `#0E3801` / `#064C26`
- **Hero / Painel Gradiente**: `linear-gradient(270deg, #009C3B 0%, #064C26 100%)`
- **Neon Lime Accent**: `#99F90C` (com texto `#0E3801` para alto contraste em badges e CTAs secundários)
- **Superfícies**: `#FFFFFF` (cards), `#F5F5F5` (background geral)
- **Bordas**: `#E6E6E6`
- **Tipografia / Texto**: `#1A1A1A` (principal), `#4D4D4D` (secundário)

### 6.2 Tipografia e Formas
- **Fonte**: Google Fonts `"Montserrat"` (pesos `400`, `600`, `700`, `800`) aplicada globalmente no `client/index.html` e `index.css`.
- **Botões**: Estilo pílula (`rounded-full`) com transições suaves.
- **Cards**: Brancos limpos (`bg-white border border-[#E6E6E6] rounded-2xl` / `rounded-3xl`) com sombras sutis.
- **Emblema SVG Implasverde** (`ImplasverdeLogo.tsx`):
  - Ícone geométrico em U formado por duas gotas/folhas estilizadas em `#009C3B` e `#99F90C` (ou branco no painel escuro)
  - Wordmark em caixa baixa e itálico: `"implasverde"` (Montserrat 800 italic)
  - Subtítulo em caixa alta espaçada: `"INDÚSTRIA DE PLÁSTICO BAIXA VERDE"`

---

## 7. Experiência de Login e Workspaces por Papel (Frontend)

### 7.1 Tela de Login (`/login`)
- **Layout Split (2 colunas em desktop, empilhado em mobile)**:
  - **Painel Esquerdo (Marca)**: Fundo com gradiente oficial `linear-gradient(270deg, #009C3B 0%, #064C26 100%)`, logo SVG Implasverde em destaque, título de valor do sistema e resumo dos 5 perfis integrados.
  - **Painel Direito (Acesso)**: Card branco (`rounded-3xl`) com formulário de **E-mail e Senha** + seção **"Acesso Rápido Demo (1 clique)"** com botões pílula para cada papel (`Comercial`, `Design`, `Cliente 1 — Verde Vale`, `Cliente 2 — Pão Dourado`, `Clicheria`, `Gestor/Admin`), preenchendo e autenticando imediatamente via `/api/auth/login`.

### 7.2 Workspaces Dedicados Pós-Login
Após o login, o usuário é direcionado ao painel principal (`/`), que adapta cabeçalho, KPIs, lista de pedidos e ações permitidas conforme `user.role`:
- **Cabeçalho**: Logo Implasverde, nome do usuário, **pill com o papel ativo** (ex.: `COMERCIAL`, `DESIGN`, `CLIENTE`, `CLICHERIA`, `GESTOR`) e botão **Sair (Logout)**.
- **Comercial**: KPIs de pedidos em andamento, aguardando cliente e concluídos + botão **"+ Novo Pedido"** + visualização de rascunhos de E-mail/WhatsApp.
- **Design**: Fila de criação/ajustes de arte, solicitação de cotação à clicheria, emissão de ordem de produção e confirmação de entrega.
- **Cliente**: Visão limpa **"Meus Pedidos"** exibindo **somente os pedidos da sua empresa**, com destaque para pendências de **Aprovar / Solicitar Ajuste de Arte** e **Aprovar / Recusar Orçamento**.
- **Clicheria**: Visão **"Cotações e Ordens de Clichê"** exibindo **somente pedidos em cotação/produção/entrega**, com ação direta para **Enviar Orçamento (R$ e prazo)** e **Marcar Clichê Entregue**.
- **Gestor / Admin**: Visão executiva completa com **KPIs gerais** (total, em aprovação, em produção, entregues, valor médio de clichê), **aba/painel de Gestão de Usuários** (`/api/users`) e acesso total à trilha de auditoria.

---

## 8. Estrutura de Arquivos Alvo (v2)

```text
implasverde-cliche-flow/
├── ARCHITECTURE.md                 # Esta especificação (v2)
├── package.json
├── server/
│   ├── index.js                    # Middleware auth, /api/auth/*, /api/users, RBAC em /api/orders*
│   ├── auth.js                     # Hash de senha (scrypt), criação/validação de tokens e RBAC helpers
│   ├── store.js                    # Persistência atômica (users, sessions, orders, events) + seed v2
│   ├── workflow.js                 # Máquina de estados, permissões de transição por papel e drafts
│   └── data/
│       └── db.json
└── client/
    ├── index.html                  # Google Fonts Montserrat (400, 600, 700, 800)
    └── src/
        ├── index.css               # Tokens Implasverde + font-family Montserrat
        ├── types.ts                # User, AuthResponse, Order, OrderEvent, Role
        ├── context/AuthContext.tsx # Estado global de autenticação, token em localStorage, login/logout
        ├── components/
        │   ├── ImplasverdeLogo.tsx # Emblema SVG oficial (gotas/folhas + wordmark + subtítulo)
        │   ├── PipelineBoard.tsx   # Adaptado por papel
        │   ├── NewOrderModal.tsx   # Visível apenas para Comercial / Gestor
        │   ├── OrderDetailModal.tsx# Ações filtradas por papel + timeline + drafts
        │   ├── UsersModal.tsx      # Gestão de usuários para Gestor
        │   └── BagArtPreview.tsx
        └── pages/
            ├── LoginPage.tsx       # Split layout + form + botões demo 1-clique
            ├── DashboardPage.tsx   # Workspace dinâmico por papel + header com badge e logout
            ├── ClientPortalPage.tsx
            └── SupplierPortalPage.tsx
```
