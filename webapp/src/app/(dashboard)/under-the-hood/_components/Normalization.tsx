import { CheckCircle2, XCircle } from 'lucide-react'

const RULES = [
  {
    title: '1NF — atomic values',
    body: 'No repeating groups or lists in a column. Hashtags are not a comma-separated string — they live in keywords + the content_keywords bridge.',
    fd: 'content ⋈ content_keywords ⋈ keywords',
  },
  {
    title: '2NF — no partial dependencies',
    body: 'Every composite-key table depends on the whole key. In campaign_creators, status and joined_at need both campaign_id AND creator_id.',
    fd: '(campaign_id, creator_id) → status, joined_at',
  },
  {
    title: '3NF — no transitive dependencies',
    body: 'Creator names and emails are not copied into social_accounts or content; they are reached through foreign keys back to users.',
    fd: 'account_id → creator_id   ·   creator_id → user_id → name',
  },
  {
    title: 'Weak entity done right',
    body: 'account_growth_history has no id of its own. Its key is the owner\'s key + the partial key recorded_at, with ON DELETE CASCADE.',
    fd: '(account_id, recorded_at) → follower_count',
  },
  {
    title: 'BCNF — every determinant is a key',
    body: 'social_accounts has two candidate keys: account_id and the UNIQUE pair (platform, username). Both determine the whole row, so BCNF holds.',
    fd: 'account_id → *   ·   (platform, username) → *',
  },
]

const DERIVED = [
  ['Campaign status', 'CASE on dates in view_campaign_overview'],
  ['Engagement score', 'fn_engagement_score()'],
  ['Growth %', 'fn_creator_growth_pct() over history'],
  ['Total followers', 'SUM() over social_accounts'],
  ['Latest metrics', 'DISTINCT ON in view_latest_metrics'],
]

export default function Normalization() {
  return (
    <div className="grid lg:grid-cols-[1.5fr_1fr] gap-4">
      <div className="grid sm:grid-cols-2 gap-3 stagger">
        {RULES.map(r => (
          <div key={r.title} className={`card p-4 ${r.title.startsWith('BCNF') ? 'bg-yellow sm:col-span-2' : ''}`}>
            <p className="font-display font-extrabold text-base flex items-center gap-2"><CheckCircle2 size={17} className="text-teal shrink-0" />{r.title}</p>
            <p className="text-[13px] font-medium text-ink mt-1.5 leading-relaxed">{r.body}</p>
            <p className="font-mono text-[11px] mt-2.5 bg-ink text-lime rounded-lg px-2.5 py-1.5 break-words">{r.fd}</p>
          </div>
        ))}
      </div>
      <div className="card bg-forest text-white p-5">
        <p className="sticker bg-pink text-white -rotate-2">No update anomalies</p>
        <h3 className="font-display font-extrabold text-xl mt-3">Derived values are computed, never stored</h3>
        <p className="text-sm text-white/70 font-medium mt-1.5">If these were columns, they could go stale and contradict the data they come from.</p>
        <ul className="mt-4 space-y-2.5">
          {DERIVED.map(([what, how]) => (
            <li key={what} className="flex items-start gap-2.5">
              <XCircle size={16} className="text-pink shrink-0 mt-0.5" />
              <span className="text-sm">
                <span className="font-bold">{what}</span>
                <span className="block font-mono text-[11px] text-yellow">→ {how}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
