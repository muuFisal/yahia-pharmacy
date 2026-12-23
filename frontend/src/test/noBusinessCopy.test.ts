import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Dynamic content rule: business values (brand, phone, e-mail, URL, colors, marketing copy, menus, images)
 * live in the backend settings. The frontend keeps interface text and neutral structure only.
 */
const root = process.cwd()
const rel = (file: string): string => relative(root, file).replace(/\\/g, '/')

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return name === 'node_modules' || name === 'locales' ? [] : walk(full)
    return [full]
  })

/**
 * Files allowed to hold literal colors or sample data: the token source, the fixed developer link, test files, the shared test helpers in
 * `src/test/` and fixture modules (`*fixtures.ts` / `*Fixtures.ts`) only. No production module may import them.
 */
const EXEMPT = [
  /^src\/config\/developer\.ts$/,
  /^src\/theme\/tokens(Css)?\.(ts|css)$/,
  /\.test\.tsx?$/,
  /^src\/test\//,
  /\/test\/\w*[Ff]ixtures\.ts$/,
]

const sources = [...walk(join(root, 'src')), join(root, 'index.html')]
  .filter((file) => /\.(ts|tsx|css|html)$/.test(file))
  .filter((file) => !EXEMPT.some((pattern) => pattern.test(rel(file))))

/**
 * Third-party endpoints the code genuinely talks to (fonts, schema vocabulary, WhatsApp, analytics, SVG),
 * reserved sample domains used as input placeholders, and template literals that build a URL from data.
 */
const ALLOWED_URL =
  /^https?:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|schema\.org|www\.w3\.org|wa\.me|www\.googletagmanager\.com|(www\.)?example\.(com|org)|\$\{)(\/|$|\w)/
/**
 * Sample (non-business) values: reserved e-mail domains, the documented input-placeholder phones (the all-zero
 * sentinel and the `01012345678` example), print black/white, the `#123456` hex-format example in the color help
 * text, and the neutral white/black/slate rgb() overlays.
 */
const SAMPLE =
  /[\w.+-]+@(example\.(com|org)|domain\.com|[\w-]+\.test)\b|(?<!\d)01000000000(?!\d)|(?<!\d)01012345678(?!\d)|#(000|fff)(000|fff)?\b|#123456\b|rgba?\(\s*(?:255,\s*255,\s*255|0,\s*0,\s*0|148,\s*163,\s*184|71,\s*85,\s*105|30,\s*41,\s*59)\b/gi

const BRAND = /yahia|يحي[ىي]|youss?[ie]f|يوسف/i
const PATTERNS: Record<string, RegExp> = {
  // Local (010…), E.164 (+2010…), 0020 and bare 20… (wa.me/2010…) forms, with optional spaces or dashes.
  phone: /(?<![\w.])(?:\+?20|0020|0)[\s-]?1[0125](?:[\s-]?\d){8}(?!\d)/,
  email: /[\w.+-]+@[a-z\d-]+\.[a-z.]{2,}/i,
  hex: /(?<![\w&])#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b|(?<![\w&])#[0-9a-fA-F]{3}\b(?![-\w])/,
  rgb: /rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}/,
  brand: BRAND,
}

/**
 * SVG path data is numbers and spaces only and reads like a spaced phone number, so the `d` attribute of a
 * `<path>` element (single- or multi-line tag) is blanked before scanning. Any other attribute named `d`
 * (a component prop, a `<rect>`, …) is still scanned.
 */
const stripPathData = (text: string): string =>
  text.replace(/<path\b[^>]*>/g, (tag) => tag.replace(/(\s)d="[^"]*"/g, '$1d=""'))

const scanLine = (raw: string): string[] => {
  const line = raw.replace(SAMPLE, '')
  const found = Object.entries(PATTERNS)
    .filter(([, pattern]) => pattern.test(line))
    .map(([name]) => name)
  for (const match of line.matchAll(/https?:\/\/[^\s'"`)<>\\]+/g)) {
    if (!ALLOWED_URL.test(match[0])) found.push(`url ${match[0]}`)
  }
  return found
}

describe('the guard patterns', () => {
  it.each([
    ['local mobile', "const p = '01012345679'"],
    ['E.164', "const p = '+201001234567'"],
    ['0020 with spaces', "const p = '0020 101 234 5678'"],
    ['wa.me link', "const u = 'https://wa.me/201012345679'"],
    ['dashed local', "const p = '010-1234-5679'"],
  ])('catches a %s phone', (_name, line) => {
    expect(scanLine(line)).toContain('phone')
  })

  it.each([
    ['client rgb triplet', 'filter: drop-shadow(0 0 4px rgba(53, 37, 205, 0.2));', 'rgb'],
    ['hex color', "color: '#C8262E'", 'hex'],
    ['brand', "// Yahia logo red", 'brand'],
  ])('catches a %s', (_name, line, kind) => {
    expect(scanLine(line)).toContain(kind)
  })

  it('skips only <path> data, not every attribute named d', () => {
    const scan = (text: string) => stripPathData(text).split('\n').flatMap(scanLine)
    expect(scan('<path fill="none" d="M2 01012345679 4"/>')).toEqual([])
    expect(scan('<path\n  className="x"\n  d="M12.04 2c-5.46 0-9.91 4.45"\n/>')).toEqual([])
    expect(scan('<Contact d="01012345679" />')).toContain('phone')
    expect(scan('<rect d="+201001234567" />')).toContain('phone')
  })

  it('lets the documented samples and neutral overlays through', () => {
    for (const line of ["placeholder: '01012345678'", "phone: '01000000000'", 'background: rgba(255, 255, 255, 0.8);', 'x@example.com']) {
      expect(scanLine(line)).toEqual([])
    }
  })
})

describe('no business values in frontend code', () => {
  it('has no phone, e-mail, URL, hex color or brand outside the allow-list', () => {
    const hits: string[] = []
    for (const file of sources) {
      stripPathData(readFileSync(file, 'utf8')).split('\n').forEach((line, i) => {
        for (const kind of scanLine(line)) hits.push(`${rel(file)}:${i + 1} ${kind}`)
      })
    }
    expect(hits).toEqual([])
  })

  it('keeps no business variable in the env files or the env module', () => {
    const exists = (file: string): boolean => {
      try {
        return statSync(file).isFile()
      } catch {
        return false
      }
    }
    const BUSINESS_VAR = /WHATSAPP|PHONE|MAIL|ADDRESS|BRAND|CONTACT/i
    const hits: string[] = []
    for (const name of ['.env', '.env.example']) {
      const file = join(root, name)
      if (!exists(file)) continue
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        const assignment = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line)
        if (!assignment) return
        const [, variable, value] = assignment
        if (BUSINESS_VAR.test(variable)) hits.push(`${name}:${i + 1} ${variable}`)
        // The one allowed host value: the local Herd dev proxy target (not a runtime business value).
        if (variable === 'VITE_API_PROXY_TARGET' && /^https?:\/\/[\w-]+\.test\/?$/.test(value.trim())) return
        for (const kind of scanLine(value)) hits.push(`${name}:${i + 1} ${kind}`)
      })
    }
    const envModule = readFileSync(join(root, 'src/lib/env.ts'), 'utf8')
    for (const match of envModule.matchAll(/^\s*([A-Z0-9_]+)\s*:/gm)) {
      if (BUSINESS_VAR.test(match[1])) hits.push(`src/lib/env.ts ${match[1]}`)
    }
    expect(hits).toEqual([])
  })

  it('never imports test helpers or fixtures from production code', () => {
    const hits = walk(join(root, 'src'))
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !rel(file).startsWith('src/test/'))
      .filter((file) => !/\/test\/\w*[Ff]ixtures\.ts$/.test(rel(file)))
      .filter((file) => /from\s+['"][^'"]*\/test\//.test(readFileSync(file, 'utf8')))
      .map(rel)
    expect(hits).toEqual([])
  })

  it('ships only the neutral icon and the pre-paint theme script in public/, and no bundled client images', () => {
    expect(readdirSync(join(root, 'public')).sort()).toEqual(['icon.svg', 'theme-init.js'])
    for (const name of ['icon.svg', 'theme-init.js']) {
      expect(readFileSync(join(root, 'public', name), 'utf8').split('\n').flatMap(scanLine)).toEqual([])
    }
    const images = walk(join(root, 'src')).filter((file) => /\.(png|jpe?g|ico|webp|gif|svg)$/i.test(file)).map(rel)
    expect(images).toEqual([])
  })
})

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

const flatten = (value: Json, prefix = ''): Array<[string, string]> => {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => flatten(child, prefix ? `${prefix}.${key}` : key))
  }
  return [[prefix, Array.isArray(value) ? JSON.stringify(value) : String(value)]]
}

/**
 * Interface keys per namespace. `group.*` allows a whole group of interface labels; any other entry is
 * exact. A new key outside this list fails: business copy belongs in the settings, not in the bundle.
 */
const INTERFACE_KEYS: Record<string, string[]> = {
  auth: ['login.*', 'register.*', 'logout.*', 'forgot.*', 'invite.*', 'password.*', 'errors.*', 'activeSession.*'],
  dashboard: [
    'title', 'welcome', 'welcomeSubtitle', 'nav.*', 'login.*', 'stats.*', 'overview.*', 'roles.*', 'navbar.*',
    'loadError.*', 'profile.*', 'rowActions.*', 'staff.*', 'rolesPage.*', 'settings.*', 'content.*', 'catalog.*',
    'customers.*', 'orders.*',
  ],
  common: [
    'appName', 'loading', 'errorOccurred', 'tryAgainLater', 'retry', 'cancel', 'confirm', 'retrying',
    'switchLanguage', 'currentLanguage', 'nav.home', 'nav.openMenu', 'nav.closeMenu',
    'footer.contact', 'footer.followUs', 'footer.rights', 'footer.craftedBy', 'footer.developerName', 'toast.*', 'forbidden.*', 'errors.*',
    'whatsapp.notConfigured', 'whatsapp.chat', 'whatsapp.contact.name', 'whatsapp.contact.phone',
    'whatsapp.contact.subject', 'whatsapp.contact.message', 'brand.name', 'languageAndTheme', 'copied',
    'pagination.*', 'chunkError.*', 'language.*', 'editor.*', 'clear', 'today', 'theme.*', 'ui.*',
    'a11y.hidePassword', 'a11y.showPassword', 'a11y.copy', 'a11y.scrollToTop', 'a11y.breadcrumb',
    'a11y.previousItems', 'a11y.nextItems', 'a11y.aboutImageAlt', 'a11y.heroImageAlt',
    'a11y.expandSidebar', 'a11y.collapseSidebar', 'a11y.close',
    // Consent banner interface labels only; the banner copy itself comes from `privacy` settings.
    'consent.title', 'consent.accept', 'consent.decline', 'consent.close',
    'consent.manage', 'consent.policy',
    // Unsaved-changes confirmation (LeaveGuardProvider).
    'leaveGuard.*',
  ],
  cart: [
    'title', 'open', 'openWithCount_one', 'openWithCount_two', 'openWithCount_few', 'openWithCount_many',
    'openWithCount_zero', 'openWithCount_other', 'close', 'itemsCount_one', 'itemsCount_two', 'itemsCount_few',
    'itemsCount_many', 'itemsCount_zero', 'itemsCount_other', 'empty', 'emptyHint', 'browse',
    'estimatedSubtotal', 'checkout', 'viewCart', 'addToCart', 'added', 'unavailable', 'ordersOff', 'ordersUnavailableShort', 'remove', 'quantityOf',
    'increase', 'decrease', 'lineTotal', 'unitPrice', 'rxChip', 'prescriptionNotice', 'limitReached',
    'refreshing', 'priceChanged', 'updatePrices', 'status.*', 'ordersDisabled', 'ordersUnavailable', 'noOrdersPhone',
    'removeUnavailable', 'page.heading', 'page.itemsHeading', 'page.detailsHeading', 'page.summaryHeading',
    'page.continueShopping', 'form.*', 'submit', 'submitting', 'minimum', 'diff.*', 'unrecorded.*',
    'success.title', 'success.numberLabel', 'success.hint', 'success.customerHeading', 'success.itemsHeading',
    'success.subtotal', 'success.delivery', 'success.total', 'success.openWhatsApp', 'success.noWhatsApp',
    'success.prescriptionNotice', 'message.orderNumber', 'message.customerName', 'message.customerPhone',
    'message.customerAddress', 'message.notes', 'message.itemsHeading', 'message.item', 'message.subtotal',
    'message.delivery', 'message.total', 'message.estimatedTotal', 'message.unrecordedWarning',
    'message.unrecordedDetail',
  ],
  content: [
    'loading', 'error.*', 'faq.title', 'faq.searchLabel', 'faq.searchPlaceholder', 'faq.clearSearch',
    'faq.general', 'faq.noResultsTitle', 'faq.noResultsDescription', 'faq.emptyTitle', 'faq.emptyDescription',
    'faq.resultsCount', 'faq.resultsCount_*',
  ],
  home: ['categories.allCategories', 'headings.*'],
  products: [
    'title', 'searchPlaceholder', 'inStock', 'filters.*', 'dosageForms.*', 'targetGroups.*',
    'sort.*', 'empty.*', 'prescriptionCta', 'rxChip', 'outOfStock', 'badge.*', 'loadMore', 'loadingMore',
    'error.*', 'removeFilter', 'gallery.*', 'details.*', 'category.*', 'itemsCount_*',
  ],
  static: [
    'contact.heading', 'contact.infoTitle', 'contact.name', 'contact.namePlaceholder', 'contact.phone',
    'contact.phonePlaceholder', 'contact.message', 'contact.messagePlaceholder', 'contact.submit',
    'contact.whatsappButton',
  ],
}

/** Keys that carried business copy (2026-12-21 static inventory). They must stay gone. */
const REMOVED = [
  'common:announcement.texts', 'common:footer.desc', 'common:currency', 'common:whatsapp.prescription',
  'common:whatsapp.consultation', 'common:whatsapp.floatingLabel', 'common:whatsapp.contact.greeting',
  'common:footer.developedBy', 'common:footer.team', 'common:loadingScreen.subtitle', 'home:fallback.hero.title',
  'static:contact.title', 'static:contact.subtitle', 'static:contact.whatsappCardTitle',
  'static:contact.whatsappCardSubtitle', 'cart:estimateNote', 'cart:page.deliveryNote', 'cart:message.greeting',
  'cart:message.prescription', 'content:faq.subtitle', 'products:subtitle', 'home:hero.availableNow',
  'common:consent.fallbackText',
]

const matches = (allowed: string, key: string): boolean =>
  allowed === '*' || (allowed.endsWith('*') ? key.startsWith(allowed.slice(0, -1)) : key === allowed)

const localeKeys = (lng: string): Array<[string, string]> =>
  readdirSync(join(root, 'src', 'locales', lng))
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => {
      const ns = file.replace(/\.json$/, '')
      const json = JSON.parse(readFileSync(join(root, 'src', 'locales', lng, file), 'utf8')) as Json
      return flatten(json).map(([key, value]): [string, string] => [`${ns}:${key}`, value])
    })

describe('locale files hold interface text only', () => {
  it.each(['ar', 'en'])('%s: every key is on the interface allow-list', (lng) => {
    const stray = localeKeys(lng)
      .map(([key]) => key)
      .filter((key) => {
        const [ns, path] = key.split(/:(.*)/s)
        return !(INTERFACE_KEYS[ns] ?? []).some((allowed) => matches(allowed, path))
      })
    expect(stray).toEqual([])
  })

  it.each(['ar', 'en'])('%s: the business keys of the static inventory are gone', (lng) => {
    const keys = new Set(localeKeys(lng).map(([key]) => key))
    expect(REMOVED.filter((key) => keys.has(key) || [...keys].some((k) => k.startsWith(`${key}.`)))).toEqual([])
    expect([...keys].filter((key) => key.startsWith('home:fallback.'))).toEqual([])
  })

  it.each(['ar', 'en'])('%s: no value carries a brand, phone, e-mail, color or URL (every namespace)', (lng) => {
    const hits = localeKeys(lng)
      .filter(([, value]) => {
        const kinds = scanLine(value)
        return kinds.length > 0 || /https?:\/\/[\w-]/.test(value.replace(SAMPLE, ''))
      })
      .map(([key, value]) => `${key}: ${value}`)
    expect(hits).toEqual([])
  })
})
