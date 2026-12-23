import { CATEGORY_TEMPLATE_CATALOG } from '../config/categoryTemplateCatalog.js'
import { isActiveTemplateId } from '../config/retiredTemplates.js'

/**
 * GET /api/templates — templates a business can use. The 21 retired templates are never listed.
 * Optional `?category=<key>` (beauty, clinic, food, …) narrows the list to one category.
 */
export function listActiveTemplates(req, res) {
  const category = String(req.query?.category || '').trim().toLowerCase()
  const items = CATEGORY_TEMPLATE_CATALOG.filter((t) => isActiveTemplateId(t.id))
    .filter((t) => !category || t.category === category)
    .map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      categoryName: t.categoryName,
      style: t.style,
      styleLabel: t.styleLabel,
    }))
  res.json({ ok: true, items })
}
