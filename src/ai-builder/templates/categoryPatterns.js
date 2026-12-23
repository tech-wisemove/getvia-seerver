import { GENERIC_DEFAULT_TEMPLATE_ID } from '../../config/retiredTemplates.js'

/** Category-level layout principles. Never copy another tenant's website. Templates are active category designs. */

const PATTERNS = [
  {
    id: 'salon',
    match: /salon|beauty|spa|bridal|makeup|hair|nail|grooming|tattoo|personal care/i,
    preferredTemplates: ['template-beauty-editorial', 'template-beauty-minimal', 'template-beauty-brochure'],
    emphasize: ['gallery', 'core-services', 'testimonials'],
    ctas: ['whatsapp', 'call'],
    structuredDataType: 'BeautySalon',
  },
  {
    id: 'lodging',
    match: /resort|homestay|home stay|villa|cottage|guest ?house|lodge|plantation stay|farm stay/i,
    preferredTemplates: ['template-property-brochure', 'template-property-editorial', 'template-auto-brochure'],
    emphasize: ['catalogue', 'gallery', 'map'],
    ctas: ['whatsapp', 'call'],
    structuredDataType: 'LodgingBusiness',
  },
  {
    id: 'restaurant',
    match: /restaurant|cafe|café|bakery|food|hotel|dining|cloud kitchen|quick bites|tiffin|dessert/i,
    preferredTemplates: ['template-food-editorial', 'template-food-minimal', 'template-food-brochure'],
    emphasize: ['catalogue', 'offers', 'hours', 'map'],
    ctas: ['call', 'whatsapp', 'directions'],
    structuredDataType: 'Restaurant',
  },
  {
    id: 'clinic',
    match: /clinic|hospital|doctor|dental|medical|health|physiotherapy|ayurvedic|diagnostic/i,
    preferredTemplates: ['template-clinic-corporate', 'template-clinic-minimal', 'template-clinic-editorial'],
    emphasize: ['core-services', 'contact', 'hours'],
    ctas: ['call', 'enquiry'],
    structuredDataType: 'MedicalBusiness',
  },
  {
    id: 'realestate',
    match: /real estate|property|homes|housing|stays|rentals|homestay|resort/i,
    preferredTemplates: ['template-property-corporate', 'template-property-editorial', 'template-property-minimal'],
    emphasize: ['gallery', 'catalogue', 'map'],
    ctas: ['call', 'whatsapp', 'enquiry'],
    structuredDataType: 'RealEstateAgent',
  },
  {
    id: 'retail',
    match: /boutique|store|shop|fashion|apparel|retail|daily needs|grocery|jewellery/i,
    preferredTemplates: ['template-retail-editorial', 'template-retail-corporate', 'template-retail-minimal'],
    emphasize: ['catalogue', 'offers', 'gallery'],
    ctas: ['whatsapp', 'directions'],
    structuredDataType: 'Store',
  },
  {
    id: 'fitness',
    match: /fitness|gym|yoga|zumba|crossfit|sports coaching|martial arts/i,
    preferredTemplates: ['template-fitness-creative', 'template-fitness-corporate', 'template-fitness-minimal'],
    emphasize: ['core-services', 'gallery', 'testimonials'],
    ctas: ['whatsapp', 'call'],
    structuredDataType: 'ExerciseGym',
  },
  {
    id: 'education',
    match: /education|tuition|coaching|learning|preschool|daycare|tutor/i,
    preferredTemplates: ['template-education-corporate', 'template-education-minimal', 'template-education-editorial'],
    emphasize: ['core-services', 'contact', 'testimonials'],
    ctas: ['call', 'enquiry', 'whatsapp'],
    structuredDataType: 'EducationalOrganization',
  },
  {
    id: 'auto',
    match: /automobile|car wash|bike service|driving school|taxi|tyre|petrol/i,
    preferredTemplates: ['template-auto-corporate', 'template-auto-minimal', 'template-auto-editorial'],
    emphasize: ['core-services', 'contact', 'map'],
    ctas: ['call', 'whatsapp', 'directions'],
    structuredDataType: 'AutomotiveBusiness',
  },
  {
    id: 'travel',
    match: /travel|tour|holiday|destination|tourism/i,
    preferredTemplates: ['template-auto-brochure', 'template-auto-editorial', 'template-auto-minimal'],
    emphasize: ['gallery', 'core-services', 'catalogue'],
    ctas: ['whatsapp', 'enquiry'],
    structuredDataType: 'TravelAgency',
  },
  {
    id: 'services',
    match: /.*/,
    preferredTemplates: ['template-home-corporate', 'template-home-minimal', 'template-retail-editorial'],
    emphasize: ['core-services', 'contact', 'testimonials'],
    ctas: ['whatsapp', 'call', 'enquiry'],
    structuredDataType: 'LocalBusiness',
  },
]

export function categoryPatternFor(category = '', subcategory = '') {
  const hay = `${category} ${subcategory}`
  return PATTERNS.find((p) => p.match.test(hay)) || PATTERNS[PATTERNS.length - 1]
}

export function structuredDataTypeForCategory(category = '', subcategory = '') {
  return categoryPatternFor(category, subcategory).structuredDataType
}

export function pickTemplateForCategory(category, subcategory, allowedTemplateIds, currentTemplateId) {
  const pattern = categoryPatternFor(category, subcategory)
  const allowed = Array.isArray(allowedTemplateIds) && allowedTemplateIds.length ? allowedTemplateIds : []
  if (currentTemplateId && allowed.includes(currentTemplateId)) return currentTemplateId
  for (const id of pattern.preferredTemplates) {
    if (allowed.includes(id)) return id
  }
  return allowed[0] || GENERIC_DEFAULT_TEMPLATE_ID
}
