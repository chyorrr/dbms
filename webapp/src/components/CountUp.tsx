'use client'

import { useEffect, useRef, useState } from 'react'

export default function CountUp({ value, format = (n: number) => Math.round(n).toLocaleString('en-IN'), duration = 1100 }: {
  value: number
  format?: (n: number) => string
  duration?: number
}) {
  const [display, setDisplay] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    const start = performance.now()
    const begin = from.current
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration)
      const eased = 1 - Math.pow(1 - p, 4)
      const v = begin + (value - begin) * eased
      setDisplay(v)
      if (p < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])

  return <span className="tabular-nums">{format(display)}</span>
}
