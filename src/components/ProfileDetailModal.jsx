import { useEffect } from 'react'
import {
  Ban,
  Briefcase,
  Cigarette,
  Flag,
  MapPin,
  Moon,
  Sparkles,
  Utensils,
  Wallet,
  X,
} from 'lucide-react'
import {
  CLEANLINESS_OPTIONS,
  FOOD_OPTIONS,
  GENDER_OPTIONS,
  SLEEP_OPTIONS,
  SMOKING_OPTIONS,
  formatCurrency,
  getLabel,
} from '../lib/constants.js'
import Avatar from './Avatar.jsx'
import CompatibilityBadge from './CompatibilityBadge.jsx'

export default function ProfileDetailModal({
  profile,
  photoUrl,
  compatibility,
  onClose,
  onBlock = null,
  onReport = null,
  footer = null,
}) {
  useEffect(() => {
    if (!profile) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [profile, onClose])

  if (!profile) return null

  const habitItems = [
    { icon: Utensils, label: 'Food', value: getLabel(FOOD_OPTIONS, profile.food_habit) },
    { icon: Cigarette, label: 'Smoking', value: getLabel(SMOKING_OPTIONS, profile.smoking) },
    { icon: Moon, label: 'Sleep', value: getLabel(SLEEP_OPTIONS, profile.sleep_time) },
    {
      icon: Sparkles,
      label: 'Cleanliness',
      value: getLabel(CLEANLINESS_OPTIONS, profile.cleanliness),
    },
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-detail-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-zinc-200 bg-white shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-100 p-6">
          <div className="flex items-center gap-4">
            <Avatar src={photoUrl} name={profile.full_name} size="lg" />
            <div>
              <h2
                id="profile-detail-title"
                className="text-xl font-semibold tracking-tight text-zinc-900"
              >
                {profile.full_name}
                <span className="font-normal text-zinc-400">, {profile.age}</span>
              </h2>
              <p className="mt-0.5 text-sm text-zinc-500">
                {getLabel(GENDER_OPTIONS, profile.gender)}
                {profile.occupation ? ` · ${profile.occupation}` : ''}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                  {profile.locality ? `${profile.locality}, ${profile.city}` : profile.city}
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Wallet className="h-3.5 w-3.5 text-zinc-400" />
                  {formatCurrency(profile.budget)} / mo
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile details"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {compatibility && (
            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">
                  Compatibility
                </span>
                <CompatibilityBadge
                  score={compatibility.total}
                  tone={compatibility.tone}
                  size="lg"
                />
              </div>

              <div className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {compatibility.breakdown.map((item) => {
                  const percent = item.max > 0 ? Math.round((item.score / item.max) * 100) : 0
                  return (
                    <div key={item.key}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-700">{item.label}</span>
                        <span className="tabular-nums text-zinc-500">
                          {item.score}/{item.max}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/80">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-400">{item.note}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Lifestyle grid */}
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
              Lifestyle
            </h3>
            <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-200/80">
              {habitItems.map(({ icon: Icon, label, value }) => (
                <div key={label} className="bg-white px-4 py-3">
                  <dt className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-zinc-900">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Bio */}
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
              About
            </h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-600">
              {profile.about_me?.trim() || 'No bio added yet.'}
            </p>
          </div>

          {/* Privacy + Safety row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5" />
              {profile.occupation || 'Occupation not listed'} · Contact stays private
            </span>

            {(onBlock || onReport) && (
              <div className="flex items-center gap-4">
                {onReport && (
                  <button
                    type="button"
                    onClick={() => onReport(profile)}
                    className="inline-flex items-center gap-1 font-medium text-zinc-500 transition hover:text-amber-700"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report
                  </button>
                )}
                {onBlock && (
                  <button
                    type="button"
                    onClick={() => onBlock(profile)}
                    className="inline-flex items-center gap-1 font-medium text-zinc-500 transition hover:text-rose-600"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    Block
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-zinc-100 bg-zinc-50/50 px-6 py-3.5">
          {footer || (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
