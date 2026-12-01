import { NextRequest, NextResponse } from 'next/server'
import type { PoolClient } from 'pg'
import { sandbox, run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

function tidy(sql: string) {
  const lines = sql.replace(/^\n+|\s+$/g, '').split('\n')
  const indent = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)![0].length))
  return lines.map(l => l.slice(indent)).join('\n')
}

async function step(client: PoolClient, log: QueryLog, label: string, sql: string, params: any[] = []) {
  const t = performance.now()
  const res = await client.query(sql, params)
  log.push({ label, sql: tidy(sql), ms: Math.round(performance.now() - t), rows: res.rowCount ?? res.rows.length })
  return res.rows
}

/** GET: data for the playground pickers (accounts + one ended and one running campaign). */
export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []
  try {
    const [accounts, campaigns] = await Promise.all([
      run(log, 'Accounts for the trigger demo', `
        SELECT sa.account_id, sa.platform, sa.username, sa.followers::int, u.name AS creator_name
          FROM social_accounts sa
          JOIN creators c ON c.creator_id = sa.creator_id
          JOIN users u    ON u.user_id = c.user_id
         ORDER BY u.name, sa.platform`),
      run(log, 'Campaigns with derived status', `
        SELECT campaign_id, campaign_name, brand_name, campaign_status,
               TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date
          FROM view_campaign_overview
         ORDER BY end_date`),
    ])
    return NextResponse.json({ accounts, campaigns, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

/** POST: runs a trigger demo inside BEGIN … ROLLBACK so the database never changes. */
export async function POST(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const body = await request.json().catch(() => ({}))
  const log: QueryLog = []

  try {
    if (body.demo === 'follower') {
      const accountId = Number(body.accountId)
      if (!Number.isInteger(accountId)) return NextResponse.json({ error: 'Pick an account' }, { status: 400 })

      const result = await sandbox(async client => {
        const [before] = await step(client, log, '1 · Read the account before', `
          SELECT account_id, platform, username, followers,
                 (SELECT COUNT(*)::int FROM account_growth_history h WHERE h.account_id = sa.account_id) AS history_rows
            FROM social_accounts sa
           WHERE account_id = $1`, [accountId])
        if (!before) throw Object.assign(new Error('Account not found'), { status: 404 })

        const [after] = await step(client, log, '2 · UPDATE followers (the app never touches history)', `
          UPDATE social_accounts
             SET followers = followers + 1000
           WHERE account_id = $1
          RETURNING account_id, username, followers`, [accountId])

        const history = await step(client, log, '3 · trg_log_follower_snapshot wrote this row', `
          SELECT account_id, recorded_at, follower_count,
                 (SELECT COUNT(*)::int FROM account_growth_history h2 WHERE h2.account_id = $1) AS history_rows
            FROM account_growth_history
           WHERE account_id = $1
           ORDER BY recorded_at DESC
           LIMIT 3`, [accountId])

        return { before, after, history, historyRowsAfter: history[0]?.history_rows ?? before.history_rows }
      })
      return NextResponse.json({ demo: 'follower', rolledBack: true, ...result, _queries: log })
    }

    if (body.demo === 'guard') {
      const result = await sandbox(async client => {
        const [ended] = await step(client, log, '1 · Find a campaign that already ended', `
          SELECT campaign_id, name, end_date
            FROM campaigns
           WHERE end_date < CURRENT_DATE
           ORDER BY end_date DESC
           LIMIT 1`)
        const [running] = await step(client, log, '2 · …and one that is still running', `
          SELECT campaign_id, name, end_date
            FROM campaigns
           WHERE end_date >= CURRENT_DATE
           ORDER BY start_date
           LIMIT 1`)
        if (!ended || !running) throw Object.assign(new Error('Need one ended and one running campaign'), { status: 409 })

        const pick = async (campaignId: number) => (await client.query(
          `SELECT c.creator_id, u.name FROM creators c JOIN users u ON u.user_id = c.user_id
            WHERE NOT EXISTS (SELECT 1 FROM campaign_creators cc WHERE cc.campaign_id = $1 AND cc.creator_id = c.creator_id)
            ORDER BY c.creator_id LIMIT 1`, [campaignId])).rows[0]
        const blockedCreator = await pick(ended.campaign_id)
        const allowedCreator = await pick(running.campaign_id)

        await client.query('SAVEPOINT before_insert')
        let blocked: { message: string; code: string } | null = null
        const insertSql = `
          INSERT INTO campaign_creators (campaign_id, creator_id, status)
          VALUES ($1, $2, 'Invited')
          RETURNING campaign_id, creator_id, status`
        try {
          await step(client, log, '3 · INSERT into the ENDED campaign', insertSql, [ended.campaign_id, blockedCreator.creator_id])
        } catch (e: any) {
          blocked = { message: e.message, code: e.code }
          log.push({ label: '3 · INSERT into the ENDED campaign → rejected by trg_guard_campaign_join', sql: tidy(insertSql), ms: 0, rows: 0 })
          await client.query('ROLLBACK TO SAVEPOINT before_insert')
        }
        const [allowed] = await step(client, log, '4 · Same INSERT into a RUNNING campaign', insertSql, [running.campaign_id, allowedCreator.creator_id])
        return {
          ended, running,
          blockedCreator: blockedCreator.name, allowedCreator: allowedCreator.name,
          blocked, allowed,
        }
      })
      return NextResponse.json({ demo: 'guard', rolledBack: true, ...result, _queries: log })
    }

    return NextResponse.json({ error: 'Unknown demo' }, { status: 400 })
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
