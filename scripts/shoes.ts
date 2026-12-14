/* ============================================================================
 * Shoes: the Men → Shoes and Women → Shoes categories and their products,
 * with EU sizes and per-size stock.
 *
 * Used by the full seed (npm run db:seed) and by `npm run db:shoes`, which
 * ADDS them to an existing database without touching anything else — your
 * orders, customers and settings stay as they are. Running it twice is safe:
 * what already exists is skipped.
 * ========================================================================== */

import type { GarmentKind } from './garment-art'

type T = Record<'en' | 'el' | 'ru', string>

export const SHOE_CATEGORY = { slug: 'shoes', name: { en: 'Shoes', el: 'Παπούτσια', ru: 'Обувь' } as T }

export const MEN_SHOE_SIZES = ['39', '40', '41', '42', '43', '44', '45', '46']
export const WOMEN_SHOE_SIZES = ['36', '37', '38', '39', '40', '41']

export const SHOE_SIZE_GUIDE: T = {
  en: 'EU size → foot length, cm — 36: 23 · 37: 23.7 · 38: 24.3 · 39: 25 · 40: 25.7 · 41: 26.3 · 42: 27 · 43: 27.7 · 44: 28.3 · 45: 29 · 46: 29.7. Measure your foot standing, heel to longest toe. Between sizes? Take the larger.',
  el: 'Νούμερο EU → μήκος πέλματος, εκ. — 36: 23 · 37: 23,7 · 38: 24,3 · 39: 25 · 40: 25,7 · 41: 26,3 · 42: 27 · 43: 27,7 · 44: 28,3 · 45: 29 · 46: 29,7. Μετρήστε όρθιοι, από τη φτέρνα ως το μακρύτερο δάχτυλο. Ανάμεσα σε δύο; Πάρτε το μεγαλύτερο.',
  ru: 'Размер EU → длина стопы, см — 36: 23 · 37: 23,7 · 38: 24,3 · 39: 25 · 40: 25,7 · 41: 26,3 · 42: 27 · 43: 27,7 · 44: 28,3 · 45: 29 · 46: 29,7. Измеряйте стоя, от пятки до самого длинного пальца. Между размерами — берите больший.',
}

export type ShoeProduct = {
  parent: 'men' | 'women'
  slug: string
  kind: GarmentKind
  tone: [string, string]
  name: T
  summary: T
  description: T
  priceCents: number
  salePriceCents?: number
  colors: { name: T; hex: string }[]
  sizes: string[]
  stock: Record<string, number>
}

export const SHOES: ShoeProduct[] = [
  {
    parent: 'men',
    slug: 'mens-court-leather-sneaker',
    kind: 'sneaker',
    tone: ['#f1efea', '#d9d5cc'],
    name: { en: 'Court Leather Sneaker', el: 'Δερμάτινο Sneaker Court', ru: 'Кожаные кеды Court' },
    summary: { en: 'Full-grain leather, cupsole', el: 'Δέρμα πλήρους κόκκου, σόλα cupsole', ru: 'Натуральная кожа, подошва cupsole' },
    description: {
      en: 'A clean court sneaker in full-grain leather with a stitched rubber cupsole. Padded collar, leather lining and a removable cushioned insole. Goes with everything from tailoring to tracksuits.',
      el: 'Καθαρό sneaker από δέρμα πλήρους κόκκου με ραμμένη λαστιχένια σόλα. Μαλακός γιακάς, δερμάτινη φόδρα και αφαιρούμενος πάτος.',
      ru: 'Лаконичные кеды из натуральной кожи с прошитой резиновой подошвой. Мягкий кант, кожаная подкладка и съёмная стелька.',
    },
    priceCents: 11900,
    colors: [
      { name: { en: 'White', el: 'Λευκό', ru: 'Белый' }, hex: '#f1efea' },
      { name: { en: 'Black', el: 'Μαύρο', ru: 'Чёрный' }, hex: '#1a1a1a' },
    ],
    sizes: MEN_SHOE_SIZES,
    stock: { '39': 2, '40': 5, '41': 8, '42': 10, '43': 7, '44': 4, '45': 2, '46': 0 },
  },
  {
    parent: 'men',
    slug: 'mens-cloud-runner',
    kind: 'runner',
    tone: ['#8b9096', '#5e636a'],
    name: { en: 'Cloud Runner', el: 'Cloud Runner', ru: 'Кроссовки Cloud Runner' },
    summary: { en: 'Engineered mesh, foam midsole', el: 'Τεχνικό mesh, ενδιάμεση σόλα foam', ru: 'Техническая сетка, пенная промежуточная подошва' },
    description: {
      en: 'A light daily trainer: breathable engineered mesh, a responsive foam midsole and a grippy rubber outsole. 260 g in size 42.',
      el: 'Ελαφρύ παπούτσι για καθημερινό τρέξιμο: αναπνεύσιμο mesh, foam με απόκριση και λαστιχένια σόλα με κράτημα. 260 γρ. στο 42.',
      ru: 'Лёгкие кроссовки на каждый день: дышащая сетка, упругая пена и цепкая резиновая подошва. 260 г в размере 42.',
    },
    priceCents: 13900,
    salePriceCents: 10900,
    colors: [
      { name: { en: 'Slate', el: 'Γκρι σχιστόλιθου', ru: 'Сланцевый' }, hex: '#8b9096' },
      { name: { en: 'Black', el: 'Μαύρο', ru: 'Чёрный' }, hex: '#1c1c1c' },
    ],
    sizes: MEN_SHOE_SIZES,
    stock: { '39': 3, '40': 6, '41': 9, '42': 2, '43': 6, '44': 5, '45': 3, '46': 1 },
  },
  {
    parent: 'men',
    slug: 'mens-suede-chelsea-boot',
    kind: 'chelsea-boot',
    tone: ['#8a6a4f', '#5f4734'],
    name: { en: 'Suede Chelsea Boot', el: 'Σουέτ Chelsea Μποτάκι', ru: 'Замшевые челси' },
    summary: { en: 'Water-repellent suede, rubber sole', el: 'Αδιάβροχο σουέτ, λαστιχένια σόλα', ru: 'Водоотталкивающая замша, резиновая подошва' },
    description: {
      en: 'A slim Chelsea boot in water-repellent suede with elastic side gussets, a pull tab at the heel and a lightweight rubber sole.',
      el: 'Λεπτό μποτάκι Chelsea από αδιάβροχο σουέτ με ελαστικά πλαϊνά, θηλιά στη φτέρνα και ελαφριά λαστιχένια σόλα.',
      ru: 'Аккуратные челси из водоотталкивающей замши с эластичными вставками, петлёй на заднике и лёгкой резиновой подошвой.',
    },
    priceCents: 15900,
    colors: [
      { name: { en: 'Tobacco', el: 'Καπνός', ru: 'Табачный' }, hex: '#8a6a4f' },
      { name: { en: 'Black', el: 'Μαύρο', ru: 'Чёрный' }, hex: '#1e1b18' },
    ],
    sizes: MEN_SHOE_SIZES,
    stock: { '39': 1, '40': 3, '41': 4, '42': 6, '43': 5, '44': 3, '45': 1, '46': 1 },
  },
  {
    parent: 'women',
    slug: 'womens-platform-court-sneaker',
    kind: 'sneaker',
    tone: ['#f3f0ea', '#dcd6cb'],
    name: { en: 'Platform Court Sneaker', el: 'Sneaker με Πλατφόρμα', ru: 'Кеды на платформе' },
    summary: { en: 'Leather upper, 4 cm platform', el: 'Δερμάτινο, πλατφόρμα 4 εκ.', ru: 'Кожаный верх, платформа 4 см' },
    description: {
      en: 'Our court sneaker on a 4 cm platform sole: full-grain leather, padded collar and a cushioned insole for all-day wear.',
      el: 'Το sneaker μας σε σόλα πλατφόρμα 4 εκ.: δέρμα πλήρους κόκκου, μαλακός γιακάς και πάτος για όλη μέρα.',
      ru: 'Наши кеды на платформе 4 см: натуральная кожа, мягкий кант и стелька для носки весь день.',
    },
    priceCents: 12900,
    colors: [
      { name: { en: 'White', el: 'Λευκό', ru: 'Белый' }, hex: '#f3f0ea' },
      { name: { en: 'Blush', el: 'Ροζ πούδρας', ru: 'Пудровый' }, hex: '#d9b8ae' },
    ],
    sizes: WOMEN_SHOE_SIZES,
    stock: { '36': 4, '37': 8, '38': 10, '39': 6, '40': 3, '41': 0 },
  },
  {
    parent: 'women',
    slug: 'womens-knit-trainer',
    kind: 'runner',
    tone: ['#c9c2d6', '#9f97ad'],
    name: { en: 'Knit Trainer', el: 'Πλεκτό Αθλητικό', ru: 'Трикотажные кроссовки' },
    summary: { en: 'Sock-fit knit, light foam sole', el: 'Πλεκτό σαν κάλτσα, ελαφριά σόλα', ru: 'Трикотаж как носок, лёгкая подошва' },
    description: {
      en: 'A sock-fit knit trainer that slips on and stays put, on a light foam sole. Machine-washable at 30°.',
      el: 'Πλεκτό αθλητικό που φοριέται σαν κάλτσα, σε ελαφριά σόλα. Πλένεται στο πλυντήριο στους 30°.',
      ru: 'Трикотажные кроссовки, которые надеваются как носок, на лёгкой подошве. Машинная стирка при 30°.',
    },
    priceCents: 9900,
    colors: [
      { name: { en: 'Lilac', el: 'Λιλά', ru: 'Сиреневый' }, hex: '#c9c2d6' },
      { name: { en: 'Graphite', el: 'Γραφίτης', ru: 'Графит' }, hex: '#3b3d42' },
    ],
    sizes: WOMEN_SHOE_SIZES,
    stock: { '36': 5, '37': 7, '38': 2, '39': 6, '40': 4, '41': 2 },
  },
  {
    parent: 'women',
    slug: 'womens-leather-slide',
    kind: 'slide',
    tone: ['#a2856b', '#785f4a'],
    name: { en: 'Leather Slide Sandal', el: 'Δερμάτινη Παντόφλα Slide', ru: 'Кожаные шлёпанцы' },
    summary: { en: 'Moulded footbed, wide strap', el: 'Ανατομικός πάτος, φαρδύ λουρί', ru: 'Анатомическая стелька, широкий ремешок' },
    description: {
      en: 'A summer slide with a wide leather strap and a moulded, cushioned footbed. Made for Cyprus heat.',
      el: 'Καλοκαιρινή slide με φαρδύ δερμάτινο λουρί και ανατομικό, μαλακό πάτο. Για το καλοκαίρι της Κύπρου.',
      ru: 'Летние шлёпанцы с широким кожаным ремешком и анатомической мягкой стелькой. Для кипрской жары.',
    },
    priceCents: 6900,
    salePriceCents: 4900,
    colors: [
      { name: { en: 'Cognac', el: 'Κονιάκ', ru: 'Коньячный' }, hex: '#a2856b' },
      { name: { en: 'Black', el: 'Μαύρο', ru: 'Чёрный' }, hex: '#1b1b1b' },
    ],
    sizes: WOMEN_SHOE_SIZES,
    stock: { '36': 3, '37': 6, '38': 9, '39': 7, '40': 4, '41': 2 },
  },
]

export const SHOE_TILES: { key: string; kind: GarmentKind; colors: [string, string] }[] = [
  { key: 'men-shoes', kind: 'sneaker', colors: ['#eeebe5', '#d4cfc5'] },
  { key: 'women-shoes', kind: 'runner', colors: ['#cfc7dc', '#a59db3'] },
]
