import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Heart,
  Inbox,
  Loader2,
  MapPin,
  MessageCircle,
  Send,
  Wallet,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { supabase } from '../lib/supabase.js'
import {
  FOOD_OPTIONS,
  GENDER_OPTIONS,
  SLEEP_OPTIONS,
  formatCurrency,
  getLabel,
} from '../lib/constants.js'
import { getSignedPhotoUrls } from '../lib/storage.js'
import { calculateCompatibility } from '../lib/compatibility.js'
import {
  findMatchWithUser,
  respondToInterest,
  withdrawInterest,
} from '../lib/relationships.js'
import Avatar from '../components/Avatar.jsx'
import CompatibilityBadge from '../components/CompatibilityBadge.jsx'
import ProfileDetailModal from '../components/ProfileDetailModal.jsx'
import SafetyModal from '../components/SafetyModal.jsx'

const STATUS_STYLE = {
  pending: 'bg-zinc-100 text-zinc-600',
  accepted: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-zinc-100 text-zinc-400',
}

const STATUS_LABEL = {
  pending: 'Pending',
  accepted: 'Accepted',
  rejected: 'Declined',
}

export default function Matches() {
  const { user } = useAuth()

  const [activeTab, setActiveTab] = useState('incoming')
  const [myProfile, setMyProfile] = useState(null)
  const [interests, setInterests] = useState([])
  const [matches, setMatches] = useState([])
  const [profilesById, setProfilesById] = useState({})
  const [photoUrls, setPhotoUrls] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [selectedProfile, setSelectedProfile] = useState(null)
  const [safetyModal, setSafetyModal] = useState({ mode: null, profile: null })

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false)
      return undefined
    }

    let active = true

    async function loadData() {
      setLoading(true)
      setError('')

      const [myRes, interestsRes, matchesRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase
          .from('interests')
          .select('*')
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .order('created_at', { ascending: false }),
        supabase
          .from('matches')
          .select('*')
          .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
          .order('created_at', { ascending: false }),
      ])

      if (!active) return

      const firstError = myRes.error || interestsRes.error || matchesRes.error
      if (firstError) {
        setError(firstError.message || 'Could not load your interests and matches.')
        setLoading(false)
        return
      }

      const interestRows = interestsRes.data || []
      const matchRows = matchesRes.data || []

      const otherIds = new Set()
      for (const row of interestRows) {
        otherIds.add(row.sender_id === user.id ? row.receiver_id : row.sender_id)
      }
      for (const row of matchRows) {
        otherIds.add(row.user1_id === user.id ? row.user2_id : row.user1_id)
      }

      const profileMap = {}
      let urls = {}

      if (otherIds.size > 0) {
        const { data: otherProfiles, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', [...otherIds])

        if (!active) return
        if (profileError) {
          setError(profileError.message || 'Could not load related profiles.')
          setLoading(false)
          return
        }

        const paths = []
        for (const p of otherProfiles || []) {
          profileMap[p.id] = p
          if (p.photo_path) paths.push(p.photo_path)
        }
        if (paths.length > 0) {
          urls = await getSignedPhotoUrls(paths)
        }
      }

      if (!active) return
      setMyProfile(myRes.data || null)
      setInterests(interestRows)
      setMatches(matchRows)
      setProfilesById(profileMap)
      setPhotoUrls(urls)

      const hasPendingIncoming = interestRows.some(
        (i) => i.receiver_id === user.id && i.status === 'pending',
      )
      if (!hasPendingIncoming && matchRows.length > 0) {
        setActiveTab('matches')
      }

      setLoading(false)
    }

    loadData()

    return () => {
      active = false
    }
  }, [user])

  const incomingItems = useMemo(
    () =>
      interests
        .filter((i) => i.receiver_id === user?.id && i.status === 'pending')
        .map((interest) => ({
          interest,
          profile: profilesById[interest.sender_id] || null,
        }))
        .filter((item) => item.profile),
    [interests, profilesById, user],
  )

  const sentItems = useMemo(
    () =>
      interests
        .filter((i) => i.sender_id === user?.id)
        .map((interest) => ({
          interest,
          profile: profilesById[interest.receiver_id] || null,
        }))
        .filter((item) => item.profile),
    [interests, profilesById, user],
  )

  const matchItems = useMemo(
    () =>
      matches
        .map((match) => {
          const otherId = match.user1_id === user?.id ? match.user2_id : match.user1_id
          return {
            match,
            profile: profilesById[otherId] || null,
          }
        })
        .filter((item) => item.profile),
    [matches, profilesById, user],
  )

  async function handleRespond(interest, profile, decision) {
    setError('')
    setNotice(null)
    setBusyId(interest.id)

    try {
      const updated = await respondToInterest(interest.id, decision)
      setInterests((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      )

      if (decision === 'accepted') {
        const newMatch = await findMatchWithUser(user.id, profile.id)
        if (newMatch) {
          setMatches((prev) =>
            prev.some((m) => m.id === newMatch.id) ? prev : [newMatch, ...prev],
          )
        }
        setNotice({
          text: `Matched with ${profile.full_name}. Chat is now unlocked.`,
          matchId: newMatch?.id || null,
        })
      } else {
        setNotice({
          text: `Declined interest from ${profile.full_name}.`,
          matchId: null,
        })
      }
    } catch (err) {
      setError(err?.message || 'Could not update this interest.')
    } finally {
      setBusyId('')
    }
  }

  async function handleWithdraw(interest, profile) {
    setError('')
    setNotice(null)
    setBusyId(interest.id)

    try {
      await withdrawInterest(interest.id)
      setInterests((prev) => prev.filter((item) => item.id !== interest.id))
      setNotice({
        text: `Cancelled interest to ${profile.full_name}.`,
        matchId: null,
      })
    } catch (err) {
      setError(err?.message || 'Could not cancel this interest.')
    } finally {
      setBusyId('')
    }
  }

  function handleUserBlocked(blockedProfile) {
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
    setProfilesById((prev) => {
      const next = { ...prev }
      delete next[blockedProfile.id]
      return next
    })
    setSelectedProfile(null)
    setNotice({
      text: `${blockedProfile.full_name} has been blocked. Unblock anytime in Profile.`,
      matchId: null,
    })
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        <p className="text-sm">Loading matches...</p>
      </div>
    )
  }

  const tabs = [
    { id: 'incoming', label: 'Incoming', count: incomingItems.length },
    { id: 'sent', label: 'Sent', count: sentItems.length },
    { id: 'matches', label: 'Matches', count: matchItems.length },
  ]

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Matches
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Chat unlocks only when both people accept.
          </p>
        </div>

        <Link
          to="/browse"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          Browse more
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Minimal underline tabs */}
      <div
        role="tablist"
        aria-label="Connections tabs"
        className="mt-6 flex gap-6 border-b border-zinc-200/80"
      >
        {tabs.map(({ id, label, count }) => {
          const active = activeTab === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`relative flex items-center gap-2 pb-3 text-sm font-medium transition-colors ${
                active ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
              }`}
            >
              {label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                  active
                    ? 'bg-indigo-50 font-semibold text-indigo-700'
                    : 'bg-zinc-100 text-zinc-500'
                }`}
              >
                {count}
              </span>
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-indigo-600" />
              )}
            </button>
          )
        })}
      </div>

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

      <div className="mt-6">
        {activeTab === 'incoming' &&
          (incomingItems.length === 0 ? (
            <EmptyCard
              icon={Inbox}
              title="No pending requests"
              description="New connection requests will appear here for you to accept or decline."
            />
          ) : (
            <div className="divide-y divide-zinc-200/70 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white">
              {incomingItems.map(({ interest, profile }) => {
                const compat = calculateCompatibility(myProfile, profile)
                const busy = busyId === interest.id
                return (
                  <article
                    key={interest.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3.5">
                      <Avatar
                        src={photoUrls[profile.photo_path] || ''}
                        name={profile.full_name}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[15px] font-semibold text-zinc-900">
                            {profile.full_name}
                            <span className="font-normal text-zinc-400">, {profile.age}</span>
                          </h2>
                          {compat && (
                            <CompatibilityBadge score={compat.total} tone={compat.tone} />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {profile.city} · {formatCurrency(profile.budget)}/mo ·{' '}
                          {getLabel(FOOD_OPTIONS, profile.food_habit)} ·{' '}
                          {getLabel(SLEEP_OPTIONS, profile.sleep_time)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedProfile(profile)}
                        className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRespond(interest, profile, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRespond(interest, profile, 'accepted')}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        Accept
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          ))}

        {activeTab === 'sent' &&
          (sentItems.length === 0 ? (
            <EmptyCard
              icon={Send}
              title="No sent interests yet"
              description="Connect with someone on Browse to see them listed here."
            />
          ) : (
            <div className="divide-y divide-zinc-200/70 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white">
              {sentItems.map(({ interest, profile }) => {
                const compat = calculateCompatibility(myProfile, profile)
                const busy = busyId === interest.id
                const matchedRow = matches.find(
                  (m) =>
                    (m.user1_id === user?.id && m.user2_id === profile.id) ||
                    (m.user2_id === user?.id && m.user1_id === profile.id),
                )
                return (
                  <article
                    key={interest.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3.5">
                      <Avatar
                        src={photoUrls[profile.photo_path] || ''}
                        name={profile.full_name}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[15px] font-semibold text-zinc-900">
                            {profile.full_name}
                            <span className="font-normal text-zinc-400">, {profile.age}</span>
                          </h2>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              STATUS_STYLE[interest.status] || STATUS_STYLE.pending
                            }`}
                          >
                            {interest.status === 'pending' && <Clock className="h-3 w-3" />}
                            {STATUS_LABEL[interest.status] || interest.status}
                          </span>
                          {compat && (
                            <CompatibilityBadge score={compat.total} tone={compat.tone} />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {profile.city} · {formatCurrency(profile.budget)}/mo
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedProfile(profile)}
                        className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
                      >
                        View
                      </button>
                      {interest.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleWithdraw(interest, profile)}
                          className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      )}
                      {interest.status === 'accepted' && (
                        <Link
                          to={matchedRow ? `/chat?match=${matchedRow.id}` : '/chat'}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Chat
                        </Link>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          ))}

        {activeTab === 'matches' &&
          (matchItems.length === 0 ? (
            <EmptyCard
              icon={Heart}
              title="No mutual matches yet"
              description="Accept an incoming request or wait for someone to accept yours to unlock chat."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {matchItems.map(({ match, profile }) => {
                const compat = calculateCompatibility(myProfile, profile)
                return (
                  <article
                    key={match.id}
                    className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-5 transition hover:border-zinc-300"
                  >
                    <div>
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
                              <span className="font-normal text-zinc-400">
                                , {profile.age}
                              </span>
                            </h2>
                            <p className="truncate text-xs text-zinc-500">
                              {profile.occupation || getLabel(GENDER_OPTIONS, profile.gender)}
                            </p>
                          </div>
                        </div>
                        {compat && (
                          <CompatibilityBadge score={compat.total} tone={compat.tone} />
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                          {profile.locality ? `${profile.locality}, ${profile.city}` : profile.city}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Wallet className="h-3.5 w-3.5 text-zinc-400" />
                          {formatCurrency(profile.budget)}/mo
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center gap-2 border-t border-zinc-100 pt-4">
                      <button
                        type="button"
                        onClick={() => setSelectedProfile(profile)}
                        className="rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 sm:text-sm"
                      >
                        View
                      </button>
                      <Link
                        to={`/chat?match=${match.id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 sm:text-sm"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Chat
                      </Link>
                    </div>
                  </article>
                )
              })}
            </div>
          ))}
      </div>

      <ProfileDetailModal
        profile={selectedProfile}
        photoUrl={
          selectedProfile?.photo_path ? photoUrls[selectedProfile.photo_path] || '' : ''
        }
        compatibility={calculateCompatibility(myProfile, selectedProfile)}
        onClose={() => setSelectedProfile(null)}
        onBlock={(target) => setSafetyModal({ mode: 'block', profile: target })}
        onReport={(target) => setSafetyModal({ mode: 'report', profile: target })}
        footer={
          selectedProfile && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
              >
                Close
              </button>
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

function EmptyCard({ icon: Icon, title, description }) {
  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white px-6 py-16 text-center">
      <Icon className="mx-auto h-6 w-6 text-zinc-300" />
      <h2 className="mt-3 text-sm font-semibold text-zinc-900">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-500">{description}</p>
      <Link
        to="/browse"
        className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
      >
        Browse flatmates
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  )
}
