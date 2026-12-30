import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Flag,
  Loader2,
  MessageCircle,
  Send,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { supabase } from '../lib/supabase.js'
import { formatCurrency } from '../lib/constants.js'
import { getSignedPhotoUrls } from '../lib/storage.js'
import { calculateCompatibility } from '../lib/compatibility.js'
import Avatar from '../components/Avatar.jsx'
import CompatibilityBadge from '../components/CompatibilityBadge.jsx'
import ProfileDetailModal from '../components/ProfileDetailModal.jsx'
import SafetyModal from '../components/SafetyModal.jsx'

function formatMessageTime(isoString) {
  if (!isoString) return ''
  return new Date(isoString).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatDayLabel(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)

  if (date.toDateString() === today.toDateString()) return 'Today'
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'

  return date.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  })
}

export default function Chat() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedMatchId = searchParams.get('match') || ''

  const [myProfile, setMyProfile] = useState(null)
  const [conversations, setConversations] = useState([])
  const [photoUrls, setPhotoUrls] = useState({})
  const [loadingList, setLoadingList] = useState(true)
  const [listError, setListError] = useState('')

  const [messages, setMessages] = useState([])
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [chatError, setChatError] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [realtimeStatus, setRealtimeStatus] = useState('idle')
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [safetyModal, setSafetyModal] = useState({ mode: null, profile: null })

  const messagesEndRef = useRef(null)

  useEffect(() => {
    if (!user || !supabase) {
      setLoadingList(false)
      return undefined
    }

    let active = true

    async function loadMatches() {
      setLoadingList(true)
      setListError('')

      const [myRes, matchesRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase
          .from('matches')
          .select('*')
          .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
          .order('created_at', { ascending: false }),
      ])

      if (!active) return

      if (myRes.error || matchesRes.error) {
        setListError(
          matchesRes.error?.message || myRes.error?.message || 'Could not load your matches.',
        )
        setLoadingList(false)
        return
      }

      const matchRows = matchesRes.data || []
      const myProf = myRes.data || null
      setMyProfile(myProf)

      if (matchRows.length === 0) {
        setConversations([])
        setLoadingList(false)
        return
      }

      const otherIds = matchRows.map((m) =>
        m.user1_id === user.id ? m.user2_id : m.user1_id,
      )

      const { data: otherProfiles, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .in('id', otherIds)

      if (!active) return

      if (profileError) {
        setListError(profileError.message || 'Could not load matched profiles.')
        setLoadingList(false)
        return
      }

      const profileMap = {}
      const paths = []
      for (const p of otherProfiles || []) {
        profileMap[p.id] = p
        if (p.photo_path) paths.push(p.photo_path)
      }

      const convs = matchRows
        .map((match) => {
          const otherId = match.user1_id === user.id ? match.user2_id : match.user1_id
          const profile = profileMap[otherId]
          if (!profile) return null
          return {
            match,
            profile,
            compatibility: calculateCompatibility(myProf, profile),
          }
        })
        .filter(Boolean)

      if (paths.length > 0) {
        const urls = await getSignedPhotoUrls(paths)
        if (active) setPhotoUrls(urls)
      }

      setConversations(convs)
      setLoadingList(false)
    }

    loadMatches()

    return () => {
      active = false
    }
  }, [user])

  const selectedConversation = useMemo(() => {
    if (!requestedMatchId) return null
    return conversations.find((c) => c.match.id === requestedMatchId) || null
  }, [conversations, requestedMatchId])

  const selectedMatchId = selectedConversation?.match.id || ''

  useEffect(() => {
    if (!selectedMatchId || !supabase) {
      setMessages([])
      setRealtimeStatus('idle')
      return undefined
    }

    let active = true
    setLoadingMessages(true)
    setChatError('')
    setRealtimeStatus('idle')

    async function loadMessages() {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('match_id', selectedMatchId)
        .order('created_at', { ascending: true })

      if (!active) return

      if (error) {
        setChatError(error.message || 'Could not load messages for this chat.')
      } else {
        setMessages(data || [])
      }
      setLoadingMessages(false)
    }

    loadMessages()

    const channel = supabase
      .channel(`chat-match-${selectedMatchId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `match_id=eq.${selectedMatchId}`,
        },
        (payload) => {
          const incoming = payload.new
          if (!incoming?.id) return
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
          )
        },
      )
      .subscribe((status) => {
        if (!active) return
        if (status === 'SUBSCRIBED') setRealtimeStatus('live')
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeStatus('error')
        }
      })

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [selectedMatchId])

  useEffect(() => {
    if (!loadingMessages && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, loadingMessages])

  function selectMatch(matchId) {
    setChatError('')
    setSearchParams(matchId ? { match: matchId } : {})
  }

  function handleUserBlocked(blockedProfile) {
    setConversations((prev) => prev.filter((c) => c.profile.id !== blockedProfile.id))
    setShowProfileModal(false)
    setMessages([])
    setSearchParams({})
  }

  async function handleSend(event) {
    event.preventDefault()
    if (!selectedMatchId || !user || !supabase) return

    const content = draft.trim()
    if (!content) return
    if (content.length > 1000) {
      setChatError('Message must be 1,000 characters or fewer.')
      return
    }

    setSending(true)
    setChatError('')

    const { data, error } = await supabase
      .from('messages')
      .insert({
        match_id: selectedMatchId,
        sender_id: user.id,
        content,
      })
      .select()
      .single()

    setSending(false)

    if (error) {
      setChatError(error.message || 'Could not send message.')
      return
    }

    setDraft('')
    if (data?.id) {
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]))
    }
  }

  if (loadingList) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        <p className="text-sm">Loading conversations...</p>
      </div>
    )
  }

  if (listError) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-12">
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          {listError}
        </div>
      </section>
    )
  }

  if (conversations.length === 0) {
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-10 text-center">
          <MessageCircle className="mx-auto h-7 w-7 text-zinc-300" />
          <h1 className="mt-4 text-base font-semibold text-zinc-900">No chats yet</h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            Conversations unlock automatically once you and another flatmate mutually match.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Link
              to="/browse"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
            >
              Browse
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/matches"
              className="inline-flex items-center justify-center rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              Matches
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-6xl px-0 py-0 sm:px-6 sm:py-6">
      <div className="grid h-[calc(100vh-8rem)] min-h-[520px] overflow-hidden border-y border-zinc-200/80 bg-white sm:h-[calc(100vh-10rem)] sm:rounded-2xl sm:border lg:grid-cols-12">
        {/* Sidebar */}
        <aside
          className={`flex flex-col border-r border-zinc-200/70 lg:col-span-4 ${
            selectedConversation ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
            <h1 className="text-sm font-semibold text-zinc-900">Messages</h1>
            <span className="text-xs tabular-nums text-zinc-400">
              {conversations.length}
            </span>
          </div>

          <div className="flex-1 divide-y divide-zinc-100 overflow-y-auto">
            {conversations.map(({ match, profile, compatibility }) => {
              const active = selectedMatchId === match.id
              return (
                <button
                  key={match.id}
                  type="button"
                  onClick={() => selectMatch(match.id)}
                  className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors ${
                    active ? 'bg-indigo-50/60' : 'hover:bg-zinc-50'
                  }`}
                >
                  <Avatar
                    src={photoUrls[profile.photo_path] || ''}
                    name={profile.full_name}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`truncate text-sm font-medium ${
                          active ? 'text-indigo-700' : 'text-zinc-900'
                        }`}
                      >
                        {profile.full_name}
                      </p>
                      {compatibility && (
                        <span className="shrink-0 text-[11px] tabular-nums text-zinc-400">
                          {compatibility.total}%
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {profile.locality ? `${profile.locality}, ${profile.city}` : profile.city}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </aside>

        {/* Active conversation */}
        <div
          className={`flex flex-col lg:col-span-8 ${
            selectedConversation ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!selectedConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <MessageCircle className="h-7 w-7 text-zinc-300" />
              <h2 className="mt-3 text-sm font-semibold text-zinc-900">
                Select a conversation
              </h2>
              <p className="mt-1 max-w-xs text-xs text-zinc-400">
                Pick one of your mutual matches on the left to start chatting.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-zinc-100 bg-white px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => selectMatch('')}
                    aria-label="Back to matches"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 lg:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>

                  <Avatar
                    src={photoUrls[selectedConversation.profile.photo_path] || ''}
                    name={selectedConversation.profile.full_name}
                    size="sm"
                  />

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-sm font-semibold text-zinc-900">
                        {selectedConversation.profile.full_name}
                      </h2>
                      {realtimeStatus === 'live' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="Live" />
                      )}
                    </div>
                    <p className="truncate text-[11px] text-zinc-400">
                      {selectedConversation.profile.city} ·{' '}
                      {formatCurrency(selectedConversation.profile.budget)}/mo
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {selectedConversation.compatibility && (
                    <div className="hidden sm:block">
                      <CompatibilityBadge
                        score={selectedConversation.compatibility.total}
                        tone={selectedConversation.compatibility.tone}
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setSafetyModal({
                        mode: 'report',
                        profile: selectedConversation.profile,
                      })
                    }
                    title="Report or block user"
                    aria-label="Report or block user"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-400 transition hover:bg-amber-50 hover:text-amber-600"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowProfileModal(true)}
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
                  >
                    Profile
                  </button>
                </div>
              </div>

              {/* Message list */}
              <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#f7f2ea] px-4 py-5 sm:px-6">
                {loadingMessages ? (
                  <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <p className="text-sm font-medium text-zinc-700">
                      You matched with {selectedConversation.profile.full_name}
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-zinc-400">
                      Say hello and ask about localities, budget, or move-in dates.
                    </p>
                  </div>
                ) : (
                  messages.map((msg, index) => {
                    const isMine = msg.sender_id === user?.id
                    const currentDay = formatDayLabel(msg.created_at)
                    const prevDay =
                      index > 0 ? formatDayLabel(messages[index - 1].created_at) : null
                    const showDaySeparator = currentDay && currentDay !== prevDay

                    return (
                      <div key={msg.id}>
                        {showDaySeparator && (
                          <div className="my-4 flex justify-center">
                            <span className="text-[11px] font-medium text-zinc-400">
                              {currentDay}
                            </span>
                          </div>
                        )}
                        <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm sm:max-w-[68%] ${
                              isMine
                                ? 'rounded-br-sm bg-indigo-600 text-white'
                                : 'rounded-bl-sm border border-zinc-200/80 bg-white text-zinc-800'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                              {msg.content}
                            </p>
                            <p
                              className={`mt-1 text-right text-[10px] tabular-nums ${
                                isMine ? 'text-indigo-200' : 'text-zinc-400'
                              }`}
                            >
                              {formatMessageTime(msg.created_at)}
                            </p>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {chatError && (
                <div
                  role="alert"
                  className="border-t border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700"
                >
                  {chatError}
                </div>
              )}

              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-zinc-100 bg-white px-4 py-3 sm:px-5"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={1000}
                  placeholder={`Message ${selectedConversation.profile.full_name}...`}
                  className="flex-1 rounded-full border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Send message"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      <ProfileDetailModal
        profile={showProfileModal ? selectedConversation?.profile || null : null}
        photoUrl={
          selectedConversation?.profile?.photo_path
            ? photoUrls[selectedConversation.profile.photo_path] || ''
            : ''
        }
        compatibility={selectedConversation?.compatibility || null}
        onClose={() => setShowProfileModal(false)}
        onBlock={(target) => setSafetyModal({ mode: 'block', profile: target })}
        onReport={(target) => setSafetyModal({ mode: 'report', profile: target })}
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowProfileModal(false)}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              Close
            </button>
          </div>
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
