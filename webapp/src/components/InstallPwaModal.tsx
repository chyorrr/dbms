'use client'

import { useEffect, useState } from 'react'
import { Download, X, Share, PlusSquare, Sparkles } from 'lucide-react'

export default function InstallPwaModal() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)
  const [showPrompt, setShowPrompt] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)

  useEffect(() => {
    // Check if app is already running as installed PWA
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true

    setIsStandalone(standalone)
    if (standalone) return

    // Check if user is on iOS
    const userAgent = window.navigator.userAgent.toLowerCase()
    const ios = /iphone|ipad|ipod/.test(userAgent)
    setIsIOS(ios)

    // Check if dismissed previously in this session
    const dismissed = sessionStorage.getItem('pwa_prompt_dismissed')
    if (dismissed) return

    // Capture Android / Chrome beforeinstallprompt event
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setShowPrompt(true)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)

    // For iOS or browsers that don't trigger beforeinstallprompt, show prompt after a short delay
    const timer = setTimeout(() => {
      if (!standalone) {
        setShowPrompt(true)
      }
    }, 2000)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      clearTimeout(timer)
    }
  }, [])

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') {
        setShowPrompt(false)
      }
      setDeferredPrompt(null)
    }
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    sessionStorage.setItem('pwa_prompt_dismissed', 'true')
  }

  if (isStandalone || !showPrompt) return null

  return (
    <div className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-50 animate-in fade-in slide-in-from-bottom-5 duration-300">
      <div className="bg-[#1C1A17] text-[#EDE7D6] rounded-3xl p-5 shadow-2xl border border-[#3E3A34] relative overflow-hidden">
        {/* Close Button */}
        <button
          onClick={handleDismiss}
          className="absolute top-3.5 right-3.5 text-[#9E978E] hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
          aria-label="Dismiss"
        >
          <X size={16} />
        </button>

        {/* Brand & Title */}
        <div className="flex items-start gap-3 mb-3 pr-6">
          <div className="w-11 h-11 rounded-2xl bg-[#FF6B8A] flex items-center justify-center text-white font-black text-sm shrink-0 shadow-md">
            Post.
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-black text-sm text-white tracking-tight">
                Install Growth Analytics
              </h3>
              <span className="bg-[#E9FF52] text-[#1C1A17] text-[9px] font-black px-1.5 py-0.2 rounded-full">
                App
              </span>
            </div>
            <p className="text-[11px] text-[#A69F94] leading-tight mt-0.5">
              Install on your home screen for full-screen mode with zero browser bars.
            </p>
          </div>
        </div>

        {/* Action button based on OS */}
        {isIOS ? (
          <div className="bg-[#2D2A25] rounded-2xl p-3 border border-[#3E3A34] text-xs space-y-1.5 mt-2">
            <p className="font-bold text-white text-[11px] flex items-center gap-1.5">
              <Sparkles size={12} className="text-[#E9FF52]" />
              How to install on iPhone:
            </p>
            <div className="flex items-center gap-2 text-[11px] text-[#EDE7D6]">
              <span>1. Tap the</span>
              <span className="inline-flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded-md font-bold text-white">
                <Share size={11} /> Share
              </span>
              <span>button below</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#EDE7D6]">
              <span>2. Select</span>
              <span className="inline-flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded-md font-bold text-white">
                <PlusSquare size={11} /> Add to Home Screen
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={deferredPrompt ? handleInstallClick : handleDismiss}
              className="flex-1 bg-[#E9FF52] text-[#1C1A17] text-xs font-black py-2.5 px-4 rounded-full hover:bg-[#d8ee3a] active:scale-95 transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Install to Home Screen</span>
            </button>
            <button
              onClick={handleDismiss}
              className="text-xs font-semibold text-[#A69F94] hover:text-white px-3 py-2"
            >
              Later
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

