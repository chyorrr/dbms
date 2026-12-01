import { NextRequest, NextResponse } from 'next/server'
import { requireSession } from '@/lib/session'
import { fetchChannel, normalizeHandle, youtubeEnabled, YouTubeError } from '@/lib/youtube'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!youtubeEnabled()) return NextResponse.json({ enabled: false })

  const handle = normalizeHandle(new URL(request.url).searchParams.get('handle') || '')
  if (handle.length < 3) return NextResponse.json({ enabled: true, channel: null })
  try {
    const channel = await fetchChannel(handle)
    return NextResponse.json({ enabled: true, channel })
  } catch (err: any) {
    const status = err instanceof YouTubeError ? err.status : 502
    return NextResponse.json({ enabled: true, error: err.message }, { status })
  }
}
