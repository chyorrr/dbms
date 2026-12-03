import { NextRequest, NextResponse } from 'next/server'
import { query, dbErrorMessage } from '@/lib/db'
import { AUTH_COOKIE, comparePassword, cookieOptions, signToken } from '@/lib/auth'
import { homeFor } from '@/lib/session'

export async function POST(request: NextRequest) {
  const { email, password } = await request.json().catch(() => ({}))
  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required' }, { status: 400 })
  }

  try {
    // Cheap no-op unless a day has passed: keeps demo campaigns / schedules current even without the cron.
    await query(`SELECT fn_refresh_demo_data()`).catch(() => {})
    const rows = await query(
      `SELECT u.user_id, u.name, u.email, u.password_hash, r.role_name
         FROM users u JOIN roles r ON r.role_id = u.role_id
        WHERE u.email = $1`,
      [String(email).toLowerCase().trim()]
    )
    const user = rows[0]
    if (!user || !(await comparePassword(String(password), user.password_hash))) {
      return NextResponse.json({ error: 'Wrong email or password' }, { status: 401 })
    }

    const res = NextResponse.json({
      success: true,
      user: { id: user.user_id, name: user.name, email: user.email, role: user.role_name },
      home: homeFor(user.role_name),
    })
    res.cookies.set(AUTH_COOKIE, signToken({ userId: user.user_id, role: user.role_name }), cookieOptions)
    return res
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
