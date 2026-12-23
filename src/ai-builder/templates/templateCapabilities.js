import { ACTIVE_TEMPLATE_IDS } from '../../constants/planEntitlements.js'
import { GENERIC_DEFAULT_TEMPLATE_ID } from '../../config/retiredTemplates.js'
import { GETVIA_SECTION_IDS } from '../constants.js'
import { SEMANTIC_KEYS } from '../../config/gvSemanticMeta.js'
import { CATEGORY_TEMPLATE_CATALOG } from '../../config/categoryTemplateCatalog.js'

const EDITABLE_CONTENT = [
  'description',
  'landing.bannerTitle',
  'landing.bannerDescription',
  'landing.bannerImageUrl',
  'landing.welcomeTitle',
  'landing.welcomeDescription',
  'landing.welcomeImageUrl',
  'offers.title',
  'offers.items',
  'coreServices.title',
  'coreServices.items',
  'catalogue.title',
  'catalogue.items',
  'gallery',
]

const FUNCTIONS = ['call', 'whatsapp', 'enquiry', 'email', 'directions', 'social']

const LABELS = {
  'template-one': 'Classic listing',
  'template-two': 'Editorial',
  'template-three': 'Split hero',
  'template-four': 'Brand bar',
  'template-five': 'Stats hero',
  'template-six': 'Warm dual image',
  'template-seven': 'Restaurant',
  'template-eight': 'Glass / auto',
  'template-nine': 'Clinic',
  'template-ten': 'Specialist',
  'template-eleven': 'Home services',
  'template-twelve': 'Hybrid services',
  'template-thirteen': 'Travel',
  'template-fourteen': 'Café',
  'template-fifteen': 'Tours',
  'template-sixteen': 'Fitness club',
  'template-seventeen': 'Academy',
  'template-eighteen': 'Events & weddings',
  'template-nineteen': 'Developer / realty',
  'template-twenty': 'Salon & spa',
  'template-twenty-one': 'Resort & stays',
  ...Object.fromEntries(CATEGORY_TEMPLATE_CATALOG.map((t) => [t.id, `${t.categoryName} · ${t.styleLabel} (${t.name})`])),
}

export function getTemplateCapability(templateId) {
  // Only active templates are offered; anything else (incl. the 21 retired ones) reads as the default.
  const id = ACTIVE_TEMPLATE_IDS.includes(templateId) ? templateId : GENERIC_DEFAULT_TEMPLATE_ID
  return {
    templateId: id,
    label: LABELS[id] || id,
    supportedSections: [...GETVIA_SECTION_IDS],
    supportedComponents: ['heading', 'text', 'image', 'button', 'card', 'gallery', 'form', 'map'],
    editableContent: [...EDITABLE_CONTENT],
    editableThemeKeys: [...SEMANTIC_KEYS],
    functions: [...FUNCTIONS],
    designCapabilities: ['semanticTokens', 'sectionVisibility', 'sectionOrder'],
    responsiveCapabilities: ['fluidLayout', 'mobileNav', 'responsiveImages'],
  }
}

export function getAllTemplateCapabilities(allowedTemplateIds) {
  const ids =
    Array.isArray(allowedTemplateIds) && allowedTemplateIds.length
      ? allowedTemplateIds.filter((id) => ACTIVE_TEMPLATE_IDS.includes(id))
      : [...ACTIVE_TEMPLATE_IDS]
  return ids.map(getTemplateCapability)
}

export function isSupportedSection(sectionType) {
  return GETVIA_SECTION_IDS.includes(sectionType)
}

export function isSupportedTemplate(templateId) {
  return ACTIVE_TEMPLATE_IDS.includes(templateId)
}
