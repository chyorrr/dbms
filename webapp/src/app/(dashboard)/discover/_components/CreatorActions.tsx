'use client'

import { useEffect, useRef, useState } from 'react'
import { UserPlus, Check, Send, ChevronDown, Loader2 } from 'lucide-react'
import { send } from '@/lib/useApi'
import { toast } from '@/components/Toaster'

export interface Viewer {
  role: string
  canSign: boolean
  canInvite: boolean
  crewIds: number[]
  myCampaigns: { campaign_id: number; campaign_name: string; campaign_status: string; roster: number[] }[]
}

export function SignButton({ creatorId, name, inCrew, onDone, block = false }: {
  creatorId: number
  name: string
  inCrew: boolean
  onDone?: () => void
  block?: boolean
}) {
  const [busy, setBusy] = useState(false)
  if (inCrew) {
    return <span className={`chip bg-teal text-white ${block ? 'w-full justify-center py-1.5' : ''}`}><Check size={12} strokeWidth={3} />In your crew</span>
  }
  return (
    <button
      disabled={busy}
      onClick={async e => {
        e.preventDefault()
        setBusy(true)
        try {
          await send('/api/crew', 'POST', { creatorId })
          toast(`${name} signed to your crew`, { kind: 'sql', detail: `INSERT INTO manager_creators (manager_id, creator_id) VALUES (…, ${creatorId})` })
          onDone?.()
        } catch (err: any) {
          toast(err.message, { kind: 'error' })
        } finally {
          setBusy(false)
        }
      }}
      className={`btn btn-sm btn-yellow ${block ? 'w-full' : ''}`}
    >
      {busy ? <Loader2 size={13} className="animate-spin" /> : <UserPlus size={13} />}
      Sign to my crew
    </button>
  )
}

export function InviteMenu({ creatorId, name, campaigns, onDone, block = false }: {
  creatorId: number
  name: string
  campaigns: Viewer['myCampaigns']
  onDone?: () => void
  block?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  async function invite(campaignId: number, campaignName: string) {
    setBusy(campaignId)
    try {
      await send(`/api/campaigns/${campaignId}`, 'POST', { creatorId })
      toast(`${name} invited to ${campaignName}`, { kind: 'sql', detail: `INSERT INTO campaign_creators … VALUES (${campaignId}, ${creatorId}, 'Invited')` })
      setOpen(false)
      onDone?.()
    } catch (err: any) {
      toast(err.message, { kind: 'error' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div ref={ref} className={`relative ${block ? 'w-full' : ''}`} onClick={e => e.preventDefault()}>
      <button onClick={() => setOpen(o => !o)} className={`btn btn-sm btn-pink ${block ? 'w-full' : ''}`}>
        <Send size={13} /> Invite to campaign <ChevronDown size={13} />
      </button>
      {open && (
        <div className="absolute z-30 right-0 mt-2 w-72 card p-2 animate-fade-up">
          {campaigns.length === 0 && <p className="text-xs font-semibold text-ink-muted p-3">No open campaigns — create one first.</p>}
          {campaigns.map(c => {
            const already = c.roster.includes(creatorId)
            return (
              <button
                key={c.campaign_id}
                disabled={already || busy !== null}
                onClick={() => invite(c.campaign_id, c.campaign_name)}
                className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-yellow disabled:opacity-50 disabled:hover:bg-transparent flex items-center justify-between gap-2"
              >
                <span>
                  <span className="block text-sm font-bold leading-tight">{c.campaign_name}</span>
                  <span className="text-[11px] font-semibold text-ink-muted">{already ? 'Already on the roster' : c.campaign_status}</span>
                </span>
                {busy === c.campaign_id ? <Loader2 size={14} className="animate-spin" /> : already ? <Check size={14} /> : <Send size={13} />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** Renders the right action for the viewer's role (manager → sign, brand → invite). */
export function CreatorActions({ viewer, creatorId, name, inCrew, onDone, block }: {
  viewer: Viewer | undefined
  creatorId: number
  name: string
  inCrew: boolean
  onDone?: () => void
  block?: boolean
}) {
  if (!viewer) return null
  if (viewer.canSign) return <SignButton creatorId={creatorId} name={name} inCrew={inCrew} onDone={onDone} block={block} />
  if (viewer.canInvite) return <InviteMenu creatorId={creatorId} name={name} campaigns={viewer.myCampaigns} onDone={onDone} block={block} />
  return null
}
