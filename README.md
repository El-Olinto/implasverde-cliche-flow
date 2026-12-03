# Implasverde Clichê Flow v4

Plataforma completa de gestão do fluxo de **artes de sacolas personalizadas**, **aprovação de clientes**, **cotações** e **produção de clichês** para a **Implasverde Indústria de Plástico Baixa Verde**.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/El-Olinto/implasverde-cliche-flow)

---

## Principais Funcionalidades

- **Pipeline Kanban & Tabela em 12 Etapas**: rastreabilidade ponta a ponta, do cadastro comercial à entrega do clichê.
- **Inspetor de Arte com Anotações por Pino (v3.1+)**: upload real de artes (PNG, JPG, WebP, SVG), histórico de versões, zoom/pan e marcação de pontos de ajuste diretamente na imagem.
- **Portais Públicos com Token Único**:
  - **Portal do Cliente** (`/aprovacao/:token`): visualização da arte/orçamento e aprovação ou solicitação de ajuste sem necessidade de senha.
  - **Portal da Clicheria** (`/fornecedor/:token`): envio de orçamento (valor e prazo) e confirmação de entrega.
- **Chat Interno + Notificações por E-mail**: conversas por pedido e mensagens diretas entre equipe interna, clientes e clicherias, com disparo SMTP real ou log simulado.
- **Painel de Controle DEV (`DEV + DESIGN`)**: super-admin com gestão completa de usuários e senhas, configurações globais do site (nome, banner de aviso, auto-cadastro), métricas do sistema, encerramento de sessões e download de backup JSON.

---

## Controle de Acesso Baseado em Papéis (RBAC)

| Papel | Descrição | Permissões Principais |
| :--- | :--- | :--- |
| **`DEV`** | Desenvolvedor + Designer (Super Admin) | Herda **todas** as permissões de `DESIGN` (upload de arte, anotações, envio ao cliente, cotação/recebimento de clichê, pedidos e chats) + **Painel Dev** (trocar senha de qualquer usuário, excluir contas, editar configurações do site, backup JSON e revogar sessões). |
| **`GESTOR`** | Diretoria / Administração | Visão global do pipeline, KPIs financeiros, criação de pedidos, ações de workflow e gestão de usuários (exceto contas `DEV`). |
| **`DESIGN`** | Design & Marketing | Assumir pedidos, fazer upload de artes, resolver/reabrir anotações, enviar para aprovação, solicitar orçamentos e confirmar entrega de clichês. |
| **`COMERCIAL`** | Equipe Comercial | Cadastrar novos pedidos, acompanhar aprovações, encaminhar orçamentos ao cliente e usar o chat interno. |
| **`CLIENTE`** | Cliente Final | Visualizar apenas os pedidos da sua empresa, aprovar/rejeitar artes e orçamentos e conversar com a equipe Implasverde. |
| **`CLICHERIA`** | Fornecedor de Clichê | Visualizar apenas pedidos em etapa de cotação/produção, enviar orçamentos e registrar entrega. |

---

## Logins de Demonstração

Todas as contas demo utilizam a senha padrão: **`implas123`**

| Papel | Nome | E-mail |
| :--- | :--- | :--- |
| **`DEV`** (`Dev + Design`) | Fabricio Olinto | `fabricioguilherme445@gmail.com` |
| **`GESTOR`** | Diretoria Implasverde | `gestor@implasverde.ind.br` |
| **`COMERCIAL`** | Mariana Silva | `comercial@implasverde.ind.br` |
| **`CLIENTE`** (Verde Vale) | João Mendes | `compras@verdevale.com.br` |
| **`CLIENTE`** (Pão Dourado) | Carla Souza | `contato@paodourado.com.br` |
| **`CLICHERIA`** | Carlos Lima | `orcamentos@clicheriapaulista.com.br` |

---

## Execução Local

### Pré-requisitos
- **Node.js 20+** (recomendado Node 22 LTS)
- **npm 10+**

### Passo a passo

```bash
# 1. Instalar dependências da API e do cliente React
npm install
npm --prefix client install

# 2. Iniciar em modo desenvolvimento (API na porta 3001 + Vite na porta 5173)
npm run dev
```

Para gerar o build de produção e rodar tudo em um único servidor:

```bash
npm run build
npm start
```

A aplicação ficará disponível em `http://localhost:3001`.

---

## Variáveis de Ambiente

Copie `.env.example` para `.env` caso queira customizar:

| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `PORT` | `3001` | Porta HTTP do servidor Express |
| `NODE_ENV` | `production` | Ambiente de execução (`development` ou `production`) |
| `SMTP_HOST` | — | Servidor SMTP para envio real de e-mails |
| `SMTP_PORT` | `587` | Porta SMTP (`587` STARTTLS ou `465` SSL) |
| `SMTP_SECURE` | `false` | `true` para SSL direto (porta 465) |
| `SMTP_USER` | — | Usuário de autenticação SMTP |
| `SMTP_PASS` | — | Senha ou App Password SMTP |
| `SMTP_FROM` | — | Endereço de e-mail remetente |

---

## Deploy em Produção

### 1. Deploy com 1 Clique no Render

Clique no botão abaixo ou acesse o link do Blueprint (`render.yaml` já configurado):

👉 **[Deploy no Render em 1 Clique](https://render.com/deploy?repo=https://github.com/El-Olinto/implasverde-cliche-flow)**

### 2. Deploy com Docker

```bash
docker build -t implasverde-cliche-flow .
docker run -d -p 3001:3001 --name implasverde-flow implasverde-cliche-flow
```

### 3. StackBlitz / Ambientes Cloud

Basta abrir o repositório no StackBlitz e executar:

```bash
npm install && npm --prefix client install && npm run dev
```
