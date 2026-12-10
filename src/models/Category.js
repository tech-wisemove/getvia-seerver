import mongoose from 'mongoose'

/** Supports legacy seed data where subcategories were plain strings. */
const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    /** Stable URL/API key; required for active catalog rows. */
    slug: { type: String, trim: true },
    /**
     * Distribution tier from Auxxbay taxonomy.
     * 1 = must-have, 2 = growth, 3 = traffic/SEO, 0 = GetVia extra.
     */
    tier: { type: Number, default: 0, min: 0, max: 3 },
    description: { type: String, default: '' },
    /** Optional icon key or emoji label for UI/docs. */
    icon: { type: String, default: '' },
    iconPublicId: { type: String, default: '' },
    logoUrl: { type: String, default: '' },
    logoPublicId: { type: String, default: '' },
    coverImageUrl: { type: String, default: '' },
    coverImagePublicId: { type: String, default: '' },
    /** When true, category appears in the home page “Daily Needs” carousel. */
    showInDailyNeeds: { type: Boolean, default: false },
    /** Soft-archive flag; inactive categories are hidden from public/onboarding lists. */
    isActive: { type: Boolean, default: true },
    /**
     * Embedded subcategories. Preferred shape:
     * { title, slug, description, logoUrl, coverImageUrl, logoPublicId, coverImagePublicId }
     * Legacy plain strings are still accepted.
     */
    subcategories: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true },
)

categorySchema.index({ name: 1 }, { unique: true })
categorySchema.index(
  { slug: 1 },
  {
    name: 'slug_1',
    unique: true,
    partialFilterExpression: { slug: { $type: 'string', $gt: '' } },
  },
)
categorySchema.index({ isActive: 1, name: 1 })

export const Category = mongoose.model('Category', categorySchema)
