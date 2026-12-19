/**
 * Unified GetVia category taxonomy (Auxxbay PDF Tier 1–3 + GetVia extras).
 * Parents only — no subcategories.
 *
 * Remap defaults (approved):
 * - Finance / Finanace & Insurance → Retail & Daily Needs
 * - Marketing / Media & Advertising → Education & Technology
 * - Technology & IT → Education & Technology
 * - Travel & Tourism → Automobile & Travel
 * - Daily Needs → Retail & Daily Needs
 * - Daily Food & Quick Bites → Food & Dining
 * - Professionals → Retail & Daily Needs
 * - Local Shops & Services → Retail & Daily Needs
 * - Fashion & Accessories → Personal Care & Beauty
 * - Stays & Rentals → Property & Real Estate
 */

import { slugifyParam } from '../utils/categorySlug.js'

/** @typedef {{
 *   name: string,
 *   slug: string,
 *   tier: 1 | 2 | 3 | 0,
 *   icon: string,
 *   description: string,
 *   showInDailyNeeds: boolean,
 *   retain: boolean,
 * }} TaxonomyCategory */

function cat(name, tier, icon, description, showInDailyNeeds, retain = false, slugOverride = null) {
  return {
    name,
    slug: slugOverride || slugifyParam(name),
    tier,
    icon,
    description,
    showInDailyNeeds,
    retain,
  }
}

/** @type {TaxonomyCategory[]} */
export const UNIFIED_CATEGORY_TAXONOMY = [
  // —— Tier 1 ——
  cat(
    'Personal Care & Beauty',
    1,
    'scissors',
    'Salons, spas, grooming, and beauty specialists.',
    false,
  ),
  cat(
    'Clinics & Healthcare',
    1,
    'hospital',
    'Trusted clinics, diagnostics, and wellness care.',
    true,
  ),
  cat(
    'Food & Dining',
    1,
    'utensils',
    'Cafés, restaurants, bakeries, cloud kitchens, and everyday eateries.',
    true,
  ),

  // —— Tier 2 ——
  cat(
    'Home & Repair Services',
    2,
    'wrench',
    'Electricians, plumbers, cleaning, and home maintenance.',
    false,
  ),
  cat(
    'Fitness & Training',
    2,
    'dumbbell',
    'Gyms, yoga, sports coaching, and fitness programs.',
    true,
  ),
  cat(
    'Education & Technology',
    2,
    'book',
    'Tuition, coaching, skills, early learning, IT services, and software.',
    true,
    false,
    'education-learning',
  ),
  cat(
    'Retail & Daily Needs',
    2,
    'shopping-bag',
    'Retail specialty stores, groceries, medical shops, and everyday household needs.',
    true,
    false,
    'retail',
  ),

  // —— Tier 3 ——
  cat(
    'Automobile & Travel',
    3,
    'car',
    'Vehicle service, fuel, spare parts, transport, travel bookings, and tourism.',
    false,
    false,
    'automobile-utility',
  ),

  // —— GetVia retained extras ——
  cat(
    'Property & Real Estate',
    0,
    'house',
    'Property listings and real estate services.',
    false,
    true,
  ),
  cat(
    'Event Management',
    0,
    'rings',
    'Bridal, decoration, and wedding rental services.',
    false,
    true,
    'wedding-services',
  ),
]

/** Parents to soft-archive after migration (zero-usage / superseded). */
export const CATEGORIES_TO_ARCHIVE = [
  'Internet & Wifi Services',
  'Laundry Services',
  'Music & Entertainment',
  'Packers & Movers',
  'Pet Services',
  'Photography & Media',
  'Printing & Design',
  'Rental Services',
  'Social & Community Services',
  'Sports Clubs',
  'Temple & Religious Services',
  'Tours & Adventures',
  'Water Services',
  'Fitness Products',
  'Home Decor & Lightening',
  'Home Decor & Lighting',
  'Technology & IT',
  'Travel & Tourism',
  'Daily Needs',
  'Daily Food & Quick Bites',
  'Professionals',
  'Local Shops & Services',
  'Fashion & Accessories',
  'Stays & Rentals',
]

/**
 * Rename map: existing DB name → canonical taxonomy name.
 * Applied before upsert so ObjectIds are preserved.
 */
export const CATEGORY_RENAME_MAP = {
  'Maintenance Services': 'Home & Repair Services',
  'Automobile & Transport': 'Automobile & Travel',
  'Automobile & Utility': 'Automobile & Travel',
  'Shopping & Retail': 'Retail & Daily Needs',
  Retail: 'Retail & Daily Needs',
  'Retail & Daily': 'Retail & Daily Needs',
  'Education & Learning': 'Education & Technology',
  'Wedding Services': 'Event Management',
  'Travel &Tourism': 'Automobile & Travel',
  'Travel & Tourism': 'Automobile & Travel',
  'Home Decor & Lightening': 'Home Decor & Lighting',
}

/**
 * Orphan business remap: old category name (case-insensitive) → { category }.
 * Nested keys are legacy subcategory titles used only for lookup; all resolve to a parent.
 */
export const ORPHAN_BUSINESS_REMAP = {
  Shopping: {
    Clothing: { category: 'Personal Care & Beauty' },
    'Grocery store': { category: 'Retail & Daily Needs' },
    Supermarket: { category: 'Retail & Daily Needs' },
    default: { category: 'Retail & Daily Needs' },
  },
  Marketing: {
    'Digital Marketing': { category: 'Education & Technology' },
    default: { category: 'Education & Technology' },
  },
  'Fashion & Clothing': {
    "Men's Fashion": { category: 'Personal Care & Beauty' },
    "Men’s Fashion": { category: 'Personal Care & Beauty' },
    default: { category: 'Personal Care & Beauty' },
  },
  'Food & Restaurants': {
    Cafes: { category: 'Food & Dining' },
    Cafés: { category: 'Food & Dining' },
    default: { category: 'Food & Dining' },
  },
  'Media & Advertising': {
    'Digital Promotions': { category: 'Education & Technology' },
    default: { category: 'Education & Technology' },
  },
  'Financial Services': {
    Banks: { category: 'Retail & Daily Needs' },
    default: { category: 'Retail & Daily Needs' },
  },
  'Finanace & Insurance': {
    Insurance: { category: 'Retail & Daily Needs' },
    default: { category: 'Retail & Daily Needs' },
  },
  'Daily Food & Quick Bites': {
    default: { category: 'Food & Dining' },
  },
  Professionals: {
    'WiseMove Professionals': { category: 'Retail & Daily Needs' },
    default: { category: 'Retail & Daily Needs' },
  },
  'Bakery & Sweets': {
    'Snack Bakers': { category: 'Food & Dining' },
    default: { category: 'Food & Dining' },
  },
  'Resorts & Home stays': {
    'Home stays': { category: 'Property & Real Estate' },
    Homestays: { category: 'Property & Real Estate' },
    default: { category: 'Property & Real Estate' },
  },
  'Travel & Tours': {
    Hotels: { category: 'Property & Real Estate' },
    default: { category: 'Automobile & Travel' },
  },
  'Organic grocery': {
    Retail: { category: 'Retail & Daily Needs' },
    default: { category: 'Retail & Daily Needs' },
  },
  'Fine dining': {
    Restaurant: { category: 'Food & Dining' },
    default: { category: 'Food & Dining' },
  },
  'Fitness Products': {
    'Sports Wear': { category: 'Personal Care & Beauty' },
    'Gym Equipment': { category: 'Fitness & Training' },
    'Protein Supplements': { category: 'Fitness & Training' },
    default: { category: 'Personal Care & Beauty' },
  },
  'Home Decor & Lighting': {
    default: { category: 'Retail & Daily Needs' },
  },
  'Home Decor & Lightening': {
    default: { category: 'Retail & Daily Needs' },
  },
  'Technology & IT': {
    default: { category: 'Education & Technology' },
  },
  'Travel & Tourism': {
    default: { category: 'Automobile & Travel' },
  },
  'Daily Needs': {
    default: { category: 'Retail & Daily Needs' },
  },
  'Local Shops & Services': {
    default: { category: 'Retail & Daily Needs' },
  },
  'Fashion & Accessories': {
    default: { category: 'Personal Care & Beauty' },
  },
  'Stays & Rentals': {
    default: { category: 'Property & Real Estate' },
  },
}

/** Deleted / orphan categoryIds from audit → remap target (category name). */
export const ORPHAN_CATEGORY_ID_REMAP = {
  '6a13e4462ed1411fb643a22f': 'Shopping',
  '69f8971c02acf2d83aa48db5': 'Marketing',
  '6a0d8a336b98597efb6d2041': 'Fashion & Clothing',
  '6a0d84366b98597efb6d1fd5': 'Food & Restaurants',
  '6a113c44e63e95d3bb26abee': 'Media & Advertising',
  '6a2bc27b7bb65953704f6c9b': 'Financial Services',
  '6a0d95906b98597efb6d227d': 'Finanace & Insurance',
  '6a1138fce63e95d3bb26abad': 'Bakery & Sweets',
  '6a1adae42ed1411fb646a462': 'Resorts & Home stays',
}

/**
 * Resolve orphan remap for a business row.
 * @param {{ category?: string, subcategory?: string, categoryId?: string | null }} row
 */
export function resolveOrphanRemap(row) {
  const id = row.categoryId ? String(row.categoryId) : ''
  let catName = String(row.category || '').trim()
  if ((!catName || !ORPHAN_BUSINESS_REMAP[catName]) && id && ORPHAN_CATEGORY_ID_REMAP[id]) {
    catName = ORPHAN_CATEGORY_ID_REMAP[id]
  }
  const bucket = ORPHAN_BUSINESS_REMAP[catName]
  if (!bucket) return null
  const sub = String(row.subcategory || '').trim()
  return bucket[sub] || bucket.default || null
}
