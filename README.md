# Pede Ai

Pede Ai é um monorepo para uma plataforma de delivery PWA voltada a cidades pequenas, com operação enxuta, painel administrativo, autenticação, logística com entregadores e backend em Supabase.

O projeto foi desenhado para uma equipe pequena, priorizando velocidade de entrega, baixo custo operacional e clareza de manutenção.

## Visão Geral

- `apps/web`: app Next.js com marketplace, checkout, painel admin e app do courier.
- `supabase`: migrations SQL, RLS, schema, auditoria e funções de backend.
- `mcp-server`: servidor MCP em Node.js para operação assistida por IA.
- `docs`: arquitetura, banco, roadmap, termos e operação MCP.

## Stack

- Frontend: Next.js 15, React 19, Tailwind CSS, TanStack Query e Zustand.
- Backend: Supabase Auth, Postgres, Realtime, Storage e Edge Functions.
- Operação: GitHub Actions, MCP Server e trilha de auditoria persistente.

## Principais Funcionalidades

- Catálogo com cache e fallback local.
- Carrinho persistido localmente para resiliência offline.
- Checkout com cartão, Pix e dinheiro.
- Painel admin com gestão de lojas, produtos, taxas, cupons, papéis e dispatch.
- App do courier para aceitar corridas e atualizar entregas.
- Upload de imagens para loja e produto com Supabase Storage.
- Auditoria persistente para ações administrativas sensíveis.

## Estrutura do Repositório

```text
.
├─ apps/
│  └─ web/
├─ docs/
├─ mcp-server/
├─ supabase/
│  ├─ functions/
│  └─ migrations/
├─ package.json
└─ pnpm-workspace.yaml
```

## Pré-Requisitos

- Node.js 22+
- npm 10+ ou pnpm 10+
- Projeto Supabase configurado

## Variáveis de Ambiente

### Web

Copie `apps/web/.env.example` e preencha:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

Notas:

- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` são usados no browser.
- `SUPABASE_SERVICE_ROLE_KEY` é usada nas rotas server-side do Next.js para ações administrativas, upload e operação.

### MCP Server

Copie `mcp-server/.env.example` e preencha:

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

## Como Rodar Localmente

### Opção 1: npm

```bash
npm install
npm run typecheck --workspaces
npm run build --workspaces
```

Para desenvolvimento do frontend:

```bash
cd apps/web
npm run dev
```

Para desenvolvimento do MCP:

```bash
cd mcp-server
npm run dev
```

### Opção 2: pnpm

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm dev:web
pnpm dev:mcp
```

## Fluxo Inicial de Setup

1. Configure o projeto Supabase e aplique as migrations em `supabase/migrations`.
2. Preencha os arquivos de ambiente.
3. Rode o app web.
4. Crie o primeiro usuário pelo fluxo `/login`.
5. O primeiro perfil bootstrapado vira `admin` automaticamente.
6. Acesse `/admin` para promover outros usuários a `merchant`, `courier` ou `admin`.

## Rotas Importantes

- `/`: marketplace
- `/checkout`: checkout e acompanhamento de pedido
- `/login`: autenticação
- `/admin`: painel administrativo
- `/admin/media`: gestão de imagens
- `/courier`: app do entregador

## Banco de Dados e Segurança

O schema cobre:

- perfis
- lojas
- produtos
- cupons
- pedidos
- entregas
- configurações de taxa
- auditoria administrativa

O acesso é protegido por Row Level Security no Supabase, com isolamento entre consumidor, lojista, admin e courier.

## Storage

O projeto usa o bucket público `merchant-assets` para imagens de loja e produto.

Arquivos relacionados:

- `supabase/migrations/202603260001_storage_and_audit.sql`
- `apps/web/src/app/api/admin/uploads/route.ts`
- `apps/web/src/app/admin/media/page.tsx`

## Auditoria

Ações administrativas sensíveis geram eventos persistidos em `admin_audit_logs`, incluindo:

- mudança de papel de usuário
- cancelamento e alteração de status de pedido
- atribuição de courier
- mudanças relevantes em cupons e produtos

## CI/CD

Workflows disponíveis:

- `.github/workflows/ci.yml`
- `.github/workflows/deploy-web.yml`

O pipeline valida typecheck e build do monorepo.

## Documentação

- [Arquitetura](docs/architecture.md)
- [Banco de Dados](docs/database.md)
- [Roadmap](docs/roadmap.md)
- [Termos para Lojistas](docs/merchant-terms.md)
- [Operação MCP](docs/mcp-operations.md)

## Estado Atual

Já implementado:

- autenticação com Supabase Auth
- catálogo e checkout
- painel admin operacional
- app do courier
- uploads com Storage
- auditoria persistente
- Realtime para pedidos e entregas

Próximos incrementos naturais:

- visualização da trilha de auditoria no admin
- mapa e geolocalização em tempo real do courier
- compressão/crop de imagem antes do upload
- integração com gateway real de cartão e Pix

