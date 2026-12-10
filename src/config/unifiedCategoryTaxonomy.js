/**
 * Unified GetVia category taxonomy (Auxxbay PDF Tier 1–3 + GetVia extras).
 * Used by migration and as the canonical documentation source.
 *
 * Remap defaults (approved):
 * - Finance / Finanace & Insurance → Professionals / WiseMove Professionals
 * - Marketing / Media & Advertising → Technology & IT / IT Services
 */

import { slugifyParam } from '../utils/categorySlug.js'

/** @typedef {{ title: string, description?: string }} TaxonomySub */
/** @typedef {{
 *   name: string,
 *   slug: string,
 *   tier: 1 | 2 | 3 | 0,
 *   icon: string,
 *   description: string,
 *   showInDailyNeeds: boolean,
 *   retain: boolean,
 *   subcategories: TaxonomySub[],
 * }} TaxonomyCategory */

function cat(name, tier, icon, description, showInDailyNeeds, subs, retain = false) {
  return {
    name,
    slug: slugifyParam(name),
    tier,
    icon,
    description,
    showInDailyNeeds,
    retain,
    subcategories: subs.map((title) =>
      typeof title === 'string' ? { title, description: '' } : title,
    ),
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
    [
      'Hair salons',
      'Unisex salons',
      'Bridal makeup artists',
      'Beauty parlours',
      'Nail studios',
      'Spas & wellness centers',
      'Skin clinics',
      'Hair treatment clinics',
      'Tattoo studios',
      'Grooming studios (men)',
      'Salons',
    ],
  ),
  cat(
    'Clinics & Healthcare',
    1,
    'hospital',
    'Trusted clinics, diagnostics, and wellness care.',
    true,
    [
      'Dental clinics',
      'Dermatology clinics',
      'Physiotherapy centers',
      'Ayurvedic clinics',
      'Homeopathy clinics',
      'Eye clinics',
      'Pediatric clinics',
      'General physician clinics',
      'Diagnostic labs',
      'Mental health clinics',
    ],
  ),
  cat(
    'Stays & Rentals',
    1,
    'bed',
    'Homestays, resorts, hotels, and short-term rentals.',
    true,
    [
      'Homestays',
      'Resorts',
      'Villas',
      'Budget hotels',
      'Service apartments',
      'Hostels',
      'Farm stays',
      'Beach stays',
      'Luxury stays',
      'Short-term rentals',
    ],
  ),
  cat(
    'Food & Dining',
    1,
    'utensils',
    'High-value cafés, restaurants, bakeries, and cloud kitchens.',
    true,
    [
      'Cafés',
      'Fine dining restaurants',
      'Cloud kitchens',
      'Bakeries',
      'Dessert shops',
      'Juice bars',
      'Multi-cuisine restaurants',
      'Themed cafés',
      'Rooftop restaurants',
      'Fast casual dining',
    ],
  ),

  // —— Tier 2 ——
  cat(
    'Home & Repair Services',
    2,
    'wrench',
    'Electricians, plumbers, cleaning, and home maintenance.',
    false,
    [
      'Electricians',
      'Plumbers',
      'AC service providers',
      'Cleaning services',
      'Pest control',
      'Carpenters',
      'Painting services',
      'Appliance repair',
      'CCTV installation',
      'Water purifier services',
    ],
  ),
  cat(
    'Fitness & Training',
    2,
    'dumbbell',
    'Gyms, yoga, sports coaching, and fitness programs.',
    true,
    [
      'Gyms',
      'Yoga studios',
      'Zumba classes',
      'Personal trainers',
      'CrossFit centers',
      'Martial arts training',
      'Dance studios',
      'Swimming classes',
      'Sports coaching',
      'Fitness bootcamps',
    ],
  ),
  cat(
    'Education & Learning',
    2,
    'book',
    'Tuition, coaching, skills, and early learning.',
    true,
    [
      'Tuition Centers',
      'Coaching Institutes',
      'Spoken English Classes',
      'Computer Training Centers',
      'Music Classes',
      'Art Classes',
      'Skill Development Centers',
      'Entrance Coaching Centers',
      'Online Tutors',
      'Preschool & Daycare',
    ],
  ),
  cat(
    'Retail',
    2,
    'shopping-bag',
    'Selective high-value retail and specialty stores.',
    true,
    [
      'Boutiques',
      'Mobile Stores',
      'Electronics Stores',
      'Furniture Stores',
      'Jewellery shops',
      'Optical Stores',
      'Footwear stores',
      'Gift Shops',
      'Home decor stores',
      'Fashion outlets',
      'Hypermarket',
      'Ecommerce Store',
      'Books & Stationery',
    ],
  ),

  // —— Tier 3 ——
  cat(
    'Daily Food & Quick Bites',
    3,
    'takeout',
    'Tea shops, street food, tiffin, and everyday eateries.',
    false,
    [
      'Tea shops',
      'Street food stalls',
      'Small eateries',
      'Fast food shops',
      'Local bakeries',
      'Juice stalls',
      'Tiffin centers',
      'Snacks shops',
      'Ice cream parlours',
      'Food carts',
    ],
  ),
  cat(
    'Daily Needs',
    3,
    'cart',
    'Groceries, medical shops, and everyday household needs.',
    true,
    [
      'Grocery stores',
      'Medical shops',
      'Stationery shops',
      'Vegetable shops',
      'Meat & fish shops',
      'Convenience stores',
      'Milk booths',
      'Organic stores',
      'Supermarkets',
      'Household stores',
    ],
  ),
  cat(
    'Automobile & Utility',
    3,
    'car',
    'Vehicle service, fuel, spare parts, and transport utilities.',
    false,
    [
      'Bike Service Centers',
      'Car Service Centers',
      'Petrol pumps',
      'Car Wash',
      'Tyre Shops',
      'Battery Shops',
      'Driving Schools',
      'Spare Parts Shops',
      'Auto electricians',
      'Towing services',
      'Taxi Services',
      'Used Car Dealers',
    ],
  ),
  cat(
    'Local Shops & Services',
    3,
    'storefront',
    'Neighborhood shops and everyday local services.',
    false,
    [
      'Hardware Stores',
      'Mobile Repair Shops',
      'Tailoring Shops',
      'Printing Shops',
      'Jana Seva Kendra',
      'Photocopy Centers',
      'Florists',
      'Event Decorators',
      'Laundry Services',
      'Key makers',
    ],
  ),

  // —— GetVia retained extras ——
  cat(
    'Professionals',
    0,
    'briefcase',
    'Professional services and WiseMove partner listings.',
    false,
    ['WiseMove Professionals'],
    true,
  ),
  cat(
    'Fashion & Accessories',
    0,
    'shirt',
    'Apparel, jewellery, footwear, and fashion accessories.',
    true,
    [
      "Men's Wear",
      "Women's Wear",
      "Kids' Fashion",
      'Boutiques & Designer Wear',
      'Bridal & Wedding Fashion',
      'Footwear',
      'Bags & Accessories',
      'Jewellery & Fashion Accessories',
      'Lingerie & Innerwear',
      'Fashion Rental',
      'Luxury Fashion',
      'Sunglasses & Eyewear',
    ],
    true,
  ),
  cat(
    'Technology & IT',
    0,
    'laptop',
    'IT services, software, and digital solutions.',
    false,
    ['IT Services', 'Software Development'],
    true,
  ),
  cat(
    'Travel & Tourism',
    0,
    'suitcase',
    'Travel bookings, tours, and tourism services.',
    true,
    ['Flight Booking', 'Hotel Booking', 'Travels', 'House Boats'],
    true,
  ),
  cat(
    'Property & Real Estate',
    0,
    'house',
    'Property listings and real estate services.',
    false,
    ['Real Estate'],
    true,
  ),
  cat(
    'Wedding Services',
    0,
    'rings',
    'Bridal, decoration, and wedding rental services.',
    false,
    ['Bridal Makeup', 'Wedding Decoration', 'Wedding rentals'],
    true,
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
]

/**
 * Rename map: existing DB name → canonical taxonomy name.
 * Applied before upsert so ObjectIds are preserved.
 */
export const CATEGORY_RENAME_MAP = {
  'Maintenance Services': 'Home & Repair Services',
  'Automobile & Transport': 'Automobile & Utility',
  'Shopping & Retail': 'Retail',
  'Travel &Tourism': 'Travel & Tourism',
  'Travel & Tourism': 'Travel & Tourism',
  'Home Decor & Lightening': 'Home Decor & Lighting',
}

/**
 * Orphan business remap: old category name (case-insensitive) → { category, subcategory }.
 * Also keyed by deleted categoryId where known from audit.
 */
export const ORPHAN_BUSINESS_REMAP = {
  Shopping: {
    Clothing: { category: 'Fashion & Accessories', subcategory: "Women's Wear" },
    'Grocery store': { category: 'Daily Needs', subcategory: 'Grocery stores' },
    Supermarket: { category: 'Daily Needs', subcategory: 'Supermarkets' },
    default: { category: 'Retail', subcategory: 'Ecommerce Store' },
  },
  Marketing: {
    'Digital Marketing': { category: 'Technology & IT', subcategory: 'IT Services' },
    default: { category: 'Technology & IT', subcategory: 'IT Services' },
  },
  'Fashion & Clothing': {
    "Men's Fashion": { category: 'Fashion & Accessories', subcategory: "Men's Wear" },
    "Men’s Fashion": { category: 'Fashion & Accessories', subcategory: "Men's Wear" },
    default: { category: 'Fashion & Accessories', subcategory: "Women's Wear" },
  },
  'Food & Restaurants': {
    Cafes: { category: 'Food & Dining', subcategory: 'Cafés' },
    Cafés: { category: 'Food & Dining', subcategory: 'Cafés' },
    default: { category: 'Food & Dining', subcategory: 'Multi-cuisine restaurants' },
  },
  'Media & Advertising': {
    'Digital Promotions': { category: 'Technology & IT', subcategory: 'IT Services' },
    default: { category: 'Technology & IT', subcategory: 'IT Services' },
  },
  'Financial Services': {
    Banks: { category: 'Professionals', subcategory: 'WiseMove Professionals' },
    default: { category: 'Professionals', subcategory: 'WiseMove Professionals' },
  },
  'Finanace & Insurance': {
    Insurance: { category: 'Professionals', subcategory: 'WiseMove Professionals' },
    default: { category: 'Professionals', subcategory: 'WiseMove Professionals' },
  },
  'Bakery & Sweets': {
    'Snack Bakers': { category: 'Food & Dining', subcategory: 'Bakeries' },
    default: { category: 'Food & Dining', subcategory: 'Bakeries' },
  },
  'Resorts & Home stays': {
    'Home stays': { category: 'Stays & Rentals', subcategory: 'Homestays' },
    Homestays: { category: 'Stays & Rentals', subcategory: 'Homestays' },
    default: { category: 'Stays & Rentals', subcategory: 'Homestays' },
  },
  'Travel & Tours': {
    Hotels: { category: 'Stays & Rentals', subcategory: 'Budget hotels' },
    default: { category: 'Travel & Tourism', subcategory: 'Travels' },
  },
  'Organic grocery': {
    Retail: { category: 'Daily Needs', subcategory: 'Organic stores' },
    default: { category: 'Daily Needs', subcategory: 'Grocery stores' },
  },
  'Fine dining': {
    Restaurant: { category: 'Food & Dining', subcategory: 'Fine dining restaurants' },
    default: { category: 'Food & Dining', subcategory: 'Fine dining restaurants' },
  },
  'Fitness Products': {
    'Sports Wear': { category: 'Fashion & Accessories', subcategory: 'Footwear' },
    'Gym Equipment': { category: 'Fitness & Training', subcategory: 'Gyms' },
    'Protein Supplements': { category: 'Fitness & Training', subcategory: 'Gyms' },
    default: { category: 'Fashion & Accessories', subcategory: 'Footwear' },
  },
  'Home Decor & Lighting': {
    'Wall Decor': { category: 'Retail', subcategory: 'Home decor stores' },
    'Decorative Lights': { category: 'Retail', subcategory: 'Home decor stores' },
    'Curtains & Blinds': { category: 'Retail', subcategory: 'Home decor stores' },
    default: { category: 'Retail', subcategory: 'Home decor stores' },
  },
  'Home Decor & Lightening': {
    'Wall Decor': { category: 'Retail', subcategory: 'Home decor stores' },
    default: { category: 'Retail', subcategory: 'Home decor stores' },
  },
}

/** Deleted / orphan categoryIds from audit → remap target (category name). */
export const ORPHAN_CATEGORY_ID_REMAP = {
  '6a13e4462ed1411fb643a22f': 'Shopping', // deleted Shopping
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
