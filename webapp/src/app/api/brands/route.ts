import { NextResponse } from 'next/server'
import { query, dbErrorMessage } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return NextResponse.json(await query(`SELECT brand_id, name, industry FROM brands ORDER BY name`))
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
