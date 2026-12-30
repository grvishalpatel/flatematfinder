import { supabase } from './supabase.js'

/**
 * Determines the relationship state between the current user (`myId`) and `otherId`.
 * Returns `{ state, interest, match }`.
 *
 * Possible states:
 * - 'matched'
 * - 'incoming_pending'
 * - 'sent_pending'
 * - 'incoming_rejected'
 * - 'sent_rejected'
 * - 'none'
 */
export function getRelationship(otherId, interests = [], matches = [], myId) {
  const match = matches.find(
    (m) =>
      (m.user1_id === myId && m.user2_id === otherId) ||
      (m.user2_id === myId && m.user1_id === otherId),
  )

  if (match) {
    return { state: 'matched', interest: null, match }
  }

  const incoming = interests.find(
    (i) => i.sender_id === otherId && i.receiver_id === myId,
  )
  const sent = interests.find(
    (i) => i.sender_id === myId && i.receiver_id === otherId,
  )

  if (incoming?.status === 'pending') {
    return { state: 'incoming_pending', interest: incoming, match: null }
  }
  if (sent?.status === 'pending') {
    return { state: 'sent_pending', interest: sent, match: null }
  }
  if (incoming?.status === 'rejected') {
    return { state: 'incoming_rejected', interest: incoming, match: null }
  }
  if (sent?.status === 'rejected') {
    return { state: 'sent_rejected', interest: sent, match: null }
  }

  return { state: 'none', interest: null, match: null }
}

export async function sendInterest(senderId, receiverId) {
  const { data, error } = await supabase
    .from('interests')
    .insert({ sender_id: senderId, receiver_id: receiverId, status: 'pending' })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function respondToInterest(interestId, decision) {
  if (decision !== 'accepted' && decision !== 'rejected') {
    throw new Error('Invalid decision.')
  }

  const { data, error } = await supabase
    .from('interests')
    .update({ status: decision })
    .eq('id', interestId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function withdrawInterest(interestId) {
  const { error } = await supabase.from('interests').delete().eq('id', interestId)
  if (error) throw error
}

export async function findMatchWithUser(myId, otherId) {
  const user1 = myId < otherId ? myId : otherId
  const user2 = myId < otherId ? otherId : myId

  const { data, error } = await supabase
    .from('matches')
    .select('*')
    .eq('user1_id', user1)
    .eq('user2_id', user2)
    .maybeSingle()

  if (error) throw error
  return data
}
