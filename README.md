# PedeAi

Monorepo para um aplicativo de delivery PWA focado em cidades pequenas, com Supabase como backend e um servidor MCP para operação assistida por IA.

## Estrutura

- `apps/web`: Next.js, Tailwind e componentes estilo shadcn/ui.
- `supabase`: migrations SQL, RLS e Edge Functions.
- `mcp-server`: servidor MCP em Node.js com acesso operacional amplo.
- `docs`: arquitetura, roadmap e termos.

## Stack

- Frontend: Next.js 15, React 19, Tailwind CSS, TanStack Query, Zustand.
- Backend: Supabase Postgres, Auth, Realtime, Storage e Edge Functions.
- Operação: MCP Server, GitHub Actions e observabilidade por SQL/telemetria.

## Primeiros passos

1. Instale `pnpm`.
2. Configure as variáveis de ambiente usando `apps/web/.env.example` e `mcp-server/.env.example`.
3. Para usar pedidos reais e snapshot administrativo no app web, configure também `SUPABASE_SERVICE_ROLE_KEY` no ambiente do Next.js.
4. Rode `pnpm dev:web` para o frontend.
5. Rode `pnpm dev:mcp` para o servidor MCP.

Consulte [docs/architecture.md](C:\Users\Felipe\Carneiro\Desktop\Felipe\Codex\PedeAi\docs\architecture.md) para o desenho técnico completo.
