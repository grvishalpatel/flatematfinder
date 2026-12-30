export const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'non_binary', label: 'Non-binary' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
]

export const FOOD_OPTIONS = [
  { value: 'veg', label: 'Veg' },
  { value: 'non_veg', label: 'Non-Veg' },
  { value: 'eggetarian', label: 'Eggetarian' },
  { value: 'vegan', label: 'Vegan' },
]

export const SMOKING_OPTIONS = [
  { value: 'no', label: 'Non-smoker' },
  { value: 'occasionally', label: 'Occasionally' },
  { value: 'yes', label: 'Smoker' },
]

export const SLEEP_OPTIONS = [
  { value: 'early_bird', label: 'Early bird' },
  { value: 'night_owl', label: 'Night owl' },
  { value: 'flexible', label: 'Flexible' },
]

export const CLEANLINESS_OPTIONS = [
  { value: 'very_clean', label: 'Very clean' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'relaxed', label: 'Relaxed' },
]

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'fake_profile', label: 'Fake or misleading profile' },
  { value: 'harassment', label: 'Harassment or abusive messages' },
  { value: 'inappropriate_content', label: 'Inappropriate content' },
  { value: 'other', label: 'Other' },
]

export const COMMON_CITIES = [
  'Bengaluru',
  'Mumbai',
  'Delhi',
  'Gurugram',
  'Noida',
  'Pune',
  'Hyderabad',
  'Chennai',
  'Kolkata',
  'Ahmedabad',
  'Jaipur',
  'Chandigarh',
]

export function getLabel(options, value, fallback = 'Not specified') {
  return options.find((item) => item.value === value)?.label ?? fallback
}

export function formatCurrency(amount) {
  if (amount == null || Number.isNaN(Number(amount))) return '₹0'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount))
}

export function getInitials(name) {
  if (!name || typeof name !== 'string') return '?'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}
