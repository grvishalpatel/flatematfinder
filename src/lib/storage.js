import { supabase } from './supabase.js'

const BUCKET = 'profile-photos'
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024 // 2 MB
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const EXT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function validatePhotoFile(file) {
  if (!file) return 'Please choose an image file.'
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    return 'Please upload a JPG, PNG, or WebP image.'
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return 'Image must be 2 MB or smaller.'
  }
  return null
}

/**
 * Uploads a photo inside the user's own folder: `<userId>/avatar-<timestamp>.<ext>`
 * so it passes Supabase Storage RLS rules.
 */
export async function uploadProfilePhoto(userId, file) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const validationError = validatePhotoFile(file)
  if (validationError) throw new Error(validationError)

  const ext = EXT_BY_MIME[file.type] || 'jpg'
  const filePath = `${userId}/avatar-${Date.now()}.${ext}`

  const { error } = await supabase.storage.from(BUCKET).upload(filePath, file, {
    contentType: file.type,
    upsert: false,
  })

  if (error) throw error
  return filePath
}

export async function deleteProfilePhoto(photoPath) {
  if (!supabase || !photoPath) return
  const { error } = await supabase.storage.from(BUCKET).remove([photoPath])
  if (error) {
    // Non-fatal cleanup error; don't block the user from saving their profile.
    console.warn('Could not delete old photo:', error.message)
  }
}

export async function getSignedPhotoUrl(photoPath, expiresInSeconds = 3600) {
  if (!supabase || !photoPath) return ''
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(photoPath, expiresInSeconds)

  if (error || !data?.signedUrl) return ''
  return data.signedUrl
}

/**
 * Batch-fetches signed URLs for multiple profile photo paths in one request.
 * Returns a plain object: { [photoPath]: signedUrl }.
 */
export async function getSignedPhotoUrls(photoPaths = [], expiresInSeconds = 3600) {
  if (!supabase) return {}
  const uniquePaths = [...new Set(photoPaths.filter(Boolean))]
  if (uniquePaths.length === 0) return {}

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(uniquePaths, expiresInSeconds)

  if (error || !Array.isArray(data)) return {}

  const urlMap = {}
  for (const item of data) {
    if (item?.path && item?.signedUrl) {
      urlMap[item.path] = item.signedUrl
    }
  }
  return urlMap
}
