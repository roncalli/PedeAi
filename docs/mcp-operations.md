# MCP Operacional

## Objetivo

Permitir que agentes de IA em Cursor, Windsurf ou ambientes compatíveis executem consultas, manutenção e ajustes operacionais com acesso total via service role.

## Ferramentas Expostas

- `list_orders`: auditoria e suporte operacional.
- `upsert_fee_configuration`: manutenção de monetização e logística.
- `get_revenue_metrics`: GMV, receita da plataforma e volume.
- `run_sql_readonly`: diagnóstico por `SELECT`.
- `run_sql_mutation`: escrita assistida com bloqueios básicos.
- `create_migration_draft`: rascunho de migration para revisão humana.

## Guardrails Recomendados

- Executar o servidor MCP apenas em ambiente interno.
- Restringir credenciais `SUPABASE_SERVICE_ROLE_KEY` a operadores confiáveis.
- Registrar auditoria externa para comandos de escrita.
- Exigir revisão humana antes de aplicar migrations geradas por IA.

## Variáveis de Ambiente

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

