import { NextRequest, NextResponse } from 'next/server'
import { transaction, dbErrorMessage } from '@/lib/db'
import { AUTH_COOKIE, cookieOptions, hashPassword, signToken } from '@/lib/auth'
import { homeFor } from '@/lib/session'

const ROLE_IDS: Record<string, number> = {
  'Creator': 2,
  'Manager': 3,
  'A&R / Talent Scout': 4,
  'Brand / Marketing Professional': 5,
}

export async function POST(request: NextRequest) {
  const { name, email, password, role = 'Creator', category, brandId, specialization } =
    await request.json().catch(() => ({}))

  if (!name || !email || !password) {
    return NextResponse.json({ error: 'Name, email and password are required' }, { status: 400 })
  }
  if (String(password).length < 6) {
    return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
  }
  const roleId = ROLE_IDS[role]
  if (!roleId) return NextResponse.json({ error: 'Pick a valid role' }, { status: 400 })
  if (roleId === 5 && !brandId) return NextResponse.json({ error: 'Pick the brand you work for' }, { status: 400 })

  try {
    const hash = await hashPassword(String(password))
    // One transaction: the USER row and its 1:1 specialisation row are created together or not at all.
    const user = await transaction(async client => {
      const { rows } = await client.query(
        `INSERT INTO users (name, email, password_hash, role_id, brand_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING user_id, name, email`,
        [String(name).trim(), String(email).toLowerCase().trim(), hash, roleId, roleId === 5 ? Number(brandId) : null]
      )
      const u = rows[0]
      if (roleId === 2) {
        await client.query(`INSERT INTO creators (user_id, category, bio) VALUES ($1, $2, $3)`,
          [u.user_id, category || 'General', 'New creator on socAil'])
      } else if (roleId === 3) {
        await client.query(`INSERT INTO managers (user_id) VALUES ($1)`, [u.user_id])
      } else if (roleId === 4) {
        await client.query(`INSERT INTO a_r_professionals (user_id, specialization) VALUES ($1, $2)`,
          [u.user_id, specialization || 'General Talent'])
      }
      return u
    })

    const res = NextResponse.json({ success: true, user: { ...user, role }, home: homeFor(role) })
    res.cookies.set(AUTH_COOKIE, signToken({ userId: user.user_id, role }), cookieOptions)
    return res
  } catch (err: any) {
    if (err?.code === '23505') return NextResponse.json({ error: 'That email is already registered' }, { status: 409 })
    if (err?.code === '23514') return NextResponse.json({ error: 'That email address looks invalid' }, { status: 400 })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
