# Arquitetura Técnica

## Objetivo

Entregar um marketplace de delivery estilo iFood para uma cidade pequena, com até 4 mil usuários ativos, baixo custo operacional e velocidade de evolução para uma equipe de 2 desenvolvedores.

## Princípios

- Monorepo simples para reduzir contexto e custo de manutenção.
- Supabase como backend gerenciado para minimizar infraestrutura.
- PWA mobile-first com resiliência offline para catálogo e carrinho.
- Isolamento rigoroso entre lojistas via RLS.
- Operação assistida por IA com servidor MCP controlado.

## Estrutura do Monorepo

```text
/
├─ apps/
│  └─ web/                 # Next.js App Router + Tailwind + UI base
├─ supabase/
│  ├─ migrations/          # SQL DDL, índices, policies e seeds opcionais
│  └─ functions/           # Edge Functions (webhooks de pagamento)
├─ mcp-server/             # Servidor MCP para IA operacional
├─ docs/                   # Arquitetura, termos e roadmap
└─ .github/workflows/      # CI/CD
```

## Módulos Funcionais

- Marketplace web: listagem de lojas, cardápio, carrinho, checkout e acompanhamento do pedido.
- Painel lojista/admin: catálogo, taxas, cupons, pedidos, entregas e faturamento.
- Núcleo de pedidos: precificação, cupons, comissão, taxa logística e status.
- Logística: taxa por bairro ou por KM, despacho para entregador próprio ou independente.
- Pagamentos: cartão, Pix com webhook e dinheiro.
- Operação IA: consultas, manutenção, diagnóstico e migrações via MCP.

## Decisões Técnicas

### Frontend

- Next.js App Router por produtividade, SSR seletivo e boa base para PWA.
- Tailwind para velocidade de implementação.
- Componentes base no padrão shadcn/ui para consistência sem lock-in.
- TanStack Query para cache do catálogo, produtos e lojas.
- Zustand com persistência local para carrinho offline.

### Backend

- Supabase Auth para consumidores, lojistas, admins e entregadores.
- Postgres com funções SQL para regras sensíveis de precificação.
- Supabase Realtime para atualização de pedidos e despacho de entregas.
- Edge Function para processar webhook de Pix e atualizar pagamento.

### Operação

- GitHub Actions para lint, typecheck e build.
- MCP com leitura e escrita para manutenção proativa, métricas e suporte à operação.

## Fluxos Críticos

### Compra

1. Usuário seleciona loja e bairro/endereço.
2. Catálogo carrega com cache e fallback offline.
3. Carrinho persiste localmente.
4. Checkout calcula subtotal, cupom, taxa de entrega e monetização.
5. Pedido nasce como `pending_payment` ou `confirmed` para dinheiro.
6. Atualizações de status chegam por Realtime.

### Monetização

- Por lojista, a plataforma configura:
  - `commission_percent`
  - ou `flat_fee_cents`
- O motor de cálculo registra no pedido:
  - valor bruto
  - desconto loja
  - desconto plataforma
  - comissão da plataforma
  - taxa logística
  - repasse ao lojista

### Cupons

- `store`: custeado pelo lojista, reduz o repasse dele.
- `platform`: custeado pela plataforma, preserva o repasse do lojista.
- Tipos:
  - `fixed`
  - `percent`

### Logística

- Modo `neighborhood`: taxa fixa por bairro.
- Modo `distance_km`: cálculo por KM com mínimo opcional.
- Entregadores:
  - `dedicated`: próprios da loja
  - `cloud`: independentes do marketplace

## Escalabilidade Esperada

- 4 mil usuários e volume regional cabem confortavelmente em Supabase com índices corretos.
- O principal gargalo tende a ser busca/listagem de pedidos e atualização em tempo real; por isso o schema prioriza índices por `store_id`, `status`, `created_at`.

## Segurança

- RLS em todas as tabelas transacionais.
- Admin acessa tudo via claim de role.
- Lojista enxerga apenas sua loja e seus pedidos.
- Consumidor acessa apenas seus dados e pedidos.
- Entregador acessa entregas atribuídas a ele.
- MCP usa service role e fica restrito ao ambiente operacional.

