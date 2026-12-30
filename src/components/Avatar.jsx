import { useEffect, useState } from 'react'
import { getInitials } from '../lib/constants.js'

const SIZE_CLASSES = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-24 w-24 text-2xl',
}

export default function Avatar({ src, name, size = 'md', className = '' }) {
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    setImageFailed(false)
  }, [src])

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md

  if (src && !imageFailed) {
    return (
      <img
        src={src}
        alt={name ? `${name}'s photo` : 'Profile photo'}
        onError={() => setImageFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full object-cover ring-1 ring-zinc-200 ${className}`}
      />
    )
  }

  return (
    <div
      aria-label={name ? `${name}'s avatar` : 'Default avatar'}
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-emerald-50 font-semibold tracking-tight text-emerald-700 ring-1 ring-emerald-200/80 ${className}`}
    >
      {getInitials(name)}
    </div>
  )
}
