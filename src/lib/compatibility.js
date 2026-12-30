import {
  CLEANLINESS_OPTIONS,
  FOOD_OPTIONS,
  SLEEP_OPTIONS,
  SMOKING_OPTIONS,
  getLabel,
} from './constants.js'

const CLEANLINESS_ORDER = ['very_clean', 'moderate', 'relaxed']

/**
 * Computes a simple, rule-based compatibility score (0–100) between two profiles.
 * Returns null if either profile is missing. No AI or external API is used.
 */
export function calculateCompatibility(myProfile, otherProfile) {
  if (!myProfile || !otherProfile) return null

  const breakdown = []

  // 1. City (20 pts)
  const myCity = (myProfile.city || '').trim().toLowerCase()
  const otherCity = (otherProfile.city || '').trim().toLowerCase()
  const sameCity = Boolean(myCity && otherCity && myCity === otherCity)
  breakdown.push({
    key: 'city',
    label: 'City',
    score: sameCity ? 20 : 0,
    max: 20,
    note: sameCity ? `Both in ${otherProfile.city}` : 'Different cities',
  })

  // 2. Budget (25 pts)
  const myBudget = Number(myProfile.budget) || 0
  const otherBudget = Number(otherProfile.budget) || 0
  let budgetScore = 0
  let budgetNote = 'Budget not set'
  if (myBudget > 0 && otherBudget > 0) {
    const maxBudget = Math.max(myBudget, otherBudget)
    const diffRatio = Math.abs(myBudget - otherBudget) / maxBudget
    const diffPercent = Math.round(diffRatio * 100)
    if (diffRatio <= 0.1) {
      budgetScore = 25
      budgetNote = diffPercent === 0 ? 'Exact same budget' : `Within ${diffPercent}% of yours`
    } else if (diffRatio <= 0.25) {
      budgetScore = 15
      budgetNote = `Within ${diffPercent}% of yours`
    } else if (diffRatio <= 0.4) {
      budgetScore = 8
      budgetNote = `${diffPercent}% difference`
    } else {
      budgetScore = 0
      budgetNote = 'Budgets are far apart'
    }
  }
  breakdown.push({
    key: 'budget',
    label: 'Budget',
    score: budgetScore,
    max: 25,
    note: budgetNote,
  })

  // 3. Food habit (15 pts)
  const myFood = myProfile.food_habit
  const otherFood = otherProfile.food_habit
  let foodScore = 0
  let foodNote = 'Different preferences'
  if (myFood && myFood === otherFood) {
    foodScore = 15
    foodNote = `Both ${getLabel(FOOD_OPTIONS, otherFood).toLowerCase()}`
  } else if (
    (myFood === 'veg' && otherFood === 'vegan') ||
    (myFood === 'vegan' && otherFood === 'veg')
  ) {
    foodScore = 10
    foodNote = 'Closely compatible'
  } else if (myFood === 'eggetarian' || otherFood === 'eggetarian') {
    foodScore = 8
    foodNote = 'Mostly compatible'
  }
  breakdown.push({
    key: 'food_habit',
    label: 'Food habit',
    score: foodScore,
    max: 15,
    note: foodNote,
  })

  // 4. Smoking (15 pts)
  const mySmoke = myProfile.smoking
  const otherSmoke = otherProfile.smoking
  let smokeScore = 0
  let smokeNote = 'Different smoking habits'
  if (mySmoke && mySmoke === otherSmoke) {
    smokeScore = 15
    smokeNote = 'Exact match'
  } else if (mySmoke === 'occasionally' || otherSmoke === 'occasionally') {
    smokeScore = 6
    smokeNote = 'Partially compatible'
  }
  breakdown.push({
    key: 'smoking',
    label: 'Smoking',
    score: smokeScore,
    max: 15,
    note: smokeNote,
  })

  // 5. Sleep schedule (15 pts)
  const mySleep = myProfile.sleep_time
  const otherSleep = otherProfile.sleep_time
  let sleepScore = 0
  let sleepNote = 'Different schedules'
  if (mySleep && mySleep === otherSleep) {
    sleepScore = 15
    sleepNote = `Both ${getLabel(SLEEP_OPTIONS, otherSleep).toLowerCase()}`
  } else if (mySleep === 'flexible' || otherSleep === 'flexible') {
    sleepScore = 10
    sleepNote = 'Flexible schedule'
  }
  breakdown.push({
    key: 'sleep_time',
    label: 'Sleep time',
    score: sleepScore,
    max: 15,
    note: sleepNote,
  })

  // 6. Cleanliness (10 pts)
  const myCleanIdx = CLEANLINESS_ORDER.indexOf(myProfile.cleanliness)
  const otherCleanIdx = CLEANLINESS_ORDER.indexOf(otherProfile.cleanliness)
  let cleanScore = 0
  let cleanNote = 'Different expectations'
  if (myCleanIdx !== -1 && otherCleanIdx !== -1) {
    const distance = Math.abs(myCleanIdx - otherCleanIdx)
    if (distance === 0) {
      cleanScore = 10
      cleanNote = `Both ${getLabel(CLEANLINESS_OPTIONS, otherProfile.cleanliness).toLowerCase()}`
    } else if (distance === 1) {
      cleanScore = 5
      cleanNote = 'Close match'
    }
  }
  breakdown.push({
    key: 'cleanliness',
    label: 'Cleanliness',
    score: cleanScore,
    max: 10,
    note: cleanNote,
  })

  const total = breakdown.reduce((sum, item) => sum + item.score, 0)

  let tone = 'low'
  if (total >= 80) tone = 'high'
  else if (total >= 55) tone = 'medium'

  return { total, breakdown, tone }
}
