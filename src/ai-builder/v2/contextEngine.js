import fs from 'node:fs/promises'
import { indexWorkspace, filesForPrompt } from './projectIndexer.js'
import { assertInsideWorkspace } from '../security/pathPolicy.js'

export async function inspectProject(workspaceDir, prompt = '') {
  const index = await indexWorkspace(workspaceDir)
  const relevant = filesForPrompt(index, prompt)
  const homepage = index.files.includes('src/App.jsx')
    ? 'src/App.jsx'
    : index.components.find((c) => /app|home|page/i.test(c.name))?.path || null
  const h1 = await locateH1(workspaceDir, homepage)
  const headerFile = index.components.find((c) => /header|nav/i.test(c.name))?.path || homepage
  const heroCss = index.files.find((f) => f.endsWith('index.css')) || null
  return {
    homepage,
    h1,
    header: headerFile,
    hero: homepage,
    css: heroCss,
    relevant,
    files: index.files,
    components: index.components,
  }
}

export async function locateH1(workspaceDir, homepage = 'src/App.jsx') {
  const candidates = ['src/data/business.json', homepage, 'src/App.jsx'].filter(Boolean)
  const seen = new Set()
  let binding = null
  for (const rel of candidates) {
    if (seen.has(rel)) continue
    seen.add(rel)
    const inside = assertInsideWorkspace(workspaceDir, rel)
    if (!inside.ok) continue
    let text = ''
    try {
      text = await fs.readFile(inside.path, 'utf8')
    } catch {
      continue
    }
    if (rel.endsWith('business.json')) {
      try {
        const data = JSON.parse(text)
        if (data?.hero?.title) {
          return { file: rel, via: 'hero.title', text: data.hero.title }
        }
      } catch {
        /* ignore */
      }
    }
    const literal = text.match(/<h1[^>]*>([^<{][^<]*)<\/h1>/)
    if (literal?.[1]?.trim()) return { file: rel, via: 'jsx-literal', text: literal[1].trim() }
    if (!binding && (/<h1[\s>]/.test(text) || /hero\.title/.test(text))) {
      binding = { file: rel, via: 'jsx-binding', text: 'hero.title || business.name' }
    }
  }
  return binding || { file: null, via: null, text: null }
}

/** Files that may render the site navigation (scaffold puts it in components/Nav.jsx). */
export const NAV_SOURCE_FILES = Object.freeze(['src/components/Nav.jsx', 'src/App.jsx'])

async function readWorkspaceText(workspaceDir, rel) {
  const inside = assertInsideWorkspace(workspaceDir, rel)
  if (!inside.ok) return ''
  try {
    return await fs.readFile(inside.path, 'utf8')
  } catch {
    return ''
  }
}

export async function inspectMobileNav(workspaceDir) {
  const css = await readWorkspaceText(workspaceDir, 'src/index.css')
  let hasToggle = false
  let navFile = 'src/App.jsx'
  for (const rel of NAV_SOURCE_FILES) {
    const source = await readWorkspaceText(workspaceDir, rel)
    if (!source) continue
    if (/nav-toggle/.test(source)) {
      hasToggle = true
      navFile = rel
      break
    }
    if (/<nav\b/.test(source) && navFile === 'src/App.jsx') navFile = rel
  }
  const hasMedia = /@media \(max-width: 768px\)[\s\S]*\.nav-toggle \{ display: block/.test(css)
  return {
    ok: hasToggle && hasMedia,
    hasToggle,
    hasMedia,
    navFile,
    issues: [
      ...(!hasToggle ? [{ severity: 'high', description: 'No mobile menu toggle', target: navFile }] : []),
      ...(!hasMedia ? [{ severity: 'high', description: 'No mobile nav CSS', target: 'src/index.css' }] : []),
    ],
  }
}

export function selectContext(index, prompt, brain) {
  const files = filesForPrompt(index, prompt)
  return {
    files,
    components: (index.components || []).filter((c) => files.some((f) => f === c.path)).slice(0, 20),
    designSystem: brain?.designSystem || {},
    recentChanges: (brain?.recentChanges || []).slice(-8),
  }
}
