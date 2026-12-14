/* ============================================================================
 * The rest of the catalogue: enough products that every category has five,
 * so the listing pages, filters and homepage rows look like a real shop.
 *
 * Written compactly — one line per product — with each category's words
 * (summary, description, size guide) in English, Greek and Russian, and a
 * shared colour list. Each product gets drawn artwork in its first colour
 * (npm run art) until real photographs replace it.
 *
 * Added by the full seed, and to an existing database — without deleting
 * anything — by `npm run db:products`.
 * ========================================================================== */

import type { GarmentKind } from './garment-art'
import { MEN_SHOE_SIZES, WOMEN_SHOE_SIZES, SHOE_SIZE_GUIDE } from './shoes'

type T = Record<'en' | 'el' | 'ru', string>

export const COLOURS: Record<string, { hex: string; name: T }> = {
  black: { hex: '#151515', name: { en: 'Black', el: 'Μαύρο', ru: 'Чёрный' } },
  white: { hex: '#f4f2ee', name: { en: 'White', el: 'Λευκό', ru: 'Белый' } },
  bone: { hex: '#e6dfd3', name: { en: 'Bone', el: 'Εκρού', ru: 'Кость' } },
  grey: { hex: '#a3a3a1', name: { en: 'Grey melange', el: 'Γκρι μελανζέ', ru: 'Серый меланж' } },
  charcoal: { hex: '#3b3b3d', name: { en: 'Charcoal', el: 'Ανθρακί', ru: 'Угольный' } },
  navy: { hex: '#25304a', name: { en: 'Navy', el: 'Μπλε navy', ru: 'Тёмно-синий' } },
  olive: { hex: '#5d6248', name: { en: 'Olive', el: 'Λαδί', ru: 'Оливковый' } },
  sand: { hex: '#c8b89c', name: { en: 'Sand', el: 'Άμμος', ru: 'Песочный' } },
  stone: { hex: '#8f8a80', name: { en: 'Stone', el: 'Πέτρα', ru: 'Каменный' } },
  rust: { hex: '#9a4f32', name: { en: 'Rust', el: 'Σκουριά', ru: 'Ржавый' } },
  sage: { hex: '#9aa891', name: { en: 'Sage', el: 'Φασκόμηλο', ru: 'Шалфей' } },
  sky: { hex: '#a9c1d9', name: { en: 'Sky blue', el: 'Γαλάζιο', ru: 'Небесный' } },
  blush: { hex: '#dcb5aa', name: { en: 'Blush', el: 'Ροζ πούδρας', ru: 'Пудровый' } },
  lilac: { hex: '#c3b5d4', name: { en: 'Lilac', el: 'Λιλά', ru: 'Сиреневый' } },
  cream: { hex: '#efe6d2', name: { en: 'Cream', el: 'Κρεμ', ru: 'Кремовый' } },
  brown: { hex: '#6a4b36', name: { en: 'Chocolate', el: 'Σοκολατί', ru: 'Шоколадный' } },
  burgundy: { hex: '#5e2131', name: { en: 'Burgundy', el: 'Μπορντό', ru: 'Бордовый' } },
  denim: { hex: '#4b6382', name: { en: 'Washed denim', el: 'Ξεβαμμένο τζιν', ru: 'Выбеленный деним' } },
  forest: { hex: '#2f4a3a', name: { en: 'Forest', el: 'Κυπαρισσί', ru: 'Лесной' } },
  terracotta: { hex: '#b86a4b', name: { en: 'Terracotta', el: 'Τερακότα', ru: 'Терракота' } },
}

/* Category words, with {name} for the product's English/Greek/Russian name. */
const WORDS: Record<string, { summary: T; description: T }> = {
  't-shirts': {
    summary: { en: 'Organic cotton jersey', el: 'Οργανικό βαμβακερό ζέρσεϊ', ru: 'Органический хлопковый джерси' },
    description: {
      en: '{name} in soft, mid-weight organic cotton jersey that keeps its shape wash after wash. Ribbed neck, clean hem, made to be worn on repeat.',
      el: 'Το {name} από μαλακό οργανικό βαμβάκι μεσαίου βάρους που κρατά το σχήμα του. Ριμπ λαιμόκοψη, καθαρό τελείωμα.',
      ru: '{name} из мягкого органического хлопка средней плотности, который держит форму после стирок. Рибана на горловине.',
    },
  },
  shirts: {
    summary: { en: 'Cotton, relaxed fit', el: 'Βαμβάκι, άνετη γραμμή', ru: 'Хлопок, свободный крой' },
    description: {
      en: '{name} cut relaxed through the body, with a soft collar, real horn-effect buttons and a curved hem that works tucked or untucked.',
      el: 'Το {name} σε άνετη γραμμή, με μαλακό γιακά και στρογγυλεμένο τελείωμα — μέσα ή έξω από το παντελόνι.',
      ru: '{name} свободного кроя с мягким воротником и закруглённым низом — носите навыпуск или заправленной.',
    },
  },
  hoodies: {
    summary: { en: 'Brushed loopback cotton', el: 'Βαμβάκι με χνούδι', ru: 'Хлопок с начёсом' },
    description: {
      en: '{name} in heavyweight brushed cotton: double-layer hood, kangaroo pocket and ribbed cuffs that stay put.',
      el: 'Το {name} από βαρύ βαμβάκι με χνούδι: διπλή κουκούλα, τσέπη καγκουρό και ριμπ μανσέτες.',
      ru: '{name} из плотного хлопка с начёсом: двойной капюшон, карман-кенгуру и манжеты из рибаны.',
    },
  },
  sweatshirts: {
    summary: { en: 'Crew neck, French terry', el: 'Στρογγυλή λαιμόκοψη, French terry', ru: 'Круглый вырез, френч-терри' },
    description: {
      en: '{name}: a crew neck in looped French terry, relaxed through the body with a dropped shoulder.',
      el: 'Το {name}: στρογγυλή λαιμόκοψη από French terry, άνετη γραμμή και χαμηλός ώμος.',
      ru: '{name}: свитшот из петельного френч-терри, свободный силуэт и спущенное плечо.',
    },
  },
  jackets: {
    summary: { en: 'Light layer, all year', el: 'Ελαφρύ πανωφόρι για όλο τον χρόνο', ru: 'Лёгкий слой на весь год' },
    description: {
      en: '{name} — the layer for Cyprus evenings and the in-between months. Clean lines, useful pockets, easy over a tee or a knit.',
      el: 'Το {name} — για τα βράδια της Κύπρου και τους ενδιάμεσους μήνες. Καθαρές γραμμές, πρακτικές τσέπες.',
      ru: '{name} — для кипрских вечеров и межсезонья. Чистые линии и удобные карманы.',
    },
  },
  trousers: {
    summary: { en: 'Relaxed leg, soft waist', el: 'Άνετο πόδι, μαλακή μέση', ru: 'Свободная штанина, мягкий пояс' },
    description: {
      en: '{name} with a comfortable waist and a relaxed, straight leg. Dresses up with a shirt, down with sneakers.',
      el: 'Το {name} με άνετη μέση και ίσιο, χαλαρό πόδι. Με πουκάμισο ή με sneakers.',
      ru: '{name} с удобным поясом и прямой свободной штаниной. С рубашкой или с кедами.',
    },
  },
  shorts: {
    summary: { en: 'Above the knee, easy fit', el: 'Πάνω από το γόνατο', ru: 'Выше колена, свободные' },
    description: {
      en: '{name}: an easy summer short that sits just above the knee, with deep pockets and a soft waistband.',
      el: 'Το {name}: καλοκαιρινό σορτς πάνω από το γόνατο, με βαθιές τσέπες και μαλακή μέση.',
      ru: '{name}: лёгкие летние шорты чуть выше колена, с глубокими карманами и мягким поясом.',
    },
  },
  accessories: {
    summary: { en: 'Everyday essential', el: 'Καθημερινό απαραίτητο', ru: 'На каждый день' },
    description: {
      en: '{name} — the small thing you reach for every day, made to last.',
      el: 'Το {name} — το μικρό που χρειάζεστε κάθε μέρα, φτιαγμένο να κρατά.',
      ru: '{name} — мелочь, к которой тянется рука каждый день. Сделано на годы.',
    },
  },
  tops: {
    summary: { en: 'Stretch rib, close fit', el: 'Ελαστικό ριμπ, εφαρμοστό', ru: 'Эластичный рубчик, по фигуре' },
    description: {
      en: '{name} in a soft stretch rib that moves with you — close-fitting, opaque and easy to layer.',
      el: 'Το {name} από μαλακό ελαστικό ριμπ που κινείται μαζί σας — εφαρμοστό και αδιαφανές.',
      ru: '{name} из мягкого эластичного рубчика — облегает, не просвечивает, легко сочетается.',
    },
  },
  leggings: {
    summary: { en: 'Sculpting, squat-proof', el: 'Σμιλευτικό, αδιαφανές', ru: 'Моделирующие, непрозрачные' },
    description: {
      en: '{name}: high-waisted, squat-proof and sculpting, with a hidden waistband pocket for keys or a card.',
      el: 'Το {name}: ψηλόμεσο, αδιαφανές στα squats, με κρυφή τσέπη στη μέση.',
      ru: '{name}: высокая посадка, не просвечивают в приседе, потайной карман на поясе.',
    },
  },
  dresses: {
    summary: { en: 'Fluid, midi length', el: 'Ρευστό, μίντι', ru: 'Струящееся, миди' },
    description: {
      en: '{name} — fluid, midi length and easy to wear from day to evening.',
      el: 'Το {name} — ρευστό, σε μίντι μήκος, από το πρωί ως το βράδυ.',
      ru: '{name} — струящееся, длины миди, с утра до вечера.',
    },
  },
  shoes: {
    summary: { en: 'Cushioned, all-day comfort', el: 'Μαλακό, άνεση όλη μέρα', ru: 'Мягкие, удобные весь день' },
    description: {
      en: '{name} with a cushioned insole and a grippy rubber sole, built for walking the whole city.',
      el: 'Το {name} με μαλακό πάτο και λαστιχένια σόλα με κράτημα, για περπάτημα όλη μέρα.',
      ru: '{name} с мягкой стелькой и цепкой резиновой подошвой — для прогулок по всему городу.',
    },
  },
}

/* parent, category, slug, kind, [en, el, ru], price €, sale € (0 = none), colours */
type Line = ['men' | 'women', string, string, GarmentKind, [string, string, string], number, number, string[]]

const LINES: Line[] = [
  /* ------------------------------------------------------------------ men */
  ['men', 't-shirts', 'mens-heavyweight-pocket-tee', 'tee', ['Heavyweight Pocket Tee', 'Βαρύ T-shirt με Τσέπη', 'Плотная футболка с карманом'], 32, 0, ['bone', 'black']],
  ['men', 't-shirts', 'mens-essential-crew-tee', 'tee', ['Essential Crew Tee', 'Βασικό T-shirt', 'Базовая футболка'], 22, 0, ['white', 'navy', 'grey']],
  ['men', 't-shirts', 'mens-longline-tee', 'tee', ['Longline Tee', 'Μακρύ T-shirt', 'Удлинённая футболка'], 28, 21, ['charcoal', 'sand']],
  ['men', 't-shirts', 'mens-garment-dyed-tee', 'tee', ['Garment-Dyed Tee', 'T-shirt Βαμμένο στο Ρούχο', 'Футболка окрашенная в изделии'], 30, 0, ['rust', 'sage']],
  ['men', 'shirts', 'mens-oxford-shirt', 'shirt', ['Oxford Shirt', 'Πουκάμισο Oxford', 'Рубашка оксфорд'], 59, 0, ['sky', 'white']],
  ['men', 'shirts', 'mens-linen-camp-shirt', 'shirt', ['Linen Camp-Collar Shirt', 'Λινό Πουκάμισο Camp', 'Льняная рубашка кэмп'], 65, 49, ['sand', 'olive']],
  ['men', 'shirts', 'mens-flannel-overshirt', 'shirt', ['Brushed Flannel Overshirt', 'Φανελένιο Overshirt', 'Фланелевая рубашка-куртка'], 72, 0, ['forest', 'burgundy']],
  ['men', 'shirts', 'mens-poplin-shirt', 'shirt', ['Crisp Poplin Shirt', 'Πουκάμισο Ποπλίνα', 'Рубашка из поплина'], 55, 0, ['white', 'navy']],
  ['men', 'shirts', 'mens-denim-shirt', 'shirt', ['Washed Denim Shirt', 'Τζιν Πουκάμισο', 'Джинсовая рубашка'], 62, 0, ['denim']],
  ['men', 'hoodies', 'mens-zip-hoodie', 'hoodie', ['Zip-Through Hoodie', 'Φούτερ με Φερμουάρ', 'Худи на молнии'], 72, 0, ['grey', 'black']],
  ['men', 'hoodies', 'mens-washed-hoodie', 'hoodie', ['Vintage Wash Hoodie', 'Ξεβαμμένο Φούτερ', 'Худи винтажной стирки'], 69, 52, ['stone', 'forest']],
  ['men', 'hoodies', 'mens-tech-fleece-hoodie', 'hoodie', ['Tech Fleece Hoodie', 'Φούτερ Tech Fleece', 'Худи из технофлиса'], 85, 0, ['charcoal', 'navy']],
  ['men', 'hoodies', 'mens-boxy-hoodie', 'hoodie', ['Boxy Cropped Hoodie', 'Κοντό Φαρδύ Φούτερ', 'Укороченное худи'], 65, 0, ['sand', 'rust']],
  ['men', 'sweatshirts', 'mens-classic-crew', 'sweatshirt', ['Classic Crew Sweatshirt', 'Κλασικό Φούτερ', 'Классический свитшот'], 55, 0, ['grey', 'navy']],
  ['men', 'sweatshirts', 'mens-heavy-crew', 'sweatshirt', ['Heavyweight Crew', 'Βαρύ Φούτερ', 'Плотный свитшот'], 62, 0, ['black', 'bone']],
  ['men', 'sweatshirts', 'mens-half-zip', 'sweatshirt', ['Half-Zip Sweatshirt', 'Φούτερ Μισό Φερμουάρ', 'Свитшот на полумолнии'], 68, 54, ['olive', 'charcoal']],
  ['men', 'sweatshirts', 'mens-raglan-crew', 'sweatshirt', ['Raglan Crew', 'Φούτερ Ρεγκλάν', 'Свитшот реглан'], 52, 0, ['sage', 'stone']],
  ['men', 'sweatshirts', 'mens-waffle-crew', 'sweatshirt', ['Waffle-Knit Crew', 'Φούτερ Waffle', 'Свитшот вафельной вязки'], 58, 0, ['cream', 'brown']],
  ['men', 'jackets', 'mens-quilted-jacket', 'quilted-jacket', ['Quilted Field Jacket', 'Καπιτονέ Μπουφάν', 'Стёганая куртка'], 129, 0, ['olive', 'black']],
  ['men', 'jackets', 'mens-coach-jacket', 'chore-jacket', ['Nylon Coach Jacket', 'Νάιλον Coach Jacket', 'Нейлоновая куртка-коуч'], 95, 75, ['navy', 'black']],
  ['men', 'jackets', 'mens-denim-jacket', 'chore-jacket', ['Rigid Denim Jacket', 'Τζιν Μπουφάν', 'Джинсовая куртка'], 99, 0, ['denim']],
  ['men', 'jackets', 'mens-overshirt-jacket', 'chore-jacket', ['Wool-Blend Overshirt', 'Μάλλινο Overshirt', 'Рубашка-куртка из шерсти'], 115, 0, ['charcoal', 'brown']],
  ['men', 'trousers', 'mens-cargo-trouser', 'trousers', ['Relaxed Cargo Trouser', 'Παντελόνι Cargo', 'Брюки карго'], 79, 0, ['olive', 'black']],
  ['men', 'trousers', 'mens-chino', 'trousers', ['Straight Chino', 'Ίσιο Chino', 'Прямые чиносы'], 65, 49, ['sand', 'navy']],
  ['men', 'trousers', 'mens-jogger', 'trousers', ['Fleece Jogger', 'Παντελόνι Φόρμας', 'Джоггеры'], 55, 0, ['grey', 'charcoal']],
  ['men', 'trousers', 'mens-linen-trouser', 'trousers', ['Linen Drawstring Trouser', 'Λινό Παντελόνι', 'Льняные брюки'], 69, 0, ['bone', 'stone']],
  ['men', 'shorts', 'mens-swim-short', 'shorts', ['Recycled Swim Short', 'Μαγιό Σορτς', 'Плавательные шорты'], 45, 0, ['navy', 'terracotta']],
  ['men', 'shorts', 'mens-sweat-short', 'shorts', ['Fleece Sweat Short', 'Σορτς Φόρμας', 'Трикотажные шорты'], 39, 29, ['grey', 'black']],
  ['men', 'shorts', 'mens-cargo-short', 'shorts', ['Cargo Short', 'Σορτς Cargo', 'Шорты карго'], 49, 0, ['olive', 'sand']],
  ['men', 'shorts', 'mens-linen-short', 'shorts', ['Linen Short', 'Λινό Σορτς', 'Льняные шорты'], 45, 0, ['bone', 'sky']],
  ['men', 'accessories', 'mens-sport-socks-pack', 'socks', ['Sport Socks, 3-Pack', 'Αθλητικές Κάλτσες, 3 Ζευγάρια', 'Спортивные носки, 3 пары'], 16, 0, ['white', 'black']],
  ['men', 'accessories', 'mens-wool-socks', 'socks', ['Merino Wool Socks', 'Μάλλινες Κάλτσες Merino', 'Носки из мериноса'], 18, 0, ['charcoal', 'forest']],
  ['men', 'accessories', 'mens-canvas-tote', 'tote', ['Heavy Canvas Shopper', 'Καμβάς Τσάντα Shopper', 'Холщовый шопер'], 29, 22, ['black', 'sand']],
  ['men', 'accessories', 'mens-gym-tote', 'tote', ['Gym Tote', 'Τσάντα Γυμναστηρίου', 'Сумка для зала'], 35, 0, ['navy']],
  ['men', 'shoes', 'mens-retro-runner', 'runner', ['Retro Runner', 'Retro Runner', 'Ретро-кроссовки'], 115, 0, ['bone', 'navy']],
  ['men', 'shoes', 'mens-canvas-sneaker', 'sneaker', ['Canvas Low Sneaker', 'Πάνινο Sneaker', 'Текстильные кеды'], 69, 52, ['white', 'black']],
  /* ---------------------------------------------------------------- women */
  ['women', 'tops', 'womens-square-neck-top', 'top', ['Square-Neck Rib Top', 'Ριμπ Τοπ Τετράγωνη Λαιμόκοψη', 'Топ с квадратным вырезом'], 29, 0, ['black', 'cream']],
  ['women', 'tops', 'womens-racer-tank', 'top', ['Racer Tank', 'Αθλητικό Αμάνικο', 'Майка-борцовка'], 24, 0, ['white', 'sage']],
  ['women', 'tops', 'womens-long-sleeve-top', 'top', ['Long-Sleeve Rib Top', 'Μακρυμάνικο Ριμπ Τοπ', 'Топ с длинным рукавом'], 34, 26, ['burgundy', 'charcoal']],
  ['women', 'tops', 'womens-sports-bra', 'top', ['Sculpt Sports Bra', 'Αθλητικό Μπουστάκι', 'Спортивный топ'], 32, 0, ['black', 'lilac']],
  ['women', 't-shirts', 'womens-baby-tee', 'tee', ['Fitted Baby Tee', 'Εφαρμοστό Baby Tee', 'Облегающая футболка'], 22, 0, ['white', 'black']],
  ['women', 't-shirts', 'womens-boyfriend-tee', 'tee', ['Boyfriend Tee', 'Boyfriend T-shirt', 'Футболка бойфренд'], 28, 0, ['grey', 'bone']],
  ['women', 't-shirts', 'womens-cropped-tee', 'tee', ['Cropped Boxy Tee', 'Κοντό Φαρδύ T-shirt', 'Укороченная футболка'], 25, 18, ['blush', 'sage']],
  ['women', 't-shirts', 'womens-stripe-tee', 'tee', ['Breton Stripe Tee', 'Ριγέ T-shirt', 'Футболка в полоску'], 32, 0, ['navy', 'cream']],
  ['women', 't-shirts', 'womens-oversized-tee', 'tee', ['Oversized Tee', 'Oversized T-shirt', 'Оверсайз футболка'], 30, 0, ['terracotta', 'charcoal']],
  ['women', 'hoodies', 'womens-oversized-hoodie', 'hoodie', ['Oversized Hoodie', 'Oversized Φούτερ', 'Худи оверсайз'], 65, 0, ['grey', 'lilac']],
  ['women', 'hoodies', 'womens-zip-hoodie', 'cropped-hoodie', ['Cropped Zip Hoodie', 'Κοντό Φούτερ Φερμουάρ', 'Укороченное худи на молнии'], 62, 47, ['black', 'blush']],
  ['women', 'hoodies', 'womens-washed-hoodie', 'hoodie', ['Washed Relaxed Hoodie', 'Ξεβαμμένο Φούτερ', 'Худи винтажной стирки'], 59, 0, ['sage', 'stone']],
  ['women', 'hoodies', 'womens-fleece-hoodie', 'cropped-hoodie', ['Sherpa-Lined Hoodie', 'Φούτερ με Γούνινη Φόδρα', 'Худи на шерпе'], 79, 0, ['cream', 'brown']],
  ['women', 'sweatshirts', 'womens-crew-sweat', 'sweatshirt', ['Relaxed Crew Sweatshirt', 'Άνετο Φούτερ', 'Свободный свитшот'], 52, 0, ['grey', 'cream']],
  ['women', 'sweatshirts', 'womens-cropped-sweat', 'sweatshirt', ['Cropped Sweatshirt', 'Κοντό Φούτερ', 'Укороченный свитшот'], 48, 36, ['blush', 'black']],
  ['women', 'sweatshirts', 'womens-half-zip-sweat', 'sweatshirt', ['Half-Zip Pullover', 'Φούτερ Μισό Φερμουάρ', 'Пуловер на полумолнии'], 62, 0, ['navy', 'sage']],
  ['women', 'sweatshirts', 'womens-boat-neck-sweat', 'sweatshirt', ['Boat-Neck Sweatshirt', 'Φούτερ Βαρκάκι', 'Свитшот с вырезом лодочка'], 55, 0, ['stone', 'lilac']],
  ['women', 'sweatshirts', 'womens-varsity-sweat', 'sweatshirt', ['Varsity Crew', 'Varsity Φούτερ', 'Свитшот варсити'], 58, 0, ['burgundy', 'forest']],
  ['women', 'jackets', 'womens-cropped-denim-jacket', 'chore-jacket', ['Cropped Denim Jacket', 'Κοντό Τζιν Μπουφάν', 'Укороченная джинсовая куртка'], 89, 0, ['denim', 'white']],
  ['women', 'jackets', 'womens-trench-jacket', 'chore-jacket', ['Short Trench Jacket', 'Κοντό Τρεντσκότ', 'Короткий тренч'], 135, 99, ['sand', 'black']],
  ['women', 'jackets', 'womens-puffer-vest', 'quilted-jacket', ['Quilted Puffer', 'Καπιτονέ Puffer', 'Стёганый пуховик'], 119, 0, ['black', 'cream']],
  ['women', 'jackets', 'womens-utility-jacket', 'chore-jacket', ['Utility Overshirt Jacket', 'Μπουφάν Utility', 'Куртка в стиле утилити'], 99, 0, ['olive', 'stone']],
  ['women', 'leggings', 'womens-flare-legging', 'leggings', ['Flared Legging', 'Καμπάνα Κολάν', 'Расклешённые леггинсы'], 49, 0, ['black', 'charcoal']],
  ['women', 'leggings', 'womens-seamless-legging', 'leggings', ['Seamless Rib Legging', 'Κολάν Χωρίς Ραφές', 'Бесшовные леггинсы'], 45, 34, ['lilac', 'sage']],
  ['women', 'leggings', 'womens-pocket-legging', 'leggings', ['Side-Pocket Legging', 'Κολάν με Πλαϊνές Τσέπες', 'Леггинсы с карманами'], 52, 0, ['navy', 'burgundy']],
  ['women', 'leggings', 'womens-7-8-legging', 'leggings', ['7/8 Training Legging', 'Κολάν 7/8', 'Леггинсы 7/8'], 42, 0, ['forest', 'black']],
  ['women', 'trousers', 'womens-wide-leg-trouser', 'trousers', ['Wide-Leg Trouser', 'Φαρδύ Παντελόνι', 'Широкие брюки'], 69, 0, ['black', 'cream']],
  ['women', 'trousers', 'womens-linen-trouser', 'trousers', ['Linen Pull-On Trouser', 'Λινό Παντελόνι', 'Льняные брюки'], 65, 49, ['sand', 'white']],
  ['women', 'trousers', 'womens-cargo-trouser', 'trousers', ['Parachute Cargo', 'Παντελόνι Parachute', 'Брюки-парашюты'], 72, 0, ['olive', 'stone']],
  ['women', 'trousers', 'womens-tailored-trouser', 'trousers', ['Tailored Straight Trouser', 'Ραφτό Ίσιο Παντελόνι', 'Классические прямые брюки'], 79, 0, ['charcoal', 'brown']],
  ['women', 'trousers', 'womens-jogger', 'trousers', ['Relaxed Jogger', 'Άνετο Παντελόνι Φόρμας', 'Свободные джоггеры'], 52, 0, ['grey', 'blush']],
  ['women', 'shorts', 'womens-biker-short', 'shorts', ['Sculpt Biker Short', 'Σορτς Ποδηλάτου', 'Велосипедки'], 34, 0, ['black', 'navy']],
  ['women', 'shorts', 'womens-linen-short', 'shorts', ['Linen Paperbag Short', 'Λινό Σορτς Paperbag', 'Льняные шорты'], 42, 31, ['sand', 'sage']],
  ['women', 'shorts', 'womens-denim-short', 'shorts', ['Denim Mom Short', 'Τζιν Σορτς Mom', 'Джинсовые шорты'], 45, 0, ['denim', 'white']],
  ['women', 'shorts', 'womens-sweat-short', 'shorts', ['Fleece Sweat Short', 'Σορτς Φόρμας', 'Трикотажные шорты'], 32, 0, ['grey', 'lilac']],
  ['women', 'shorts', 'womens-running-short', 'shorts', ['Running Short', 'Σορτς Τρεξίματος', 'Беговые шорты'], 35, 0, ['black', 'terracotta']],
  ['women', 'dresses', 'womens-rib-midi-dress', 'dress', ['Rib Midi Dress', 'Ριμπ Μίντι Φόρεμα', 'Платье миди в рубчик'], 59, 0, ['black', 'brown']],
  ['women', 'dresses', 'womens-linen-dress', 'dress', ['Linen Sun Dress', 'Λινό Καλοκαιρινό Φόρεμα', 'Льняной сарафан'], 79, 59, ['white', 'terracotta']],
  ['women', 'dresses', 'womens-shirt-dress', 'dress', ['Poplin Shirt Dress', 'Φόρεμα Σεμιζιέ', 'Платье-рубашка'], 85, 0, ['sky', 'sand']],
  ['women', 'dresses', 'womens-satin-dress', 'dress', ['Satin Cowl Dress', 'Σατέν Φόρεμα', 'Атласное платье'], 95, 0, ['burgundy', 'forest']],
  ['women', 'accessories', 'womens-mini-tote', 'tote', ['Mini Canvas Tote', 'Μίνι Πάνινη Τσάντα', 'Мини-шопер'], 25, 0, ['cream', 'black']],
  ['women', 'accessories', 'womens-gym-tote', 'tote', ['Weekender Tote', 'Τσάντα Weekender', 'Сумка выходного дня'], 45, 34, ['brown', 'stone']],
  ['women', 'accessories', 'womens-crew-socks', 'socks', ['Rib Crew Socks, 3-Pack', 'Ριμπ Κάλτσες, 3 Ζευγάρια', 'Носки в рубчик, 3 пары'], 15, 0, ['white', 'blush']],
  ['women', 'accessories', 'womens-yoga-socks', 'socks', ['Grip Pilates Socks', 'Αντιολισθητικές Κάλτσες Pilates', 'Носки для пилатеса'], 14, 0, ['lilac', 'grey']],
  ['women', 'shoes', 'womens-ballet-sneaker', 'sneaker', ['Ballet Sneaker', 'Ballet Sneaker', 'Кеды-балетки'], 89, 0, ['black', 'blush']],
  ['women', 'shoes', 'womens-trail-runner', 'runner', ['Trail Runner', 'Trail Runner', 'Трейловые кроссовки'], 125, 95, ['sage', 'charcoal']],
]

const APPAREL = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const WOMEN_APPAREL = ['XS', 'S', 'M', 'L', 'XL']

/* Stock that looks like a real shop: plenty in the middle sizes, a few
   lows, the odd sold-out size. Deterministic, so every seed is the same. */
function stockFor(slug: string, sizes: string[], colourIndex: number): Record<string, number> {
  let h = 0
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const out: Record<string, number> = {}
  sizes.forEach((size, i) => {
    h = (h * 1103515245 + 12345) >>> 0
    const middle = 1 - Math.abs(i - (sizes.length - 1) / 2) / sizes.length
    const n = Math.round((h % 9) * middle + 1) - colourIndex
    out[size] = h % 13 === 0 ? 0 : Math.max(0, n)
  })
  return out
}

const fill = (template: T, name: T): T => ({
  en: template.en.replace('{name}', name.en),
  el: template.el.replace('{name}', name.el),
  ru: template.ru.replace('{name}', name.ru),
})

export type MoreProduct = {
  parent: 'men' | 'women'
  category: string
  slug: string
  kind: GarmentKind
  tone: [string, string]
  name: T
  summary: T
  description: T
  sizeGuide: T | null
  priceCents: number
  salePriceCents: number | null
  colors: { name: T; hex: string; stock: Record<string, number> }[]
  sizes: string[]
}

const APPAREL_GUIDE: T = {
  en: 'Chest, cm — XS 86 · S 92 · M 98 · L 104 · XL 112 · XXL 120. Between sizes? Take the larger for a relaxed fit.',
  el: 'Στήθος, εκ. — XS 86 · S 92 · M 98 · L 104 · XL 112 · XXL 120. Ανάμεσα σε δύο; Πάρτε το μεγαλύτερο.',
  ru: 'Грудь, см — XS 86 · S 92 · M 98 · L 104 · XL 112 · XXL 120. Между размерами — берите больший.',
}

export const MORE: MoreProduct[] = LINES.map(([parent, category, slug, kind, [en, el, ru], price, sale, colourKeys]) => {
  const name = { en, el, ru }
  const oneSize = category === 'accessories'
  const sizes = category === 'shoes' ? (parent === 'men' ? MEN_SHOE_SIZES : WOMEN_SHOE_SIZES) : oneSize ? ['One size'] : parent === 'women' ? WOMEN_APPAREL : APPAREL
  const first = COLOURS[colourKeys[0]]
  return {
    parent,
    category,
    slug,
    kind,
    tone: [first.hex, first.hex],
    name,
    summary: WORDS[category].summary,
    description: fill(WORDS[category].description, name),
    sizeGuide: category === 'shoes' ? SHOE_SIZE_GUIDE : oneSize ? null : APPAREL_GUIDE,
    priceCents: price * 100,
    salePriceCents: sale ? sale * 100 : null,
    sizes,
    colors: colourKeys.map((key, i) => ({
      name: COLOURS[key].name,
      hex: COLOURS[key].hex,
      stock: oneSize ? { 'One size': 12 - i * 3 } : stockFor(slug, sizes, i),
    })),
  }
})
