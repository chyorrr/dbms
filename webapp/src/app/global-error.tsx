'use client'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F5F2EC', color: '#1C1A17', fontFamily: 'system-ui, sans-serif', padding: 16 }}>
        <div style={{ maxWidth: 460, width: '100%', background: '#FFFDF8', border: '2px solid #1C1A17', borderRadius: 16, boxShadow: '6px 6px 0 0 #1C1A17', padding: 28 }}>
          <span style={{ display: 'inline-block', background: '#FF6B8A', color: '#fff', border: '2px solid #1C1A17', borderRadius: 999, padding: '4px 12px', fontWeight: 800, fontSize: 12, transform: 'rotate(-2deg)' }}>
            FATAL
          </span>
          <h1 style={{ fontSize: 36, fontWeight: 800, margin: '16px 0 8px', lineHeight: 1.05 }}>The whole app crashed.</h1>
          <p style={{ color: '#6B6560', fontWeight: 500, margin: 0 }}>{error.message || 'Unexpected error'}</p>
          <button
            onClick={reset}
            style={{ marginTop: 24, background: '#1C1A17', color: '#E9FF52', border: '2px solid #1C1A17', borderRadius: 12, padding: '10px 18px', fontWeight: 700, cursor: 'pointer', boxShadow: '2px 2px 0 0 #1C1A17' }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  )
}
