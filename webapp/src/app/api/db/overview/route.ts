import { NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { ALL_TABLES } from '@/app/(dashboard)/under-the-hood/_lib/showcase'

export const dynamic = 'force-dynamic'

// Built only from the hardcoded table whitelist — no user input reaches this string.
const ROW_COUNT_SQL = ALL_TABLES.map(t => `SELECT '${t}' AS table_name, COUNT(*)::int AS row_count FROM ${t}`).join('\nUNION ALL\n')

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []

  try {
    const [[counts], rowCounts, columns, constraints, routines, triggers, views, indexes] = await Promise.all([
      run(log, 'Catalog summary (information_schema + pg_catalog)', `
        SELECT
          (SELECT COUNT(*) FROM information_schema.tables
            WHERE table_schema = 'public' AND table_type = 'BASE TABLE')::int                       AS tables,
          (SELECT COUNT(*) FROM information_schema.views WHERE table_schema = 'public')::int        AS views,
          (SELECT COUNT(DISTINCT trigger_name) FROM information_schema.triggers
            WHERE trigger_schema = 'public')::int                                                   AS triggers,
          (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.proname LIKE 'fn\\_%')::int                            AS functions,
          (SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public')::int                        AS indexes,
          (SELECT COUNT(*) FILTER (WHERE c.contype = 'p') FROM pg_constraint c
             JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public')::int         AS primary_keys,
          (SELECT COUNT(*) FILTER (WHERE c.contype = 'f') FROM pg_constraint c
             JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public')::int         AS foreign_keys,
          (SELECT COUNT(*) FILTER (WHERE c.contype = 'u') FROM pg_constraint c
             JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public')::int         AS unique_keys,
          (SELECT COUNT(*) FILTER (WHERE c.contype = 'c') FROM pg_constraint c
             JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public')::int         AS check_constraints,
          (SELECT COUNT(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity)::int               AS rls_tables,
          current_setting('server_version') AS version,
          NOW() AS server_time`),
      run(log, 'Exact row count of all 16 tables (UNION ALL)', ROW_COUNT_SQL),
      run(log, 'Columns (information_schema.columns)', `
        SELECT table_name, column_name, data_type, udt_name, is_nullable = 'YES' AS nullable,
               column_default, character_maximum_length::int AS max_length, ordinal_position::int
          FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = ANY($1)
         ORDER BY table_name, ordinal_position`, [ALL_TABLES]),
      run(log, 'Keys & constraints (pg_constraint)', `
        SELECT rel.relname::text AS table_name,
               con.conname::text AS name,
               con.contype::text AS type,
               pg_get_constraintdef(con.oid) AS definition,
               ARRAY(SELECT a.attname::text FROM unnest(con.conkey) WITH ORDINALITY k(num, ord)
                       JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = k.num
                      ORDER BY k.ord)::text[] AS columns,
               frel.relname::text AS ref_table,
               ARRAY(SELECT a.attname::text FROM unnest(con.confkey) WITH ORDINALITY k(num, ord)
                       JOIN pg_attribute a ON a.attrelid = con.confrelid AND a.attnum = k.num
                      ORDER BY k.ord)::text[] AS ref_columns
          FROM pg_constraint con
          JOIN pg_class rel     ON rel.oid = con.conrelid
          JOIN pg_namespace n   ON n.oid = rel.relnamespace
          LEFT JOIN pg_class frel ON frel.oid = con.confrelid
         WHERE n.nspname = 'public' AND con.contype IN ('p', 'f', 'u', 'c')
         ORDER BY rel.relname, con.contype, con.conname`),
      run(log, 'Stored functions with source (pg_get_functiondef)', `
        SELECT p.proname::text AS name,
               pg_get_function_identity_arguments(p.oid) AS args,
               pg_get_function_result(p.oid) AS returns,
               l.lanname::text AS language,
               pg_get_functiondef(p.oid) AS source
          FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
          JOIN pg_language l  ON l.oid = p.prolang
         WHERE n.nspname = 'public' AND p.proname LIKE 'fn\\_%'
         ORDER BY p.proname`),
      run(log, 'Triggers (information_schema.triggers)', `
        SELECT trigger_name::text,
               action_timing::text AS timing,
               STRING_AGG(event_manipulation, ' OR ' ORDER BY event_manipulation) AS events,
               event_object_table::text AS table_name,
               action_statement::text
          FROM information_schema.triggers
         WHERE trigger_schema = 'public'
         GROUP BY trigger_name, action_timing, event_object_table, action_statement
         ORDER BY trigger_name`),
      run(log, 'Views with definitions (pg_get_viewdef)', `
        SELECT v.table_name::text AS name,
               pg_get_viewdef(format('%I.%I', v.table_schema, v.table_name)::regclass, true) AS definition
          FROM information_schema.views v
         WHERE v.table_schema = 'public'
         ORDER BY v.table_name`),
      run(log, 'Indexes (pg_indexes)', `
        SELECT tablename::text AS table_name, indexname::text AS name, indexdef AS definition
          FROM pg_indexes
         WHERE schemaname = 'public'
         ORDER BY tablename, indexname`),
    ])

    const totalRows = rowCounts.reduce((s: number, r: any) => s + Number(r.row_count), 0)
    return NextResponse.json({
      counts: { ...counts, total_rows: totalRows },
      rowCounts, columns, constraints, routines, triggers, views, indexes,
      _queries: log,
    })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
