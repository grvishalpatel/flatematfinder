import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Ban,
  Camera,
  CheckCircle2,
  Flag,
  Loader2,
  Lock,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { supabase } from '../lib/supabase.js'
import {
  CLEANLINESS_OPTIONS,
  COMMON_CITIES,
  FOOD_OPTIONS,
  GENDER_OPTIONS,
  REPORT_REASONS,
  SLEEP_OPTIONS,
  SMOKING_OPTIONS,
  getLabel,
} from '../lib/constants.js'
import { fetchMyBlocks, fetchMyReports, unblockUser } from '../lib/safety.js'
import {
  deleteProfilePhoto,
  getSignedPhotoUrl,
  uploadProfilePhoto,
  validatePhotoFile,
} from '../lib/storage.js'
import Avatar from '../components/Avatar.jsx'

const EMPTY_FORM = {
  full_name: '',
  age: '',
  gender: 'male',
  city: '',
  locality: '',
  budget: '',
  occupation: '',
  food_habit: 'veg',
  smoking: 'no',
  sleep_time: 'flexible',
  cleanliness: 'moderate',
  about_me: '',
}

function PillSelector({ label, name, options, value, onChange }) {
  return (
    <div>
      <span className="block text-xs font-medium text-zinc-600">{label}</span>
      <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        {options.map((option) => {
          const active = value === option.value
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(name, option.value)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function Profile() {
  const { user } = useAuth()
  const fileInputRef = useRef(null)

  const [form, setForm] = useState(EMPTY_FORM)
  const [hasProfile, setHasProfile] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [storedPhotoPath, setStoredPhotoPath] = useState('')
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('')
  const [pendingPhotoFile, setPendingPhotoFile] = useState(null)
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false)
  const objectUrlRef = useRef('')

  const [blocks, setBlocks] = useState([])
  const [reports, setReports] = useState([])
  const [unblockingId, setUnblockingId] = useState('')

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    }
  }, [])

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false)
      return undefined
    }

    let active = true

    async function loadProfile() {
      setLoading(true)
      setError('')

      const [profileRes, blockRows, reportRows] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        fetchMyBlocks(user.id).catch(() => []),
        fetchMyReports(user.id).catch(() => []),
      ])

      const { data, error: fetchError } = profileRes

      if (!active) return

      setBlocks(blockRows)
      setReports(reportRows)

      if (fetchError) {
        setError(fetchError.message || 'Could not load your profile.')
        setLoading(false)
        return
      }

      if (data) {
        setHasProfile(true)
        setForm({
          full_name: data.full_name || '',
          age: data.age != null ? String(data.age) : '',
          gender: data.gender || 'prefer_not_to_say',
          city: data.city || '',
          locality: data.locality || '',
          budget: data.budget != null ? String(data.budget) : '',
          occupation: data.occupation || '',
          food_habit: data.food_habit || 'veg',
          smoking: data.smoking || 'no',
          sleep_time: data.sleep_time || 'flexible',
          cleanliness: data.cleanliness || 'moderate',
          about_me: data.about_me || '',
        })

        const path = data.photo_path || ''
        setStoredPhotoPath(path)
        if (path) {
          const signedUrl = await getSignedPhotoUrl(path)
          if (active) setPhotoPreviewUrl(signedUrl)
        }
      }

      setLoading(false)
    }

    loadProfile()

    return () => {
      active = false
    }
  }, [user])

  function handleFieldChange(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }))
    setSuccess('')
  }

  function handlePhotoSelected(event) {
    setError('')
    setSuccess('')

    const file = event.target.files?.[0]
    if (!file) return

    const validationError = validatePhotoFile(file)
    if (validationError) {
      setError(validationError)
      event.target.value = ''
      return
    }

    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)

    const preview = URL.createObjectURL(file)
    objectUrlRef.current = preview
    setPendingPhotoFile(file)
    setPhotoPreviewUrl(preview)
    setRemoveExistingPhoto(false)
  }

  function handleRemovePhoto() {
    setError('')
    setSuccess('')

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = ''
    }

    setPendingPhotoFile(null)
    setPhotoPreviewUrl('')
    setRemoveExistingPhoto(Boolean(storedPhotoPath))

    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleUnblock(blockRow) {
    setError('')
    setSuccess('')
    setUnblockingId(blockRow.id)
    try {
      await unblockUser(blockRow.id)
      setBlocks((prev) => prev.filter((item) => item.id !== blockRow.id))
      setSuccess('User unblocked.')
    } catch (err) {
      setError(err?.message || 'Could not unblock this user.')
    } finally {
      setUnblockingId('')
    }
  }

  function validateForm() {
    const cleanName = form.full_name.trim()
    const cleanCity = form.city.trim()
    const ageNum = Number(form.age)
    const budgetNum = Number(form.budget)

    if (cleanName.length < 2) {
      return 'Please enter your full name (at least 2 characters).'
    }
    if (!Number.isInteger(ageNum) || ageNum < 18 || ageNum > 100) {
      return 'Age must be a whole number between 18 and 100.'
    }
    if (cleanCity.length < 2) {
      return 'Please enter the city where you want to live.'
    }
    if (!Number.isFinite(budgetNum) || budgetNum <= 0 || budgetNum > 500000) {
      return 'Please enter a valid monthly budget between ₹1 and ₹5,00,000.'
    }
    if (form.about_me.length > 1000) {
      return 'About me must be 1,000 characters or fewer.'
    }
    return null
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const validationError = validateForm()
    if (validationError) {
      setError(validationError)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    setSaving(true)

    try {
      let nextPhotoPath = storedPhotoPath
      let pathToDeleteAfterSave = ''

      if (pendingPhotoFile) {
        nextPhotoPath = await uploadProfilePhoto(user.id, pendingPhotoFile)
        if (storedPhotoPath) pathToDeleteAfterSave = storedPhotoPath
      } else if (removeExistingPhoto && storedPhotoPath) {
        pathToDeleteAfterSave = storedPhotoPath
        nextPhotoPath = ''
      }

      const payload = {
        id: user.id,
        full_name: form.full_name.trim(),
        age: Number(form.age),
        gender: form.gender,
        city: form.city.trim(),
        locality: form.locality.trim(),
        budget: Math.round(Number(form.budget)),
        occupation: form.occupation.trim(),
        photo_path: nextPhotoPath,
        food_habit: form.food_habit,
        smoking: form.smoking,
        sleep_time: form.sleep_time,
        cleanliness: form.cleanliness,
        about_me: form.about_me.trim(),
      }

      const { error: saveError } = await supabase
        .from('profiles')
        .upsert(payload, { onConflict: 'id' })

      if (saveError) {
        if (pendingPhotoFile && nextPhotoPath) {
          await deleteProfilePhoto(nextPhotoPath)
        }
        throw saveError
      }

      if (pathToDeleteAfterSave) await deleteProfilePhoto(pathToDeleteAfterSave)

      setStoredPhotoPath(nextPhotoPath)
      setPendingPhotoFile(null)
      setRemoveExistingPhoto(false)
      setHasProfile(true)

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = ''
      }

      if (nextPhotoPath) {
        const freshUrl = await getSignedPhotoUrl(nextPhotoPath)
        setPhotoPreviewUrl(freshUrl)
      } else {
        setPhotoPreviewUrl('')
      }

      if (fileInputRef.current) fileInputRef.current.value = ''

      setSuccess('Profile saved.')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setError(err?.message || 'Something went wrong while saving your profile.')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        <p className="text-sm">Loading profile...</p>
      </div>
    )
  }

  const inputClasses =
    'mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

  return (
    <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Profile
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {hasProfile
              ? 'Update your details and lifestyle preferences.'
              : 'Complete your profile to unlock compatibility scores.'}
          </p>
        </div>

        {hasProfile && (
          <Link
            to="/browse"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            Browse flatmates
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-800"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {success}
          </span>
          <Link
            to="/browse"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            Browse
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Single calm, hairline-divided settings sheet */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 divide-y divide-zinc-200/70 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white"
      >
        {/* Photo */}
        <div className="p-6">
          <h2 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
            Photo
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Avatar src={photoPreviewUrl} name={form.full_name} size="xl" />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
                >
                  <Camera className="h-3.5 w-3.5 text-zinc-500" />
                  {photoPreviewUrl ? 'Change' : 'Upload photo'}
                </button>
                {photoPreviewUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>
              <p className="text-[11px] text-zinc-400">
                JPG, PNG, or WebP · Max 2 MB · Private to signed-in users
              </p>
              {pendingPhotoFile && (
                <p className="text-[11px] font-medium text-indigo-600">
                  Photo selected — click Save to upload
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Basic details */}
        <div className="p-6">
          <h2 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
            Basic details
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="full_name" className="block text-xs font-medium text-zinc-700">
                Full name <span className="text-rose-500">*</span>
              </label>
              <input
                id="full_name"
                type="text"
                value={form.full_name}
                onChange={(e) => handleFieldChange('full_name', e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className={inputClasses}
                required
              />
            </div>

            <div>
              <label htmlFor="age" className="block text-xs font-medium text-zinc-700">
                Age <span className="text-rose-500">*</span>
              </label>
              <input
                id="age"
                type="number"
                min="18"
                max="100"
                value={form.age}
                onChange={(e) => handleFieldChange('age', e.target.value)}
                placeholder="24"
                className={inputClasses}
                required
              />
            </div>

            <div>
              <label htmlFor="gender" className="block text-xs font-medium text-zinc-700">
                Gender <span className="text-rose-500">*</span>
              </label>
              <select
                id="gender"
                value={form.gender}
                onChange={(e) => handleFieldChange('gender', e.target.value)}
                className={inputClasses}
              >
                {GENDER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="occupation" className="block text-xs font-medium text-zinc-700">
                Occupation
              </label>
              <input
                id="occupation"
                type="text"
                value={form.occupation}
                onChange={(e) => handleFieldChange('occupation', e.target.value)}
                placeholder="Software Engineer, Designer, Student..."
                className={inputClasses}
              />
            </div>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-[11px] text-zinc-400">
            <Lock className="h-3 w-3 shrink-0" />
            <span>
              Your email (<span className="text-zinc-600">{user?.email}</span>) is private and
              never shared.
            </span>
          </p>
        </div>

        {/* Location & budget */}
        <div className="p-6">
          <h2 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
            Location & budget
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="city" className="block text-xs font-medium text-zinc-700">
                City <span className="text-rose-500">*</span>
              </label>
              <input
                id="city"
                type="text"
                list="common-cities"
                value={form.city}
                onChange={(e) => handleFieldChange('city', e.target.value)}
                placeholder="Bengaluru"
                className={inputClasses}
                required
              />
              <datalist id="common-cities">
                {COMMON_CITIES.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="locality" className="block text-xs font-medium text-zinc-700">
                Locality
              </label>
              <input
                id="locality"
                type="text"
                value={form.locality}
                onChange={(e) => handleFieldChange('locality', e.target.value)}
                placeholder="Indiranagar"
                className={inputClasses}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="budget" className="block text-xs font-medium text-zinc-700">
                Monthly rent budget (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-zinc-400">
                  ₹
                </span>
                <input
                  id="budget"
                  type="number"
                  min="1"
                  max="500000"
                  step="500"
                  value={form.budget}
                  onChange={(e) => handleFieldChange('budget', e.target.value)}
                  placeholder="15000"
                  className="w-full rounded-lg border border-zinc-200 bg-white py-2 pr-4 pl-8 text-sm tabular-nums text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  required
                />
              </div>
            </div>
          </div>
        </div>

        {/* Lifestyle */}
        <div className="space-y-5 p-6">
          <h2 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
            Lifestyle & habits
          </h2>
          <PillSelector
            label="Food preference"
            name="food_habit"
            options={FOOD_OPTIONS}
            value={form.food_habit}
            onChange={handleFieldChange}
          />
          <PillSelector
            label="Smoking"
            name="smoking"
            options={SMOKING_OPTIONS}
            value={form.smoking}
            onChange={handleFieldChange}
          />
          <PillSelector
            label="Sleep schedule"
            name="sleep_time"
            options={SLEEP_OPTIONS}
            value={form.sleep_time}
            onChange={handleFieldChange}
          />
          <PillSelector
            label="Cleanliness"
            name="cleanliness"
            options={CLEANLINESS_OPTIONS}
            value={form.cleanliness}
            onChange={handleFieldChange}
          />
        </div>

        {/* About */}
        <div className="p-6">
          <div className="flex items-center justify-between">
            <label
              htmlFor="about_me"
              className="text-xs font-semibold tracking-wide text-zinc-400 uppercase"
            >
              About me
            </label>
            <span className="text-[11px] tabular-nums text-zinc-400">
              {form.about_me.length}/1000
            </span>
          </div>
          <textarea
            id="about_me"
            rows={4}
            maxLength={1000}
            value={form.about_me}
            onChange={(e) => handleFieldChange('about_me', e.target.value)}
            placeholder="Share a bit about your routine, hobbies, and ideal home vibe..."
            className="mt-3 w-full resize-y rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        {/* Footer action bar */}
        <div className="flex items-center justify-end gap-2 bg-zinc-50/60 px-6 py-4">
          <Link
            to="/browse"
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {hasProfile ? 'Save changes' : 'Create profile'}
          </button>
        </div>
      </form>

      {/* Safety & Privacy */}
      <div className="mt-8 divide-y divide-zinc-200/70 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white">
        <div className="p-6">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-zinc-400 uppercase">
            <Ban className="h-3.5 w-3.5" />
            Blocked users ({blocks.length})
          </div>

          {blocks.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-400">You have not blocked anyone.</p>
          ) : (
            <ul className="mt-3 divide-y divide-zinc-100">
              {blocks.map((item) => {
                const shortId = `${item.blocked_id.slice(0, 6)}...${item.blocked_id.slice(-4)}`
                return (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-zinc-800">
                        Blocked user{' '}
                        <span className="font-mono text-[11px] font-normal text-zinc-400">
                          {shortId}
                        </span>
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {new Date(item.created_at).toLocaleDateString([], {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={unblockingId === item.id}
                      onClick={() => handleUnblock(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50"
                    >
                      {unblockingId === item.id && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      Unblock
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="p-6">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-zinc-400 uppercase">
            <Flag className="h-3.5 w-3.5" />
            Submitted reports ({reports.length})
          </div>

          {reports.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-400">No reports submitted.</p>
          ) : (
            <ul className="mt-3 divide-y divide-zinc-100">
              {reports.map((report) => (
                <li
                  key={report.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-zinc-800">
                      {getLabel(REPORT_REASONS, report.reason)}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {new Date(report.created_at).toLocaleDateString([], {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 capitalize">
                    {report.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
