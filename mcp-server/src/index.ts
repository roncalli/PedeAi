import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  feeUpdateSchema,
  getRevenueMetrics,
  listOrders,
  listOrdersSchema,
  metricsSchema,
  upsertFeeConfiguration,
} from "./tools/database.js";
import {
  createMigrationFile,
  migrationSchema,
  runSqlMutation,
  sqlMutationSchema,
} from "./tools/maintenance.js";

const server = new McpServer({
  name: "pedeai-ops",
  version: "0.1.0",
});

server.tool(
  "list_orders",
  "Lista pedidos para auditoria operacional e suporte.",
  listOrdersSchema.shape,
  async (input) => ({
    content: [{ type: "text", text: JSON.stringify(await listOrders(input), null, 2) }],
  }),
);

server.tool(
  "upsert_fee_configuration",
  "Cria ou atualiza a configuração de monetização e logística da loja.",
  feeUpdateSchema.shape,
  async (input) => ({
    content: [{ type: "text", text: JSON.stringify(await upsertFeeConfiguration(input), null, 2) }],
  }),
);

server.tool(
  "get_revenue_metrics",
  "Retorna GMV, receita de plataforma e volume de pedidos para análise financeira.",
  metricsSchema.shape,
  async (input) => ({
    content: [{ type: "text", text: JSON.stringify(await getRevenueMetrics(input), null, 2) }],
  }),
);

server.tool(
  "run_sql_readonly",
  "Executa consultas SQL de leitura para diagnóstico operacional.",
  { sql: z.string() },
  async ({ sql }) => {
    if (!sql.trim().toLowerCase().startsWith("select")) {
      throw new Error("Only SELECT statements are allowed in readonly mode.");
    }

    const result = await (await import("./supabase.js")).supabaseAdmin.rpc("execute_sql", { sql_query: sql });
    return {
      content: [{ type: "text", text: JSON.stringify(result.data ?? result.error, null, 2) }],
    };
  },
);

server.tool(
  "run_sql_mutation",
  "Executa SQL de escrita para manutenção assistida, com bloqueios básicos para comandos destrutivos graves.",
  sqlMutationSchema.shape,
  async (input) => ({
    content: [{ type: "text", text: JSON.stringify(await runSqlMutation(input), null, 2) }],
  }),
);

server.tool(
  "create_migration_draft",
  "Gera um rascunho de migration para revisão humana antes de persistir no repositório.",
  migrationSchema.shape,
  async (input) => ({
    content: [{ type: "text", text: JSON.stringify(await createMigrationFile(input), null, 2) }],
  }),
);

const transport = new StdioServerTransport();
await server.connect(transport);
