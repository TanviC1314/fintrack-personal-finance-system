/** Tiny inline SVG line chart showing a balance trend. */
export function Sparkline({ values, className = '' }: { values: number[]; className?: string }) {
  if (values.length < 2) return null

  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min

  const W = 72
  const H = 24
  const PAD = 2

  function x(i: number) {
    return PAD + ((i / (values.length - 1)) * (W - PAD * 2))
  }
  function y(v: number) {
    if (range === 0) return H / 2
    return PAD + ((1 - (v - min) / range) * (H - PAD * 2))
  }

  const d = values
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(' ')

  const first = values[0]
  const last = values[values.length - 1]
  const color = last > first ? '#16a34a' : last < first ? '#dc2626' : '#94a3b8'

  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
      className={className}
    >
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
