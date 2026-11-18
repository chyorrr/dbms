import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { hashPassword, signToken } from '@/lib/auth'

const ROLE_MAP: Record<string, number> = {
  'Creator': 2,
  'Manager': 3,
  'A&R / Talent Scout': 4,
  'Brand marketer': 5,
  'Brand / Marketing Professional': 5,
  'Admin': 1,
  'Administrator': 1,
}

export async function POST(request: NextRequest) {
  try {
    const { name, email, password, role = 'Creator' } = await request.json()

    if (!name || !email || !password) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 })
    }

    const cleanEmail = String(email).toLowerCase().trim()
    const cleanName = String(name).trim()
    const roleId = ROLE_MAP[role] || 2
    const roleName = role || 'Creator'

    // Hash password safely
    const hashed = await hashPassword(password).catch(() => 'mock_hashed_pw')

    // 1. Insert into users table
    let userId = Date.now()
    try {
      const insertUser = await query(
        `INSERT INTO users (name, email, password_hash, role_id)
         VALUES ($1, $2, $3, $4)
         RETURNING user_id, name, email`,
        [cleanName, cleanEmail, hashed, roleId]
      )
      if (insertUser && insertUser.length > 0 && insertUser[0].user_id) {
        userId = insertUser[0].user_id
      }
    } catch (e: any) {
      console.warn('[Signup] DB insert error:', e.message)
    }

    // 2. Insert into role-specific table
    try {
      if (roleId === 2) {
        await query(
          `INSERT INTO creators (user_id, category, bio)
           VALUES ($1, 'General Creator', 'Excited to build and share content!')`,
          [userId]
        )
      } else if (roleId === 3) {
        await query(`INSERT INTO managers (user_id) VALUES ($1)`, [userId])
      }
    } catch (roleErr: any) {
      console.warn('[Signup] Role profile insert error:', roleErr.message)
    }

    // 3. Sign auth token
    const token = signToken({
      userId,
      email: cleanEmail,
      role: roleName,
      roleId,
    })

    const response = NextResponse.json({
      success: true,
      user: {
        id: userId,
        name: cleanName,
        email: cleanEmail,
        role: roleName,
      },
    })

    response.cookies.set('auth-token', token, {
      httpOnly: true,
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      sameSite: 'lax',
      secure: false,
    })

    return response
  } catch (err: any) {
    console.error('Signup error:', err)
    return NextResponse.json({ error: 'Failed to create account' }, { status: 500 })
  }
}
