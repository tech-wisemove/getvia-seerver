import '../../bootstrap-env.js'
import mongoose from 'mongoose'
import { connectDb } from '../config/db.js'
import { DEMO_CREDENTIALS } from '../config/demoCredentials.js'
import { User } from '../models/User.js'
import { Business } from '../models/Business.js'
import { BusinessContent } from '../models/BusinessContent.js'
import { Category } from '../models/Category.js'
import { Event } from '../models/Event.js'
import { Analytics } from '../models/Analytics.js'
import { Plan } from '../models/Plan.js'
import { seedSiteContent } from './seedSiteContent.js'

const DEMO = [
  {
    publicId: 'l-1',
    name: 'Ram Residency',
    category: 'Stays & Rentals',
    subcategory: 'Budget hotels',
    address: 'Badrinath Road, Tapovan, Rishikesh',
    lat: 30.0869,
    lng: 78.2676,
  },
  {
    publicId: 'l-2',
    name: 'Fresh Garden',
    category: 'Daily Needs',
    subcategory: 'Organic stores',
    address: '12 Market Lane, Greenfield',
    lat: 12.97,
    lng: 77.59,
  },
  {
    publicId: 'l-3',
    name: 'Pixelspark Bistro',
    category: 'Food & Dining',
    subcategory: 'Fine dining restaurants',
    address: 'City Center, Floor 2',
    lat: 28.61,
    lng: 77.23,
  },
]

async function main() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/getvia'
  await connectDb(uri)

  const { superAdmin, businessOwner, endUser } = DEMO_CREDENTIALS

  if (!(await User.findOne({ email: superAdmin.email }))) {
    await User.create({
      name: 'Super Admin',
      email: superAdmin.email,
      password: superAdmin.password,
      role: superAdmin.role,
    })
    console.log(`Created super admin: ${superAdmin.email} / ${superAdmin.password}`)
  }

  let owner = await User.findOne({ email: businessOwner.email })
  if (!owner) {
    owner = await User.create({
      name: 'Demo Business Owner',
      email: businessOwner.email,
      password: businessOwner.password,
      role: businessOwner.role,
    })
    console.log(`Created owner: ${businessOwner.email} / ${businessOwner.password}`)
  }

  if (!(await User.findOne({ email: endUser.email }))) {
    await User.create({
      name: 'Demo User',
      email: endUser.email,
      password: endUser.password,
      role: endUser.role,
    })
    console.log(`Created user: ${endUser.email} / ${endUser.password}`)
  }

  // Demo seed uses a subset of the unified taxonomy (see docs/CATEGORY_TAXONOMY.md).
  // Full catalog is applied via: node src/scripts/migrateUnifiedCategories.js --apply
  const { UNIFIED_CATEGORY_TAXONOMY } = await import('../config/unifiedCategoryTaxonomy.js')
  const { normalizeSubcategoriesWithSlugs, slugifyParam } = await import('../utils/categorySlug.js')
  const seedNames = new Set([
    'Clinics & Healthcare',
    'Food & Dining',
    'Stays & Rentals',
    'Daily Needs',
  ])
  for (const tax of UNIFIED_CATEGORY_TAXONOMY.filter((c) => seedNames.has(c.name))) {
    const payload = {
      name: tax.name,
      slug: tax.slug || slugifyParam(tax.name),
      tier: tax.tier,
      icon: tax.icon,
      description: tax.description,
      showInDailyNeeds: tax.showInDailyNeeds,
      isActive: true,
      logoUrl: '',
      coverImageUrl: '',
      subcategories: normalizeSubcategoriesWithSlugs(tax.subcategories),
    }
    await Category.findOneAndUpdate({ name: tax.name }, payload, { upsert: true, new: true })
  }

  await Event.findOneAndUpdate(
    { title: 'Summer Expo 2026' },
    {
      title: 'Summer Expo 2026',
      description: 'Featured business expo',
      banner: '',
      date: new Date('2026-06-15'),
      isFeatured: true,
    },
    { upsert: true },
  )

  const superDoc = await User.findOne({ email: superAdmin.email })
  if (superDoc) {
    const tierPlans = [
      {
        name: 'CORE',
        price: 1499,
        validity: 365,
        features: ['Standard listing', 'Customer bookings', 'Basic support'],
        entitlements: { aiBuilderEnabled: false },
        isActive: true,
      },
      {
        name: 'PRO',
        price: 1999,
        validity: 365,
        features: ['Everything in CORE', 'Featured placement', 'Listing analytics', 'Build with AI'],
        entitlements: { aiBuilderEnabled: true },
        isActive: true,
      },
      {
        name: 'PREMIUM',
        price: 4999,
        validity: 365,
        features: ['Everything in PRO', 'Priority support', 'Campaign tools', 'Build with AI'],
        entitlements: { aiBuilderEnabled: true },
        isActive: true,
      },
    ]
    for (const p of tierPlans) {
      await Plan.findOneAndUpdate(
        { name: p.name },
        { ...p, createdBy: superDoc._id },
        { upsert: true },
      )
    }
    // Free tier discontinued: never leave a ₹0 plan selectable.
    await Plan.updateMany({ price: { $lte: 0 } }, { $set: { isActive: false } })
  }

  for (const d of DEMO) {
    let b = await Business.findOne({ publicId: d.publicId })
    if (!b) {
      const catDoc = await Category.findOne({ name: d.category }).lean()
      b = await Business.create({
        ownerId: owner._id,
        publicId: d.publicId,
        name: d.name,
        categoryId: catDoc?._id || null,
        category: d.category,
        subcategory: d.subcategory,
        address: d.address,
        location: { type: 'Point', coordinates: [d.lng, d.lat] },
        description: `${d.name} — verified listing on Getvia.`,
        isVerified: true,
        isFeatured: d.publicId === 'l-1',
        isTrending: true,
        approvalStatus: 'APPROVED',
        onboardingCompletedAt: new Date(),
        plan: 'PRO',
        phone: '8956751544',
        whatsappHref: 'https://wa.me/918956751544',
      })
      await BusinessContent.create({
        businessId: b._id,
        landingSection: {
          title: `Welcome to ${d.name}`,
          description: 'Discover our services and offers.',
          link: '#',
        },
        welcomeSection: { title: 'About us', description: b.description },
        offers: [
          {
            image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=400',
            title: '10% off first visit',
            description: 'Limited time welcome offer.',
            link: '#',
          },
        ],
        coreServices: [{ title: 'Consultation', description: 'Book a slot' }],
        catalogue: [{ name: 'Starter pack', price: '₹999', description: 'Popular', image: '' }],
        gallery: [],
      })
      await Analytics.create({ businessId: b._id })
      console.log('Seeded business', d.publicId)
    }
  }

  await seedSiteContent()

  await mongoose.disconnect()
  process.exit(0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
