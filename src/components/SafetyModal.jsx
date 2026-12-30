import { useEffect, useState } from 'react'
import { Ban, CheckCircle2, Flag, Loader2, X } from 'lucide-react'
import { REPORT_REASONS } from '../lib/constants.js'
import { blockUser, reportUser } from '../lib/safety.js'

export default function SafetyModal({
  mode,
  targetProfile,
  currentUserId,
  onClose,
  onBlocked,
  onReported,
}) {
  const [reason, setReason] = useState('spam')
  const [details, setDetails] = useState('')
  const [alsoBlock, setAlsoBlock] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [doneMessage, setDoneMessage] = useState('')

  useEffect(() => {
    if (!mode) return undefined

    setReason('spam')
    setDetails('')
    setAlsoBlock(false)
    setError('')
    setDoneMessage('')

    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mode, targetProfile?.id, onClose])

  if (!mode || !targetProfile) return null

  const isBlock = mode === 'block'

  async function handleConfirmBlock() {
    setSubmitting(true)
    setError('')
    try {
      await blockUser(currentUserId, targetProfile.id)
      if (onBlocked) onBlocked(targetProfile)
      onClose()
    } catch (err) {
      setError(err?.message || 'Could not block this user. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSubmitReport(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      await reportUser(currentUserId, targetProfile.id, reason, details)
      if (alsoBlock) {
        await blockUser(currentUserId, targetProfile.id)
        if (onBlocked) onBlocked(targetProfile)
      }
      if (onReported) onReported(targetProfile, alsoBlock)
      setDoneMessage(
        alsoBlock
          ? `Report submitted and ${targetProfile.full_name} has been blocked.`
          : `Report submitted for ${targetProfile.full_name}. Thank you for letting us know.`,
      )
    } catch (err) {
      setError(err?.message || 'Could not submit your report. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="safety-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                isBlock ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'
              }`}
            >
              {isBlock ? <Ban className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
            </span>
            <div>
              <h2 id="safety-modal-title" className="text-base font-semibold text-zinc-900">
                {isBlock
                  ? `Block ${targetProfile.full_name}?`
                  : `Report ${targetProfile.full_name}`}
              </h2>
              <p className="text-xs text-zinc-400">
                {isBlock ? 'Reversible anytime in Profile' : 'Strictly confidential'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
          >
            {error}
          </div>
        )}

        {doneMessage ? (
          <div className="mt-5 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
            <p className="mt-3 text-sm leading-relaxed text-zinc-600">{doneMessage}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800"
            >
              Done
            </button>
          </div>
        ) : isBlock ? (
          <div className="mt-4">
            <p className="text-sm leading-relaxed text-zinc-600">
              You and <span className="font-medium text-zinc-900">{targetProfile.full_name}</span>{' '}
              will be hidden from each other across Browse, Matches, and Chat immediately.
            </p>
            <p className="mt-2 text-xs text-zinc-400">
              They will not be notified, and you can unblock them anytime from your Profile.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmBlock}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Block user
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitReport} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              {REPORT_REASONS.map((item) => (
                <label
                  key={item.value}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition ${
                    reason === item.value
                      ? 'border-indigo-600 bg-indigo-50/50 font-medium text-indigo-800'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={item.value}
                    checked={reason === item.value}
                    onChange={() => setReason(item.value)}
                    className="accent-indigo-600"
                  />
                  {item.label}
                </label>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="report-details"
                  className="text-xs font-medium text-zinc-600"
                >
                  Details (optional)
                </label>
                <span className="text-[11px] tabular-nums text-zinc-400">
                  {details.length}/1000
                </span>
              </div>
              <textarea
                id="report-details"
                rows={3}
                maxLength={1000}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share anything that helps explain what happened..."
                className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-600">
              <input
                type="checkbox"
                checked={alsoBlock}
                onChange={(e) => setAlsoBlock(e.target.checked)}
                className="h-4 w-4 rounded accent-rose-600"
              />
              Also block {targetProfile.full_name} immediately
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit report
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
