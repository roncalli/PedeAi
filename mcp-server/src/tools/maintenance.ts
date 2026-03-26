import { z } from "zod";
import { supabaseAdmin } from "../supabase.js";

export const sqlMutationSchema = z.object({
  sql: z.string().min(1),
});

const blockedStatements = ["drop database", "drop schema", "truncate ", "revoke all on", "alter role"];

export async function runSqlMutation(input: z.infer<typeof sqlMutationSchema>) {
  const normalized = input.sql.trim().toLowerCase();

  if (blockedStatements.some((statement) => normalized.includes(statement))) {
    throw new Error("Statement blocked by safety policy.");
  }

  const { error } = await supabaseAdmin.rpc("execute_sql_mutation", {
    sql_query: input.sql,
  });

  if (error) throw error;
  return { ok: true };
}

export const migrationSchema = z.object({
  name: z.string().min(3),
  sql: z.string().min(1),
});

export async function createMigrationFile(input: z.infer<typeof migrationSchema>) {
  const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const fileName = `${timestamp}_${input.name.replace(/\s+/g, "_").toLowerCase()}.sql`;
  return {
    fileName,
    sql: input.sql,
    note: "Persist this content in /supabase/migrations and apply through the Supabase pipeline.",
  };
}

