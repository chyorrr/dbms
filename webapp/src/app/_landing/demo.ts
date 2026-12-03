'use client'
import { announceSessionChange } from '@/components/SessionSync'

export const DEMO_PASSWORD = 'password123'

export interface DemoAccount {
  role: string
  name: string
  email: string
  blurb: string
  bg: string
  tag?: string
}

export const ROLE_DEMOS: DemoAccount[] = [
  { role: 'Creator', name: 'Naik Harsh', email: 'harsh.naik@creators.net', blurb: 'Own dashboard, content analytics, growth history & AI tips.', bg: '#E9FF52', tag: 'Tech & AI' },
  { role: 'Manager', name: 'Alex Rivera', email: 'alex.rivera@creatornexus.com', blurb: 'Manage a crew of creators and sign new talent.', bg: '#ABFF57', tag: '3 creators' },
  { role: 'A&R Scout', name: 'Maya Chen', email: 'maya.chen@sonymusic.com', blurb: 'Scout unsigned breakout talent ranked by growth.', bg: '#C9B6FF', tag: 'Sony Music' },
  { role: 'Brand', name: 'Sarah Jenkins', email: 'sarah.jenkins@nike.com', blurb: 'Run campaigns, invite creators, track reach.', bg: '#FF6B8A', tag: 'Nike' },
  { role: 'Admin', name: 'Admin System', email: 'admin@socail.io', blurb: 'Live database console — tables, views & triggers.', bg: '#9ED8FF', tag: 'SQL console' },
]

export const EXTRA_DEMOS: DemoAccount[] = [
  { role: 'Creator', name: 'Johniton Mascarenhas', email: 'johniton.m@creators.net', blurb: 'Music producer', bg: '#E9FF52' },
  { role: 'Creator', name: 'Shreya Upadhayay', email: 'shreya.u@creators.net', blurb: 'UI/UX designer', bg: '#E9FF52' },
  { role: 'Creator', name: 'Kabir Desai', email: 'kabir.desai@creators.net', blurb: 'Unsigned breakout', bg: '#E9FF52' },
  { role: 'Brand', name: 'Marcus Aurel', email: 'marcus.aurel@spotify.com', blurb: 'Spotify', bg: '#FF6B8A' },
  { role: 'Brand', name: 'Nina Patel', email: 'nina.patel@figma.com', blurb: 'Figma', bg: '#FF6B8A' },
]

/** Logs in with the demo password and returns the role's home route. */
export async function demoLogin(email: string, password = DEMO_PASSWORD): Promise<string> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || 'Login failed')
  announceSessionChange()
  return json.home || '/dashboard'
}
