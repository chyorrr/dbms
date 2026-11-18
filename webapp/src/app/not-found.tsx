import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center items-center px-4 text-center">
      <div className="bg-[#FF6B8A] text-white text-xs font-black px-3 py-1 rounded-full mb-3 shadow-sm">
        404
      </div>
      <h1 className="text-3xl font-black text-[#1C1A17] tracking-tight mb-2">
        Page Not Found
      </h1>
      <p className="text-sm text-[#6B6560] max-w-sm mb-6">
        The analytics page you are looking for does not exist or has been moved.
      </p>
      <Link
        href="/dashboard"
        className="bg-[#1C1A17] text-[#EDE7D6] text-xs font-black px-6 py-3 rounded-full hover:bg-black transition-all shadow-md"
      >
        Return to Dashboard
      </Link>
    </div>
  )
}

