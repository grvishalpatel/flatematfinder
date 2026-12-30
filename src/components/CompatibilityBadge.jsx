const TONE_CLASSES = {
  high: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/90',
  medium: 'bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200/90',
  low: 'bg-zinc-50 text-zinc-500 ring-1 ring-zinc-200/80',
}

const DOT_CLASSES = {
  high: 'bg-emerald-600',
  medium: 'bg-emerald-400',
  low: 'bg-zinc-400',
}

export default function CompatibilityBadge({ score, tone = 'medium', size = 'sm' }) {
  if (score == null) return null

  const sizeClass =
    size === 'lg'
      ? 'px-3 py-1.5 text-sm font-semibold rounded-full'
      : 'px-2.5 py-1 text-[11px] font-semibold rounded-full'

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 tabular-nums ${sizeClass} ${
        TONE_CLASSES[tone] || TONE_CLASSES.medium
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[tone] || DOT_CLASSES.medium}`}
      />
      {score}% match
    </span>
  )
}
