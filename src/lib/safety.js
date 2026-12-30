import { supabase } from './supabase.js'

export async function blockUser(blockerId, blockedId) {
  const { data, error } = await supabase
    .from('blocks')
    .insert({ blocker_id: blockerId, blocked_id: blockedId })
    .select()
    .single()

  if (error) {
    // Handle duplicate block gracefully
    if (error.code === '23505') return null
    throw error
  }
  return data
}

export async function unblockUser(blockId) {
  const { error } = await supabase.from('blocks').delete().eq('id', blockId)
  if (error) throw error
}

export async function reportUser(reporterId, reportedId, reason, details = '') {
  const { data, error } = await supabase
    .from('reports')
    .insert({
      reporter_id: reporterId,
      reported_id: reportedId,
      reason,
      details: details.trim(),
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function fetchMyBlocks(userId) {
  const { data, error } = await supabase
    .from('blocks')
    .select('*')
    .eq('blocker_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data || []
}

export async function fetchMyReports(userId) {
  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('reporter_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data || []
}
