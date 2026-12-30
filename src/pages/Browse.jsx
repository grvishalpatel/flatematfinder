import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { supabase } from '../lib/supabase.js'
import {
  CLEANLINESS_OPTIONS,
  FOOD_OPTIONS,
  GENDER_OPTIONS,
  SLEEP_OPTIONS,
  SMOKING_OPTIONS,
  formatCurrency,
  getLabel,
} from '../lib/constants.js'
import { getSignedPhotoUrls } from '../lib/storage.js'
import { calculateCompatibility } from '../lib/compatibility.js'
import {
  findMatchWithUser,
  getRelationship,
  respondToInterest,
  sendInterest,
  withdrawInterest,
} from '../lib/relationships.js'
import Avatar from '../components/Avatar.jsx'
import CompatibilityBadge from '../components/CompatibilityBadge.jsx'
import ProfileDetailModal from '../components/ProfileDetailModal.jsx'
import SafetyModal from '../components/SafetyModal.jsx'

const DEFAULT_FILTERS = {
  city: '',
  minBudget: '',
  maxBudget: '',
  gender: '',
  food_habit: '',
  smoking: '',
  sleep_time: '',
  cleanliness: '',
  sortBy: 'match',
}

export default function Browse() {
  const { user } = useAuth()

  const [myProfile, setMyProfile] = useState(null)
  const [profiles, setProfiles] = useState([])
  const [interests, setInterests] = useState([])
  const [matches, setMatches] = useState([])
  const [photoUrls, setPhotoUrls] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)
  const [busyUserId, setBusyUserId] = useState('')

  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [showFilters, setShowFilters] = useState(false)
  const [selectedProfile, setSelectedProfile] = useState(null)
  const [safetyModal, setSafetyModal] = useState({ mode: null, profile: null })

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false)
      return undefined
    }

    let active = true

    async function loadBrowseData() {
      setLoading(true)
      setError('')

      const [myRes, othersRes, interestsRes, matchesRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase
          .from('profiles')
          .select('*')
          .neq('id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('interests')
          .select('*')
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`),
        supabase
          .from('matches')
          .select('*')
          .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`),
      ])

      if (!active) return

      const firstError =
        myRes.error || othersRes.error || interestsRes.error || matchesRes.error
      if (firstError) {
        setError(firstError.message || 'Could not load flatmate profiles.')
        setLoading(false)
        return
      }

      const otherProfiles = othersRes.data || []
      setMyProfile(myRes.data || null)
      setProfiles(otherProfiles)
      setInterests(interestsRes.data || [])
      setMatches(matchesRes.data || [])

      const paths = otherProfiles.map((p) => p.photo_path).filter(Boolean)
      if (paths.length > 0) {
        const urls = await getSignedPhotoUrls(paths)
        if (active) setPhotoUrls(urls)
      }

      setLoading(false)
    }

    loadBrowseData()

    return () => {
      active = false
    }
  }, [user])

  async function handleSendInterest(otherProfile) {
    if (!myProfile) {
      setError('Please create your profile first before sending interest.')
      return
    }
    setError('')
    setNotice(null)
    setBusyUserId(otherProfile.id)

    try {
      const created = await sendInterest(user.id, otherProfile.id)
      setInterests((prev) => [...prev, created])
      setNotice({ text: `Interest sent to ${otherProfile.full_name}.`, matchId: null })
    } catch (err) {
      setError(err?.message || 'Could not send interest.')
    } finally {
      setBusyUserId('')
    }
  }

  async function handleRespond(otherProfile, interest, decision) {
    setError('')
    setNotice(null)
    setBusyUserId(otherProfile.id)

    try {
      const updated = await respondToInterest(interest.id, decision)
      setInterests((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      )

      if (decision === 'accepted') {
        const newMatch = await findMatchWithUser(user.id, otherProfile.id)
        if (newMatch) {
          setMatches((prev) =>
            prev.some((m) => m.id === newMatch.id) ? prev : [...prev, newMatch],
          )
        }
        setNotice({
          text: `Matched with ${otherProfile.full_name}. Chat is now unlocked.`,
          matchId: newMatch?.id || null,
        })
      } else {
        setNotice({
          text: `Declined interest from ${otherProfile.full_name}.`,
          matchId: null,
        })
      }
    } catch (err) {
      setError(err?.message || 'Could not update interest.')
    } finally {
      setBusyUserId('')
    }
  }

  async function handleWithdraw(otherProfile, interest) {
    setError('')
    setNotice(null)
    setBusyUserId(otherProfile.id)

    try {
      await withdrawInterest(interest.id)
      setInterests((prev) => prev.filter((item) => item.id !== interest.id))
      setNotice({
        text: `Cancelled interest to ${otherProfile.full_name}.`,
        matchId: null,
      })
    } catch (err) {
      setError(err?.message || 'Could not cancel interest.')
    } finally {
      setBusyUserId('')
    }
  }

  function handleUserBlocked(blockedProfile) {
    setProfiles((prev) => prev.filter((p) => p.id !== blockedProfile.id))
    setInterests((prev) =>
      prev.filter(
        (i) => i.sender_id !== blockedProfile.id && i.receiver_id !== blockedProfile.id,
      ),
    )
    setMatches((prev) =>
      prev.filter(
        (m) => m.user1_id !== blockedProfile.id && m.user2_id !== blockedProfile.id,
      ),
    )
    setSelectedProfile(null)
    setNotice({
      text: `${blockedProfile.full_name} has been blocked. Unblock anytime in Profile.`,
      matchId: null,
    })
  }

  const cityOptions = useMemo(() => {
    const map = new Map()
    for (const p of profiles) {
      const trimmed = (p.city || '').trim()
      if (trimmed) map.set(trimmed.toLowerCase(), trimmed)
    }
    return [...map.values()].sort((a, b) => a.localeCompare(b))
  }, [profiles])

  const filteredItems = useMemo(() => {
    const cityQuery = filters.city.trim().toLowerCase()
    const minBudget = filters.minBudget !== '' ? Number(filters.minBudget) : null
    const maxBudget = filters.maxBudget !== '' ? Number(filters.maxBudget) : null

    const items = profiles
      .map((profile) => ({
        profile,
        compatibility: calculateCompatibility(myProfile, profile),
        relationship: getRelationship(profile.id, interests, matches, user?.id),
      }))
      .filter(({ profile }) => {
        if (cityQuery) {
          const matchesCity = (profile.city || '').toLowerCase().includes(cityQuery)
          const matchesLocality = (profile.locality || '').toLowerCase().includes(cityQuery)
          if (!matchesCity && !matchesLocality) return false
        }
        if (minBudget != null && !Number.isNaN(minBudget) && profile.budget < minBudget) {
          return false
        }
        if (maxBudget != null && !Number.isNaN(maxBudget) && profile.budget > maxBudget) {
          return false
        }
        if (filters.gender && profile.gender !== filters.gender) return false
        if (filters.food_habit && profile.food_habit !== filters.food_habit) return false
        if (filters.smoking && profile.smoking !== filters.smoking) return false
        if (filters.sleep_time && profile.sleep_time !== filters.sleep_time) return false
        if (filters.cleanliness && profile.cleanliness !== filters.cleanliness) return false
        return true
      })

    items.sort((a, b) => {
      if (filters.sortBy === 'budget_asc') return a.profile.budget - b.profile.budget
      if (filters.sortBy === 'budget_desc') return b.profile.budget - a.profile.budget
      if (filters.sortBy === 'newest') {
        return new Date(b.profile.created_at) - new Date(a.profile.created_at)
      }
      const scoreA = a.compatibility?.total ?? -1
      const scoreB = b.compatibility?.total ?? -1
      if (scoreB !== scoreA) return scoreB - scoreA
      return new Date(b.profile.created_at) - new Date(a.profile.created_at)
    })

    return items
  }, [profiles, myProfile, interests, matches, user, filters])

  const activeFilterCount = useMemo(() => {
    const keys = [
      'city',
      'minBudget',
      'maxBudget',
      'gender',
      'food_habit',
      'smoking',
      'sleep_time',
      'cleanliness',
    ]
    return keys.filter((key) => String(filters[key]).trim() !== '').length
  }, [filters])

  const secondaryFilterCount = useMemo(() => {
    const keys = [
      'minBudget',
      'maxBudget',
      'gender',
      'food_habit',
      'smoking',
      'sleep_time',
      'cleanliness',
    ]
    return keys.filter((key) => String(filters[key]).trim() !== '').length
  }, [filters])

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  function clearFilters() {
    setFilters((prev) => ({ ...DEFAULT_FILTERS, sortBy: prev.sortBy }))
  }

  function renderRelationshipActions(profile, relationship, compact = true) {
    const busy = busyUserId === profile.id

    if (relationship.state === 'matched') {
      return (
        <Link
          to={relationship.match ? `/chat?match=${relationship.match.id}` : '/chat'}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 sm:text-sm ${
            compact ? 'flex-1' : 'w-full sm:w-auto sm:px-5'
          }`}
        >
          <MessageCircle className="h-3.5 w-3.5" />
          Chat
        </Link>
      )
    }

    if (relationship.state === 'incoming_pending') {
      return (
        <div className={`flex items-center gap-1.5 ${compact ? 'flex-1' : 'w-full sm:w-auto'}`}>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleRespond(profile, relationship.interest, 'accepted')}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Accept
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleRespond(profile, relationship.interest, 'rejected')}
            aria-label="Decline interest"
            className="inline-flex h-[34px] items-center justify-center rounded-lg border border-zinc-200 px-2.5 text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-900 disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )
    }

    if (relationship.state === 'sent_pending') {
      return (
        <div className={`flex items-center gap-1.5 ${compact ? 'flex-1' : 'w-full sm:w-auto'}`}>
          <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-600">
            <Clock className="h-3.5 w-3.5" />
            Pending
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleWithdraw(profile, relationship.interest)}
            className="rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-medium text-zinc-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      )
    }

    if (
      relationship.state === 'sent_rejected' ||
      relationship.state === 'incoming_rejected'
    ) {
      return (
        <span
          className={`inline-flex items-center justify-center rounded-lg bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-400 ${
            compact ? 'flex-1' : 'w-full sm:w-auto'
          }`}
        >
          Declined
        </span>
      )
    }

    return (
      <button
        type="button"
        disabled={busy || !myProfile}
        onClick={() => handleSendInterest(profile)}
        title={!myProfile ? 'Complete your profile first' : undefined}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm ${
          compact ? 'flex-1' : 'w-full sm:w-auto sm:px-5'
        }`}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Heart className="h-3.5 w-3.5" />}
        Connect
      </button>
    )
  }

  const fieldClasses =
    'mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        <p className="text-sm">Loading flatmates...</p>
      </div>
    )
  }

  const selectedLiveItem = selectedProfile
    ? {
        profile: selectedProfile,
        compatibility: calculateCompatibility(myProfile, selectedProfile),
        relationship: getRelationship(selectedProfile.id, interests, matches, user?.id),
      }
    : null

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Minimal header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Browse
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            <span className="tabular-nums">{filteredItems.length}</span>{' '}
            {filteredItems.length === 1 ? 'profile' : 'profiles'}
            {myProfile ? ' · Ranked by compatibility' : ''}
          </p>
        </div>

        {/* Sleek single-row toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              list="browse-city-options"
              aria-label="Search city or locality"
              value={filters.city}
              onChange={(e) => updateFilter('city', e.target.value)}
              placeholder="City or locality"
              className="w-full rounded-lg border border-zinc-200 bg-white py-2 pr-3 pl-9 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
            <datalist id="browse-city-options">
              {cityOptions.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
              showFilters || secondaryFilterCount > 0
                ? 'border-indigo-200 bg-indigo-50/70 text-indigo-700'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
            {secondaryFilterCount > 0 && (
              <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-semibold text-white">
                {secondaryFilterCount}
              </span>
            )}
          </button>

          <select
            aria-label="Sort profiles"
            value={filters.sortBy}
            onChange={(e) => updateFilter('sortBy', e.target.value)}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          >
            <option value="match">Best match</option>
            <option value="budget_asc">Budget: Low → High</option>
            <option value="budget_desc">Budget: High → Low</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      {/* Collapsible filter drawer */}
      {showFilters && (
        <div className="mt-4 rounded-xl border border-zinc-200/80 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">
              Refine results
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="filter-min-budget" className="text-xs font-medium text-zinc-600">
                  Min ₹
                </label>
                <input
                  id="filter-min-budget"
                  type="number"
                  min="0"
                  step="1000"
                  value={filters.minBudget}
                  onChange={(e) => updateFilter('minBudget', e.target.value)}
                  placeholder="5000"
                  className={fieldClasses}
                />
              </div>
              <div>
                <label htmlFor="filter-max-budget" className="text-xs font-medium text-zinc-600">
                  Max ₹
                </label>
                <input
                  id="filter-max-budget"
                  type="number"
                  min="0"
                  step="1000"
                  value={filters.maxBudget}
                  onChange={(e) => updateFilter('maxBudget', e.target.value)}
                  placeholder="25000"
                  className={fieldClasses}
                />
              </div>
            </div>

            <div>
              <label htmlFor="filter-gender" className="text-xs font-medium text-zinc-600">
                Gender
              </label>
              <select
                id="filter-gender"
                value={filters.gender}
                onChange={(e) => updateFilter('gender', e.target.value)}
                className={fieldClasses}
              >
                <option value="">Any</option>
                {GENDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-food" className="text-xs font-medium text-zinc-600">
                Food habit
              </label>
              <select
                id="filter-food"
                value={filters.food_habit}
                onChange={(e) => updateFilter('food_habit', e.target.value)}
                className={fieldClasses}
              >
                <option value="">Any</option>
                {FOOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-smoking" className="text-xs font-medium text-zinc-600">
                Smoking
              </label>
              <select
                id="filter-smoking"
                value={filters.smoking}
                onChange={(e) => updateFilter('smoking', e.target.value)}
                className={fieldClasses}
              >
                <option value="">Any</option>
                {SMOKING_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-sleep" className="text-xs font-medium text-zinc-600">
                Sleep schedule
              </label>
              <select
                id="filter-sleep"
                value={filters.sleep_time}
                onChange={(e) => updateFilter('sleep_time', e.target.value)}
                className={fieldClasses}
              >
                <option value="">Any</option>
                {SLEEP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-cleanliness" className="text-xs font-medium text-zinc-600">
                Cleanliness
              </label>
              <select
                id="filter-cleanliness"
                value={filters.cleanliness}
                onChange={(e) => updateFilter('cleanliness', e.target.value)}
                className={fieldClasses}
              >
                <option value="">Any</option>
                {CLEANLINESS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Onboarding hint if profile incomplete */}
      {!myProfile && (
        <div className="mt-5 flex flex-col justify-between gap-3 rounded-xl border border-indigo-200/70 bg-indigo-50/50 px-4 py-3 text-sm text-indigo-900 sm:flex-row sm:items-center">
          <p>Complete your profile to unlock compatibility scores and send interests.</p>
          <Link
            to="/profile"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
          >
            Set up profile
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-800"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {notice.text}
          </span>
          {notice.matchId && (
            <Link
              to={`/chat?match=${notice.matchId}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
            >
              Open chat
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      {/* Profile cards */}
      {profiles.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-zinc-200/80 bg-white px-6 py-20 text-center">
          <Users className="mx-auto h-7 w-7 text-zinc-300" />
          <h2 className="mt-3 text-base font-semibold text-zinc-900">
            No other flatmates yet
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-500">
            Once other members complete their profiles, they will appear here.
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-zinc-200/80 bg-white px-6 py-20 text-center">
          <h2 className="text-base font-semibold text-zinc-900">No matches found</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Try clearing one or two filters to see more profiles.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map(({ profile, compatibility, relationship }) => (
            <article
              key={profile.id}
              className="group flex flex-col rounded-2xl border border-zinc-200/80 bg-white p-5 transition hover:border-zinc-300"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    src={photoUrls[profile.photo_path] || ''}
                    name={profile.full_name}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h2 className="truncate text-[15px] font-semibold text-zinc-900">
                      {profile.full_name}
                      <span className="font-normal text-zinc-400">, {profile.age}</span>
                    </h2>
                    <p className="truncate text-xs text-zinc-500">
                      {profile.occupation || getLabel(GENDER_OPTIONS, profile.gender)}
                    </p>
                  </div>
                </div>
                {compatibility && (
                  <CompatibilityBadge
                    score={compatibility.total}
                    tone={compatibility.tone}
                  />
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
                <span className="inline-flex min-w-0 items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  <span className="truncate">
                    {profile.locality ? `${profile.locality}, ${profile.city}` : profile.city}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 font-medium tabular-nums text-zinc-800">
                  <Wallet className="h-3.5 w-3.5 text-zinc-400" />
                  {formatCurrency(profile.budget)}/mo
                </span>
              </div>

              <p className="mt-3 line-clamp-2 flex-1 text-xs leading-relaxed text-zinc-500">
                {profile.about_me?.trim() || 'No bio added yet.'}
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5 text-[11px] text-zinc-500">
                <span className="rounded-md bg-zinc-50 px-2 py-0.5 ring-1 ring-zinc-200/70">
                  {getLabel(FOOD_OPTIONS, profile.food_habit)}
                </span>
                <span className="rounded-md bg-zinc-50 px-2 py-0.5 ring-1 ring-zinc-200/70">
                  {getLabel(SMOKING_OPTIONS, profile.smoking)}
                </span>
                <span className="rounded-md bg-zinc-50 px-2 py-0.5 ring-1 ring-zinc-200/70">
                  {getLabel(SLEEP_OPTIONS, profile.sleep_time)}
                </span>
                <span className="rounded-md bg-zinc-50 px-2 py-0.5 ring-1 ring-zinc-200/70">
                  {getLabel(CLEANLINESS_OPTIONS, profile.cleanliness)}
                </span>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-zinc-100 pt-4">
                <button
                  type="button"
                  onClick={() => setSelectedProfile(profile)}
                  className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 sm:text-sm"
                >
                  View
                </button>
                {renderRelationshipActions(profile, relationship, true)}
              </div>
            </article>
          ))}
        </div>
      )}

      <ProfileDetailModal
        profile={selectedLiveItem?.profile || null}
        photoUrl={
          selectedLiveItem?.profile?.photo_path
            ? photoUrls[selectedLiveItem.profile.photo_path] || ''
            : ''
        }
        compatibility={selectedLiveItem?.compatibility || null}
        onClose={() => setSelectedProfile(null)}
        onBlock={(target) => setSafetyModal({ mode: 'block', profile: target })}
        onReport={(target) => setSafetyModal({ mode: 'report', profile: target })}
        footer={
          selectedLiveItem && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
              >
                Close
              </button>
              {renderRelationshipActions(
                selectedLiveItem.profile,
                selectedLiveItem.relationship,
                false,
              )}
            </div>
          )
        }
      />

      <SafetyModal
        mode={safetyModal.mode}
        targetProfile={safetyModal.profile}
        currentUserId={user?.id}
        onClose={() => setSafetyModal({ mode: null, profile: null })}
        onBlocked={handleUserBlocked}
      />
    </section>
  )
}
