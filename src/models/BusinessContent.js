import mongoose from 'mongoose'

const offerItemSchema = new mongoose.Schema(
  {
    image: String,
    imagePublicId: { type: String, default: '' },
    title: String,
    description: String,
    /** Short action label on the public profile (max ~2 words), e.g. “Buy now”. */
    linkLabel: { type: String, default: '' },
    link: String,
    /** Original / list price (shown struck through when offer price is set). */
    priceActual: { type: String, default: '' },
    /** Promotional price (highlighted). */
    priceOffer: { type: String, default: '' },
    /**
     * `_id` of the linked `coreServices` row. Empty for legacy free-text offers.
     * `title` / `priceActual` are snapshots taken when the service was linked.
     */
    serviceId: { type: String, default: '' },
  },
  { _id: true },
)

const serviceItemSchema = new mongoose.Schema(
  {
    title: String,
    description: String,
    imageUrl: String,
    imagePublicId: { type: String, default: '' },
    links: String,
    linkLabel: { type: String, default: '' },
    /** Price or short label (e.g. “₹499”, “From ₹999”). Merged in from the legacy catalogue. */
    price: { type: String, default: '' },
  },
  { _id: true },
)

/** @deprecated Legacy — merged into `coreServices` (see scripts/mergeCatalogueIntoCoreServices.js). */
const catalogueItemSchema = new mongoose.Schema(
  {
    name: String,
    price: String,
    description: String,
    image: String,
    imagePublicId: { type: String, default: '' },
    link: String,
    linkLabel: { type: String, default: '' },
  },
  { _id: true },
)

const landingSectionSchema = new mongoose.Schema(
  {
    title: String,
    description: String,
    link: String,
    bannerTitle: String,
    bannerDescription: String,
    bannerImageUrl: String,
    bannerImagePublicId: { type: String, default: '' },
    welcomeTitle: String,
    welcomeDescription: String,
    welcomeImageUrl: String,
    welcomeImagePublicId: { type: String, default: '' },
    /** Landing (hero) primary CTA — label + link. */
    bannerCtaLabel: { type: String, default: '' },
    bannerCtaLink: { type: String, default: '' },
    /** Welcome section CTA — label + link. */
    welcomeCtaLabel: { type: String, default: '' },
    welcomeCtaLink: { type: String, default: '' },
    primaryColor: String,
    secondaryColor: String,
  },
  { _id: false },
)

const businessContentSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      unique: true,
    },
    landingSection: { type: landingSectionSchema, default: () => ({}) },
    welcomeSection: {
      title: String,
      description: String,
    },
    corePageTitle: { type: String, default: '' },
    corePageDescription: { type: String, default: '' },
    productsPageTitle: { type: String, default: '' },
    productsPageDescription: { type: String, default: '' },
    /** Heading copy for the public offers block (after welcome). */
    offersPageTitle: { type: String, default: '' },
    offersPageDescription: { type: String, default: '' },
    offers: { type: [offerItemSchema], default: [] },
    coreServices: { type: [serviceItemSchema], default: [] },
    catalogue: { type: [catalogueItemSchema], default: [] },
    gallery: { type: [String], default: [] },
    /**
     * Template image slots by stable id (frontend/src/lib/templateImageSpecs.js):
     * `{ 'gallery-1': url, …, heroSecondary: url, 'heroBadge-1': url, contactBackground: url }`.
     * `gallery` above is derived from the `gallery-N` slots (in order, empty slots skipped) for older readers.
     */
    imageSlots: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    /** Optional onboarding steps the admin/owner skipped (e.g. offers). */
    skippedOptionalSteps: { type: [String], default: [] },
    /**
     * Template-specific sections keyed by template id, e.g.
     * `{ 'template-twenty': { menu: [...], team: [...], brands: [...] } }`.
     * Field shapes: frontend/src/lib/templateExtras.js. Kept per template so switching templates
     * never loses what was entered for another one.
     */
    templateData: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    /**
     * Non-destructive image framing, keyed by Cloudinary public_id:
     * `{ [publicId]: { w, h, crops: { 'template-one:hero': { x, y, w, h } } } }` with crop values
     * as 0–1 fractions of the stored image. Read by frontend/src/lib/cloudinaryDelivery.js.
     * Image URL fields stay clean `secure_url`s; this is display metadata only.
     */
    imageMeta: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  },
  { timestamps: true },
)

export const BusinessContent = mongoose.model('BusinessContent', businessContentSchema)
