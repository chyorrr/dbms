'use client'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body className="bg-[#FAF8F5] text-[#1C1A17] min-h-screen flex flex-col justify-center items-center px-4 text-center font-sans">
        <h1 className="text-2xl font-black mb-2">Application Error</h1>
        <p className="text-xs text-[#6B6560] max-w-sm mb-4">{error?.message || 'A critical error occurred.'}</p>
        <button
          onClick={() => reset()}
          className="bg-[#1C1A17] text-white text-xs font-bold px-5 py-2.5 rounded-full"
        >
          Reload App
        </button>
      </body>
    </html>
  )
}

