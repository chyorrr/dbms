import Link from 'next/link'
import { ArrowLeft, DatabaseZap } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-cream bg-grid flex items-center justify-center px-4 py-12">
      <div className="text-center max-w-xl">
        <div className="relative inline-block">
          <p className="font-display font-extrabold text-[9rem] sm:text-[12rem] leading-none text-stroke select-none">404</p>
          <span className="sticker bg-yellow absolute top-6 -right-4 rotate-6">0 rows</span>
        </div>
        <div className="card p-5 mt-2 text-left font-mono text-sm">
          <p><span className="text-pink font-semibold">SELECT</span> * <span className="text-pink font-semibold">FROM</span> pages</p>
          <p><span className="text-pink font-semibold">WHERE</span> url = <span className="text-teal">&apos;this-one&apos;</span>;</p>
          <p className="mt-2 text-ink-muted">-- (0 rows) · query OK, page not found</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
          <Link href="/" className="btn btn-primary"><ArrowLeft size={16} /> Back home</Link>
          <Link href="/under-the-hood" className="btn btn-yellow"><DatabaseZap size={16} /> Explore the database</Link>
        </div>
      </div>
    </div>
  )
}
