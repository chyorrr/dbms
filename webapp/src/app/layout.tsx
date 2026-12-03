import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import Toaster from '@/components/Toaster'

const display = Bricolage_Grotesque({ subsets: ['latin'], weight: ['500', '700', '800'], variable: '--font-display' })
const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '600', '800'], variable: '--font-mono' })

export const viewport: Viewport = {
  themeColor: '#F5F2EC',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export const metadata: Metadata = {
  title: 'socAil — Track everything. Know what works. Grow.',
  description: 'socAil tracks Instagram and YouTube accounts, posts, campaigns and creator rosters in one place, and its AI shows what works, what doesn\'t, when to post and what to do next.',
  manifest: '/manifest.json',
  icons: { icon: '/icons/icon.svg', apple: '/icons/apple-touch-icon.png' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${inter.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-cream text-ink antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  )
}
