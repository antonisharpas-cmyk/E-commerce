/* ============================================================================
 * What each product is made of, how it fits and how to care for it — in
 * English, Greek and Russian. Written for the demo catalogue; edit the words
 * here, or clear a product's field in the database to have it refilled.
 *
 * Filled in by the media sync (npm run dev / npm start) ONLY where a product
 * has none yet, so nothing an owner has written is ever overwritten.
 * ========================================================================== */

type T = Record<'en' | 'el' | 'ru', string>

/* ------------------------------------------------------------- materials -- */

/** The Fabric filter. The key is stored on the product; the label is shown. */
export const MATERIALS: Record<string, { label: T; care: T }> = {
  cotton: {
    label: { en: 'Cotton', el: 'Βαμβάκι', ru: 'Хлопок' },
    care: {
      en: 'Machine wash at 30°C inside out with similar colours. Do not tumble dry. Warm iron on the reverse.',
      el: 'Πλύσιμο στο πλυντήριο στους 30°C ανάποδα, με παρόμοια χρώματα. Όχι στεγνωτήριο. Σιδέρωμα σε μέτρια θερμοκρασία από την ανάποδη.',
      ru: 'Машинная стирка при 30°C наизнанку с вещами похожих цветов. Не сушить в барабане. Гладить с изнанки при средней температуре.',
    },
  },
  linen: {
    label: { en: 'Linen', el: 'Λινό', ru: 'Лён' },
    care: {
      en: 'Machine wash at 30°C on a gentle cycle. Dry flat or on a hanger. Iron while slightly damp — the soft creases are part of linen.',
      el: 'Πλύσιμο στους 30°C σε ήπιο πρόγραμμα. Στέγνωμα απλωμένο ή σε κρεμάστρα. Σιδέρωμα ελαφρώς νωπό — οι απαλές τσακίσεις είναι μέρος του λινού.',
      ru: 'Деликатная стирка при 30°C. Сушить в расправленном виде или на вешалке. Гладить слегка влажным — мягкие заломы естественны для льна.',
    },
  },
  denim: {
    label: { en: 'Denim', el: 'Τζιν', ru: 'Деним' },
    care: {
      en: 'Wash rarely, inside out, at 30°C with dark colours. Line dry. The colour softens beautifully over time.',
      el: 'Πλένετε σπάνια, ανάποδα, στους 30°C με σκούρα χρώματα. Στέγνωμα σε σκοινί. Το χρώμα ξεθωριάζει όμορφα με τον καιρό.',
      ru: 'Стирать редко, наизнанку, при 30°C с тёмными вещами. Сушить на верёвке. Со временем цвет красиво выцветает.',
    },
  },
  wool: {
    label: { en: 'Wool', el: 'Μαλλί', ru: 'Шерсть' },
    care: {
      en: 'Hand wash cold or use the wool cycle. Dry flat, away from direct heat. Air between wears — wool refreshes itself.',
      el: 'Πλύσιμο στο χέρι σε κρύο νερό ή σε πρόγραμμα για μάλλινα. Στέγνωμα απλωμένο, μακριά από πηγές θερμότητας. Αερίστε το ανάμεσα στις χρήσεις.',
      ru: 'Ручная стирка в холодной воде или режим «шерсть». Сушить в расправленном виде вдали от тепла. Проветривайте между носками.',
    },
  },
  fleece: {
    label: { en: 'Fleece', el: 'Φλις', ru: 'Флис' },
    care: {
      en: 'Machine wash at 30°C inside out. Do not tumble dry, bleach or use fabric softener — it flattens the brushed back.',
      el: 'Πλύσιμο στους 30°C ανάποδα. Όχι στεγνωτήριο, χλωρίνη ή μαλακτικό — πατικώνουν το χνουδωτό εσωτερικό.',
      ru: 'Стирка при 30°C наизнанку. Не сушить в барабане, без отбеливателя и кондиционера — они сминают начёс.',
    },
  },
  technical: {
    label: { en: 'Technical', el: 'Τεχνικό ύφασμα', ru: 'Технический материал' },
    care: {
      en: 'Machine wash at 30°C. No fabric softener — it blocks the stretch and the sweat-wicking. Line dry; it is dry within hours.',
      el: 'Πλύσιμο στους 30°C. Χωρίς μαλακτικό — εμποδίζει την ελαστικότητα και την απορρόφηση του ιδρώτα. Στέγνωμα σε σκοινί, στεγνώνει σε λίγες ώρες.',
      ru: 'Стирка при 30°C. Без кондиционера — он мешает эластичности и отводу влаги. Сушить на верёвке, высыхает за несколько часов.',
    },
  },
  satin: {
    label: { en: 'Satin', el: 'Σατέν', ru: 'Атлас' },
    care: {
      en: 'Hand wash cold or dry clean. Do not wring. Steam or iron on low, on the reverse.',
      el: 'Πλύσιμο στο χέρι σε κρύο νερό ή στεγνό καθάρισμα. Μην το στύβετε. Ατμός ή σιδέρωμα σε χαμηλή θερμοκρασία από την ανάποδη.',
      ru: 'Ручная стирка в холодной воде или химчистка. Не отжимать. Отпаривать или гладить на низкой температуре с изнанки.',
    },
  },
  canvas: {
    label: { en: 'Canvas', el: 'Καμβάς', ru: 'Канвас' },
    care: {
      en: 'Spot clean with a damp cloth, or hand wash cold and reshape while damp. Do not tumble dry.',
      el: 'Καθαρισμός τοπικά με υγρό πανί ή πλύσιμο στο χέρι σε κρύο νερό. Δώστε σχήμα όσο είναι νωπό. Όχι στεγνωτήριο.',
      ru: 'Точечная чистка влажной тканью или ручная стирка в холодной воде; придать форму, пока влажный. Не сушить в барабане.',
    },
  },
  leather: {
    label: { en: 'Leather', el: 'Δέρμα', ru: 'Кожа' },
    care: {
      en: 'Wipe with a soft damp cloth. Let dry naturally, away from heat, and treat with a leather conditioner now and then.',
      el: 'Σκουπίστε με μαλακό νωπό πανί. Αφήστε να στεγνώσει φυσικά, μακριά από θερμότητα, και περιποιηθείτε με κρέμα δέρματος κατά καιρούς.',
      ru: 'Протирать мягкой влажной тканью. Сушить естественным образом вдали от тепла, время от времени обрабатывать кондиционером для кожи.',
    },
  },
  suede: {
    label: { en: 'Suede', el: 'Καστόρι', ru: 'Замша' },
    care: {
      en: 'Protect with a suede spray before the first wear. Brush when dry with a suede brush; never wash.',
      el: 'Προστατέψτε με σπρέι για καστόρι πριν την πρώτη χρήση. Βουρτσίστε όταν είναι στεγνό με ειδική βούρτσα· ποτέ πλύσιμο.',
      ru: 'Перед первой ноской обработайте защитным спреем для замши. Чистите сухой щёткой для замши; не стирать.',
    },
  },
}

/* ----------------------------------------------------------- composition -- */

const C: Record<string, T> = {
  jersey: { en: '100% organic cotton jersey, 180 gsm', el: '100% οργανικό βαμβακερό ζέρσεϊ, 180 gsm', ru: '100% органический хлопковый джерси, 180 г/м²' },
  heavyJersey: { en: '100% cotton heavyweight jersey, 240 gsm', el: '100% βαμβακερό βαρύ ζέρσεϊ, 240 gsm', ru: '100% хлопок, плотный джерси, 240 г/м²' },
  loopback: { en: '100% organic cotton brushed loopback, 400 gsm', el: '100% οργανικό βαμβάκι, χνουδωτό εσωτερικό, 400 gsm', ru: '100% органический хлопок с начёсом, 400 г/м²' },
  fleece: { en: '80% cotton, 20% recycled polyester fleece, 330 gsm', el: '80% βαμβάκι, 20% ανακυκλωμένος πολυεστέρας φλις, 330 gsm', ru: '80% хлопок, 20% переработанный полиэстер, флис 330 г/м²' },
  techFleece: { en: '64% cotton, 36% polyester double-knit, 300 gsm', el: '64% βαμβάκι, 36% πολυεστέρας, διπλή πλέξη, 300 gsm', ru: '64% хлопок, 36% полиэстер, двойной трикотаж, 300 г/м²' },
  sherpa: { en: 'Outer: 100% cotton fleece. Lining: 100% recycled polyester sherpa', el: 'Εξωτερικό: 100% βαμβακερό φλις. Φόδρα: 100% ανακυκλωμένο πολυεστερικό sherpa', ru: 'Верх: 100% хлопковый флис. Подкладка: 100% переработанный полиэстер (шерпа)' },
  waffle: { en: '100% cotton waffle knit', el: '100% βαμβάκι, πλέξη waffle', ru: '100% хлопок, вафельная вязка' },
  poplin: { en: '100% cotton poplin', el: '100% βαμβακερό ποπλίνα', ru: '100% хлопковый поплин' },
  oxford: { en: '100% cotton Oxford weave', el: '100% βαμβάκι, ύφανση Oxford', ru: '100% хлопок, оксфордское плетение' },
  flannel: { en: '100% brushed cotton flannel', el: '100% βαμβακερή φανέλα, βουρτσισμένη', ru: '100% хлопковая фланель с начёсом' },
  linen: { en: '100% European linen', el: '100% ευρωπαϊκό λινό', ru: '100% европейский лён' },
  linenBlend: { en: '55% linen, 45% cotton', el: '55% λινό, 45% βαμβάκι', ru: '55% лён, 45% хлопок' },
  rigidDenim: { en: '100% cotton rigid denim, 13.5 oz', el: '100% βαμβακερό άκαμπτο τζιν, 13,5 oz', ru: '100% хлопок, жёсткий деним 13,5 унций' },
  chambray: { en: '100% cotton denim chambray, 6 oz', el: '100% βαμβακερό τζιν σαμπρέ, 6 oz', ru: '100% хлопок, деним-шамбре 6 унций' },
  stretchDenim: { en: '98% cotton, 2% elastane denim', el: '98% βαμβάκι, 2% ελαστάνη, τζιν', ru: '98% хлопок, 2% эластан, деним' },
  twill: { en: '98% cotton, 2% elastane twill', el: '98% βαμβάκι, 2% ελαστάνη, twill', ru: '98% хлопок, 2% эластан, твил' },
  gabardine: { en: '100% cotton gabardine with a water-repellent finish', el: '100% βαμβακερή γκαμπαρντίνα με αδιάβροχο φινίρισμα', ru: '100% хлопковый габардин с водоотталкивающей отделкой' },
  nylon: { en: '100% recycled nylon, water-repellent; mesh lining', el: '100% ανακυκλωμένο νάιλον, αδιάβροχο· φόδρα από δίχτυ', ru: '100% переработанный нейлон, водоотталкивающий; подкладка из сетки' },
  quilted: { en: 'Shell: 100% recycled nylon. Padding: 100% recycled polyester', el: 'Εξωτερικό: 100% ανακυκλωμένο νάιλον. Γέμιση: 100% ανακυκλωμένος πολυεστέρας', ru: 'Верх: 100% переработанный нейлон. Утеплитель: 100% переработанный полиэстер' },
  woolBlend: { en: '60% wool, 40% recycled polyester', el: '60% μαλλί, 40% ανακυκλωμένος πολυεστέρας', ru: '60% шерсть, 40% переработанный полиэстер' },
  merino: { en: '80% merino wool, 18% polyamide, 2% elastane', el: '80% μαλλί merino, 18% πολυαμίδιο, 2% ελαστάνη', ru: '80% шерсть мериноса, 18% полиамид, 2% эластан' },
  sock: { en: '78% combed cotton, 20% polyamide, 2% elastane', el: '78% χτενισμένο βαμβάκι, 20% πολυαμίδιο, 2% ελαστάνη', ru: '78% чёсаный хлопок, 20% полиамид, 2% эластан' },
  gripSock: { en: '75% cotton, 22% polyamide, 3% elastane; silicone grip sole', el: '75% βαμβάκι, 22% πολυαμίδιο, 3% ελαστάνη· αντιολισθητική σιλικόνη στη σόλα', ru: '75% хлопок, 22% полиамид, 3% эластан; силиконовая нескользящая подошва' },
  performance: { en: '75% recycled polyester, 25% elastane, 260 gsm', el: '75% ανακυκλωμένος πολυεστέρας, 25% ελαστάνη, 260 gsm', ru: '75% переработанный полиэстер, 25% эластан, 260 г/м²' },
  seamless: { en: '60% nylon, 32% polyester, 8% elastane, seamless knit', el: '60% νάιλον, 32% πολυεστέρας, 8% ελαστάνη, χωρίς ραφές', ru: '60% нейлон, 32% полиэстер, 8% эластан, бесшовная вязка' },
  rib: { en: '95% cotton, 5% elastane rib', el: '95% βαμβάκι, 5% ελαστάνη, ριμπ', ru: '95% хлопок, 5% эластан, рубчик' },
  satin: { en: '100% recycled polyester satin', el: '100% ανακυκλωμένο πολυεστερικό σατέν', ru: '100% переработанный полиэстер, атлас' },
  canvas: { en: '100% cotton canvas, 12 oz', el: '100% βαμβακερός καμβάς, 12 oz', ru: '100% хлопковый канвас, 12 унций' },
  nylonBag: { en: '100% recycled nylon, water-repellent', el: '100% ανακυκλωμένο νάιλον, αδιάβροχο', ru: '100% переработанный нейлон, водоотталкивающий' },
  swim: { en: '100% recycled polyester from plastic bottles; mesh inner brief', el: '100% ανακυκλωμένος πολυεστέρας από πλαστικά μπουκάλια· εσωτερικό σλιπ από δίχτυ', ru: '100% полиэстер из переработанных бутылок; сетчатые плавки внутри' },
  runShort: { en: '100% recycled polyester, lightweight woven; built-in brief', el: '100% ανακυκλωμένος πολυεστέρας, ελαφρύ ύφασμα· ενσωματωμένο εσωρούχο', ru: '100% переработанный полиэстер, лёгкая ткань; встроенные трусы' },
  leatherSneaker: { en: 'Upper: full-grain leather. Lining: leather. Sole: rubber', el: 'Πάνω μέρος: φυσικό δέρμα. Φόδρα: δέρμα. Σόλα: καουτσούκ', ru: 'Верх: натуральная кожа. Подкладка: кожа. Подошва: резина' },
  canvasSneaker: { en: 'Upper: cotton canvas. Sole: vulcanised rubber', el: 'Πάνω μέρος: βαμβακερός καμβάς. Σόλα: βουλκανισμένο καουτσούκ', ru: 'Верх: хлопковый канвас. Подошва: вулканизированная резина' },
  runner: { en: 'Upper: engineered mesh and suede. Midsole: EVA foam. Outsole: rubber', el: 'Πάνω μέρος: διχτυωτό ύφασμα και καστόρι. Ενδιάμεση σόλα: αφρός EVA. Σόλα: καουτσούκ', ru: 'Верх: сетка и замша. Промежуточная подошва: пена EVA. Подошва: резина' },
  knitTrainer: { en: 'Upper: recycled knit. Midsole: EVA foam. Outsole: rubber', el: 'Πάνω μέρος: ανακυκλωμένο πλεκτό. Ενδιάμεση σόλα: αφρός EVA. Σόλα: καουτσούκ', ru: 'Верх: переработанный трикотаж. Промежуточная подошва: пена EVA. Подошва: резина' },
  suedeBoot: { en: 'Upper: suede. Lining: leather. Sole: rubber', el: 'Πάνω μέρος: καστόρι. Φόδρα: δέρμα. Σόλα: καουτσούκ', ru: 'Верх: замша. Подкладка: кожа. Подошва: резина' },
  leatherSlide: { en: 'Upper and footbed: leather. Sole: rubber', el: 'Πάνω μέρος και πέλμα: δέρμα. Σόλα: καουτσούκ', ru: 'Верх и стелька: кожа. Подошва: резина' },
}

/** product slug → [filter material, composition] */
export const PRODUCT_MATERIAL: Record<string, [string, keyof typeof C]> = {
  /* men */
  'mens-canvas-tote': ['canvas', 'canvas'],
  'mens-gym-tote': ['technical', 'nylonBag'],
  'mens-sport-socks-pack': ['cotton', 'sock'],
  'mens-wool-socks': ['wool', 'merino'],
  'ribbed-cotton-socks-three-pack': ['cotton', 'sock'],
  'mens-boxy-hoodie': ['cotton', 'loopback'],
  'mens-oversized-heavyweight-hoodie': ['cotton', 'loopback'],
  'mens-tech-fleece-hoodie': ['fleece', 'techFleece'],
  'mens-washed-hoodie': ['cotton', 'loopback'],
  'mens-zip-hoodie': ['fleece', 'fleece'],
  'mens-coach-jacket': ['technical', 'nylon'],
  'mens-cotton-chore-jacket': ['cotton', 'twill'],
  'mens-denim-jacket': ['denim', 'rigidDenim'],
  'mens-overshirt-jacket': ['wool', 'woolBlend'],
  'mens-quilted-jacket': ['technical', 'quilted'],
  'mens-denim-shirt': ['denim', 'chambray'],
  'mens-flannel-overshirt': ['cotton', 'flannel'],
  'mens-linen-camp-shirt': ['linen', 'linen'],
  'mens-oxford-shirt': ['cotton', 'oxford'],
  'mens-poplin-shirt': ['cotton', 'poplin'],
  'mens-canvas-sneaker': ['canvas', 'canvasSneaker'],
  'mens-cloud-runner': ['technical', 'runner'],
  'mens-court-leather-sneaker': ['leather', 'leatherSneaker'],
  'mens-retro-runner': ['suede', 'runner'],
  'mens-suede-chelsea-boot': ['suede', 'suedeBoot'],
  'mens-cargo-short': ['cotton', 'twill'],
  'mens-linen-short': ['linen', 'linenBlend'],
  'mens-pleated-short': ['cotton', 'twill'],
  'mens-sweat-short': ['fleece', 'fleece'],
  'mens-swim-short': ['technical', 'swim'],
  'mens-classic-crew': ['cotton', 'loopback'],
  'mens-half-zip': ['fleece', 'fleece'],
  'mens-heavy-crew': ['cotton', 'loopback'],
  'mens-raglan-crew': ['cotton', 'loopback'],
  'mens-waffle-crew': ['cotton', 'waffle'],
  'mens-boxy-cotton-tee': ['cotton', 'heavyJersey'],
  'mens-essential-crew-tee': ['cotton', 'jersey'],
  'mens-garment-dyed-tee': ['cotton', 'heavyJersey'],
  'mens-heavyweight-pocket-tee': ['cotton', 'heavyJersey'],
  'mens-longline-tee': ['cotton', 'jersey'],
  'mens-cargo-trouser': ['cotton', 'twill'],
  'mens-chino': ['cotton', 'twill'],
  'mens-jogger': ['fleece', 'fleece'],
  'mens-linen-trouser': ['linen', 'linen'],
  'mens-pleated-wide-trouser': ['wool', 'woolBlend'],
  /* women */
  'canvas-tote-bag': ['canvas', 'canvas'],
  'womens-crew-socks': ['cotton', 'sock'],
  'womens-gym-tote': ['canvas', 'canvas'],
  'womens-mini-tote': ['canvas', 'canvas'],
  'womens-yoga-socks': ['cotton', 'gripSock'],
  'womens-bias-cut-slip-dress': ['satin', 'satin'],
  'womens-linen-dress': ['linen', 'linen'],
  'womens-rib-midi-dress': ['cotton', 'rib'],
  'womens-satin-dress': ['satin', 'satin'],
  'womens-shirt-dress': ['cotton', 'poplin'],
  'womens-cropped-hoodie': ['cotton', 'loopback'],
  'womens-fleece-hoodie': ['fleece', 'sherpa'],
  'womens-oversized-hoodie': ['cotton', 'loopback'],
  'womens-washed-hoodie': ['cotton', 'loopback'],
  'womens-zip-hoodie': ['fleece', 'fleece'],
  'womens-cropped-denim-jacket': ['denim', 'rigidDenim'],
  'womens-puffer-vest': ['technical', 'quilted'],
  'womens-quilted-liner-jacket': ['technical', 'quilted'],
  'womens-trench-jacket': ['cotton', 'gabardine'],
  'womens-utility-jacket': ['cotton', 'twill'],
  'womens-7-8-legging': ['technical', 'performance'],
  'womens-flare-legging': ['technical', 'performance'],
  'womens-pocket-legging': ['technical', 'performance'],
  'womens-sculpt-high-waist-legging': ['technical', 'performance'],
  'womens-seamless-legging': ['technical', 'seamless'],
  'womens-ballet-sneaker': ['leather', 'leatherSneaker'],
  'womens-knit-trainer': ['technical', 'knitTrainer'],
  'womens-leather-slide': ['leather', 'leatherSlide'],
  'womens-platform-court-sneaker': ['leather', 'leatherSneaker'],
  'womens-trail-runner': ['technical', 'runner'],
  'womens-biker-short': ['technical', 'performance'],
  'womens-denim-short': ['denim', 'stretchDenim'],
  'womens-linen-short': ['linen', 'linenBlend'],
  'womens-running-short': ['technical', 'runShort'],
  'womens-sweat-short': ['fleece', 'fleece'],
  'womens-boat-neck-sweat': ['cotton', 'loopback'],
  'womens-crew-sweat': ['cotton', 'loopback'],
  'womens-cropped-sweat': ['cotton', 'loopback'],
  'womens-half-zip-sweat': ['fleece', 'fleece'],
  'womens-varsity-sweat': ['cotton', 'loopback'],
  'womens-baby-tee': ['cotton', 'rib'],
  'womens-boyfriend-tee': ['cotton', 'jersey'],
  'womens-cropped-tee': ['cotton', 'heavyJersey'],
  'womens-oversized-tee': ['cotton', 'heavyJersey'],
  'womens-stripe-tee': ['cotton', 'jersey'],
  'womens-long-sleeve-top': ['cotton', 'rib'],
  'womens-racer-tank': ['technical', 'seamless'],
  'womens-ribbed-seamless-top': ['technical', 'seamless'],
  'womens-sports-bra': ['technical', 'performance'],
  'womens-square-neck-top': ['cotton', 'rib'],
  'womens-cargo-trouser': ['technical', 'nylon'],
  'womens-jogger': ['fleece', 'fleece'],
  'womens-linen-trouser': ['linen', 'linen'],
  'womens-tailored-trouser': ['wool', 'woolBlend'],
  'womens-wide-leg-trouser': ['cotton', 'twill'],
}

/* ------------------------------------------------------------------- fit -- */

const MODEL = {
  men: { en: 'Model is 185 cm and wears size M.', el: 'Το μοντέλο έχει ύψος 185 εκ. και φοράει M.', ru: 'Рост модели 185 см, на ней размер M.' },
  women: { en: 'Model is 174 cm and wears size S.', el: 'Το μοντέλο έχει ύψος 174 εκ. και φοράει S.', ru: 'Рост модели 174 см, на ней размер S.' },
}

/** category slug → how it fits (before the model line). */
const FIT: Record<string, T> = {
  't-shirts': { en: 'Regular fit with a relaxed shoulder — true to size; size up for a boxier look.', el: 'Κανονική γραμμή με χαλαρό ώμο — αντιστοιχεί στο νούμερο· ένα νούμερο πάνω για πιο φαρδύ look.', ru: 'Свободный крой с мягким плечом — соответствует размеру; берите на размер больше для более объёмного силуэта.' },
  shirts: { en: 'Relaxed fit through the body with a soft collar — true to size.', el: 'Άνετη γραμμή στο σώμα με μαλακό γιακά — αντιστοιχεί στο νούμερο.', ru: 'Свободный крой по корпусу, мягкий воротник — соответствует размеру.' },
  hoodies: { en: 'Oversized fit with dropped shoulders — take your usual size for the intended look.', el: 'Oversized γραμμή με πεσμένο ώμο — πάρτε το συνηθισμένο σας νούμερο.', ru: 'Оверсайз со спущенным плечом — берите свой обычный размер.' },
  sweatshirts: { en: 'Relaxed fit with ribbed cuffs and hem — true to size.', el: 'Άνετη γραμμή με ριμπ μανσέτες και τελείωμα — αντιστοιχεί στο νούμερο.', ru: 'Свободный крой, манжеты и низ на резинке — соответствует размеру.' },
  jackets: { en: 'Regular fit with room for a hoodie underneath — true to size.', el: 'Κανονική γραμμή με χώρο για φούτερ από μέσα — αντιστοιχεί στο νούμερο.', ru: 'Прямой крой, под него помещается худи — соответствует размеру.' },
  trousers: { en: 'Mid rise, relaxed through the leg — true to size. Inside leg 81 cm in size M.', el: 'Μεσαίο ύψος μέσης, άνετο πόδι — αντιστοιχεί στο νούμερο. Εσωτερικό μήκος 81 εκ. στο M.', ru: 'Средняя посадка, свободные штанины — соответствует размеру. Длина по внутреннему шву 81 см в размере M.' },
  shorts: { en: 'Mid rise with an above-the-knee length — true to size.', el: 'Μεσαίο ύψος μέσης, μήκος πάνω από το γόνατο — αντιστοιχεί στο νούμερο.', ru: 'Средняя посадка, длина выше колена — соответствует размеру.' },
  leggings: { en: 'High rise, second-skin fit with firm support — true to size; size up for a softer hold.', el: 'Ψηλόμεσο, εφαρμοστό με σταθερή στήριξη — αντιστοιχεί στο νούμερο· ένα πάνω για πιο απαλή εφαρμογή.', ru: 'Высокая посадка, облегающий крой с хорошей поддержкой — соответствует размеру; на размер больше для мягкой посадки.' },
  tops: { en: 'Close fit that moves with you — true to size.', el: 'Εφαρμοστή γραμμή που κινείται μαζί σας — αντιστοιχεί στο νούμερο.', ru: 'Облегающий крой, не сковывает движений — соответствует размеру.' },
  dresses: { en: 'Skims the body without clinging — true to size. Length 120 cm in size S.', el: 'Αγκαλιάζει το σώμα χωρίς να κολλάει — αντιστοιχεί στο νούμερο. Μήκος 120 εκ. στο S.', ru: 'Свободно облегает фигуру — соответствует размеру. Длина 120 см в размере S.' },
  shoes: { en: 'True to size. If you are between sizes, take the larger one.', el: 'Αντιστοιχεί στο νούμερο. Αν είστε ανάμεσα σε δύο νούμερα, πάρτε το μεγαλύτερο.', ru: 'Соответствует размеру. Если вы между размерами, берите больший.' },
  accessories: { en: 'One size.', el: 'Ένα μέγεθος.', ru: 'Один размер.' },
}

/** The words for one product, or null for a product this file does not know. */
export function detailsFor(
  slug: string,
  department: string | null,
  category: string,
): { material: string; composition: T; fit: T; care: T } | null {
  const entry = PRODUCT_MATERIAL[slug]
  if (!entry) return null
  const [material, composition] = entry
  const fitBase = FIT[category] ?? FIT['t-shirts']
  const model = department === 'women' ? MODEL.women : department === 'men' ? MODEL.men : null
  const wornByModel = model && !['shoes', 'accessories'].includes(category)
  const fit = Object.fromEntries(
    (['en', 'el', 'ru'] as const).map((l) => [l, wornByModel ? `${fitBase[l]} ${model![l]}` : fitBase[l]]),
  ) as T
  return { material, composition: C[composition], fit, care: MATERIALS[material].care }
}

/* --------------------------------------------------------------- summary -- */

/** The one-liners the catalogue started with, shared by a whole category —
 *  replaced by the product's own line below. Any other summary (one the
 *  owner wrote) is left alone. */
export const GENERIC_SUMMARIES = new Set([
  'Above the knee, easy fit',
  'Brushed loopback cotton',
  'Cotton, relaxed fit',
  'Crew neck, French terry',
  'Cushioned, all-day comfort',
  'Everyday essential',
  'Fluid, midi length',
  'Light layer, all year',
  'Organic cotton jersey',
  'Relaxed leg, soft waist',
  'Sculpting, squat-proof',
  'Stretch rib, close fit',
])

const s = (en: string, el: string, ru: string): T => ({ en, el, ru })

/** product slug → its own one-line summary, under the name on its page. */
export const SUMMARY: Record<string, T> = {
  'mens-canvas-tote': s('Heavy canvas, leather handles', 'Βαρύς καμβάς, δερμάτινα χερούλια', 'Плотный канвас, кожаные ручки'),
  'mens-gym-tote': s('Water-repellent, shoe pocket', 'Αδιάβροχη, θήκη για παπούτσια', 'Водоотталкивающая, карман для обуви'),
  'mens-sport-socks-pack': s('Cushioned sole, arch support', 'Ενισχυμένη σόλα, στήριξη καμάρας', 'Мягкая стопа, поддержка свода'),
  'mens-wool-socks': s('Merino blend, keeps feet dry', 'Μείγμα merino, κρατά τα πόδια στεγνά', 'Меринос, ноги остаются сухими'),
  'mens-boxy-hoodie': s('Cropped and boxy, brushed cotton', 'Κοντό και φαρδύ, χνουδωτό βαμβάκι', 'Укороченное, свободное, хлопок с начёсом'),
  'mens-tech-fleece-hoodie': s('Double-knit, zip pockets', 'Διπλή πλέξη, τσέπες με φερμουάρ', 'Двойной трикотаж, карманы на молнии'),
  'mens-washed-hoodie': s('Garment-washed, lived-in softness', 'Πλυμένο, απαλό σαν φορεμένο', 'Стираный эффект, мягкое как любимое'),
  'mens-zip-hoodie': s('Full zip, fleece-backed', 'Ολόσωμο φερμουάρ, φλις', 'На молнии, флис'),
  'mens-coach-jacket': s('Recycled nylon, snap front', 'Ανακυκλωμένο νάιλον, κουμπιά πίεσης', 'Переработанный нейлон, на кнопках'),
  'mens-denim-jacket': s('13.5 oz rigid denim', 'Άκαμπτο τζιν 13,5 oz', 'Жёсткий деним 13,5 унций'),
  'mens-overshirt-jacket': s('Wool-blend, two chest pockets', 'Μείγμα μαλλιού, δύο τσέπες στο στήθος', 'Шерсть, два нагрудных кармана'),
  'mens-quilted-jacket': s('Quilted, recycled padding', 'Καπιτονέ, ανακυκλωμένη γέμιση', 'Стёганая, переработанный утеплитель'),
  'mens-denim-shirt': s('Washed chambray, two pockets', 'Πλυμένο σαμπρέ, δύο τσέπες', 'Стираное шамбре, два кармана'),
  'mens-flannel-overshirt': s('Heavy brushed flannel', 'Βαριά βουρτσισμένη φανέλα', 'Плотная фланель с начёсом'),
  'mens-linen-camp-shirt': s('Pure linen, camp collar', 'Καθαρό λινό, ανοιχτός γιακάς', 'Чистый лён, отложной воротник'),
  'mens-oxford-shirt': s('Cotton Oxford, button-down collar', 'Βαμβακερό Oxford, γιακάς με κουμπιά', 'Хлопковый оксфорд, воротник на пуговицах'),
  'mens-poplin-shirt': s('Crisp cotton poplin', 'Τραγανό βαμβακερό ποπλίνα', 'Плотный хлопковый поплин'),
  'mens-canvas-sneaker': s('Cotton canvas, vulcanised sole', 'Βαμβακερός καμβάς, βουλκανισμένη σόλα', 'Канвас, вулканизированная подошва'),
  'mens-retro-runner': s('Suede and mesh, cushioned', 'Καστόρι και δίχτυ, μαλακή σόλα', 'Замша и сетка, амортизация'),
  'mens-cargo-short': s('Cotton twill, six pockets', 'Βαμβακερό twill, έξι τσέπες', 'Хлопковый твил, шесть карманов'),
  'mens-linen-short': s('Linen-cotton, drawstring waist', 'Λινό-βαμβάκι, κορδόνι στη μέση', 'Лён с хлопком, шнурок на поясе'),
  'mens-sweat-short': s('Fleece-backed, zip pocket', 'Φλις, τσέπη με φερμουάρ', 'Флис, карман на молнии'),
  'mens-swim-short': s('Quick-dry, recycled fabric', 'Στεγνώνει γρήγορα, ανακυκλωμένο ύφασμα', 'Быстросохнущие, переработанная ткань'),
  'mens-classic-crew': s('Brushed cotton, ribbed trims', 'Χνουδωτό βαμβάκι, ριμπ τελειώματα', 'Хлопок с начёсом, рибана'),
  'mens-half-zip': s('Fleece, half zip, stand collar', 'Φλις, μισό φερμουάρ, όρθιος γιακάς', 'Флис, молния, воротник-стойка'),
  'mens-heavy-crew': s('400 gsm, boxy fit', '400 gsm, φαρδιά γραμμή', '400 г/м², свободный крой'),
  'mens-raglan-crew': s('Raglan sleeves, soft loopback', 'Ρεγκλάν μανίκια, απαλό βαμβάκι', 'Рукава реглан, мягкий хлопок'),
  'mens-waffle-crew': s('Waffle knit, relaxed fit', 'Πλέξη waffle, άνετη γραμμή', 'Вафельная вязка, свободный крой'),
  'mens-essential-crew-tee': s('Organic cotton, everyday weight', 'Οργανικό βαμβάκι, για κάθε μέρα', 'Органический хлопок, на каждый день'),
  'mens-garment-dyed-tee': s('Garment-dyed, 240 gsm', 'Βαμμένο μετά τη ραφή, 240 gsm', 'Окрашена после пошива, 240 г/м²'),
  'mens-heavyweight-pocket-tee': s('240 gsm, chest pocket', '240 gsm, τσέπη στο στήθος', '240 г/м², нагрудный карман'),
  'mens-longline-tee': s('Longer length, curved hem', 'Μακρύτερο, στρογγυλεμένο τελείωμα', 'Удлинённая, закруглённый низ'),
  'mens-cargo-trouser': s('Relaxed cargo, cotton twill', 'Άνετο cargo, βαμβακερό twill', 'Свободные карго, хлопковый твил'),
  'mens-chino': s('Straight leg, stretch twill', 'Ίσιο πόδι, ελαστικό twill', 'Прямые, твил со стрейчем'),
  'mens-jogger': s('Fleece-backed, tapered leg', 'Φλις, στενεύει στον αστράγαλο', 'Флис, зауженные к низу'),
  'mens-linen-trouser': s('Pure linen, drawstring waist', 'Καθαρό λινό, κορδόνι στη μέση', 'Чистый лён, шнурок на поясе'),

  'womens-crew-socks': s('Ribbed, combed cotton', 'Ριμπ, χτενισμένο βαμβάκι', 'Рубчик, чёсаный хлопок'),
  'womens-gym-tote': s('Roomy canvas, zip top', 'Ευρύχωρη από καμβά, με φερμουάρ', 'Вместительная, канвас, на молнии'),
  'womens-mini-tote': s('Small canvas, long handles', 'Μικρή από καμβά, μακριά χερούλια', 'Мини, канвас, длинные ручки'),
  'womens-yoga-socks': s('Silicone grip sole', 'Αντιολισθητική σόλα σιλικόνης', 'Силиконовая нескользящая подошва'),
  'womens-linen-dress': s('Pure linen, midi length', 'Καθαρό λινό, μήκος midi', 'Чистый лён, длина миди'),
  'womens-rib-midi-dress': s('Stretch rib, midi length', 'Ελαστικό ριμπ, μήκος midi', 'Эластичный рубчик, длина миди'),
  'womens-satin-dress': s('Satin, cowl neck', 'Σατέν, ντραπέ λαιμόκοψη', 'Атлас, воротник-хомут'),
  'womens-shirt-dress': s('Cotton poplin, tie waist', 'Βαμβακερό ποπλίνα, ζώνη στη μέση', 'Хлопковый поплин, пояс'),
  'womens-fleece-hoodie': s('Sherpa-lined, extra warm', 'Φόδρα sherpa, πολύ ζεστό', 'Подкладка шерпа, очень тёплое'),
  'womens-oversized-hoodie': s('Oversized, brushed cotton', 'Oversized, χνουδωτό βαμβάκι', 'Оверсайз, хлопок с начёсом'),
  'womens-washed-hoodie': s('Washed, relaxed and soft', 'Πλυμένο, άνετο και απαλό', 'Стираное, свободное, мягкое'),
  'womens-zip-hoodie': s('Cropped, full zip', 'Κοντό, ολόσωμο φερμουάρ', 'Укороченное, на молнии'),
  'womens-cropped-denim-jacket': s('Cropped, rigid denim', 'Κοντό, άκαμπτο τζιν', 'Укороченная, жёсткий деним'),
  'womens-puffer-vest': s('Quilted, recycled padding', 'Καπιτονέ, ανακυκλωμένη γέμιση', 'Стёганая, переработанный утеплитель'),
  'womens-trench-jacket': s('Short trench, water-repellent', 'Κοντή καπαρντίνα, αδιάβροχη', 'Короткий тренч, водоотталкивающий'),
  'womens-utility-jacket': s('Cotton twill, utility pockets', 'Βαμβακερό twill, πρακτικές τσέπες', 'Хлопковый твил, накладные карманы'),
  'womens-7-8-legging': s('7/8 length, sculpting', 'Μήκος 7/8, σμιλεύει', 'Длина 7/8, моделирующие'),
  'womens-flare-legging': s('Flared leg, high rise', 'Καμπάνα, ψηλόμεσο', 'Клёш, высокая посадка'),
  'womens-pocket-legging': s('Side pockets, squat-proof', 'Πλαϊνές τσέπες, αδιαφανές', 'Боковые карманы, непрозрачные'),
  'womens-seamless-legging': s('Seamless rib, soft hold', 'Ριμπ χωρίς ραφές, απαλή στήριξη', 'Бесшовный рубчик, мягкая поддержка'),
  'womens-ballet-sneaker': s('Leather, ballet-flat shape', 'Δέρμα, σχήμα μπαλαρίνας', 'Кожа, силуэт балетки'),
  'womens-trail-runner': s('Grippy outsole, cushioned', 'Σόλα με πρόσφυση, μαλακή', 'Цепкая подошва, амортизация'),
  'womens-biker-short': s('Sculpting, high rise', 'Σμιλεύει, ψηλόμεσο', 'Моделирующие, высокая посадка'),
  'womens-denim-short': s('Mom fit, stretch denim', 'Mom fit, ελαστικό τζιν', 'Мом-фит, эластичный деним'),
  'womens-linen-short': s('Paperbag waist, linen blend', 'Μέση paperbag, μείγμα λινού', 'Пояс «пейпербэг», лён с хлопком'),
  'womens-running-short': s('Lightweight, built-in brief', 'Ελαφρύ, ενσωματωμένο εσώρουχο', 'Лёгкие, встроенные трусы'),
  'womens-sweat-short': s('Fleece-backed, relaxed', 'Φλις, άνετη γραμμή', 'Флис, свободные'),
  'womens-boat-neck-sweat': s('Boat neck, brushed cotton', 'Λαιμόκοψη βάρκα, χνουδωτό βαμβάκι', 'Вырез «лодочка», хлопок с начёсом'),
  'womens-crew-sweat': s('Relaxed crew, brushed cotton', 'Άνετο, χνουδωτό βαμβάκι', 'Свободный, хлопок с начёсом'),
  'womens-cropped-sweat': s('Cropped, boxy fit', 'Κοντό, φαρδιά γραμμή', 'Укороченный, свободный крой'),
  'womens-half-zip-sweat': s('Fleece, half zip', 'Φλις, μισό φερμουάρ', 'Флис, молния до середины'),
  'womens-varsity-sweat': s('Varsity crew, brushed cotton', 'Varsity, χνουδωτό βαμβάκι', 'В стиле варсити, хлопок с начёсом'),
  'womens-baby-tee': s('Fitted, stretch rib', 'Εφαρμοστό, ελαστικό ριμπ', 'Облегающая, эластичный рубчик'),
  'womens-boyfriend-tee': s('Relaxed boyfriend fit', 'Άνετη γραμμή boyfriend', 'Свободный крой бойфренд'),
  'womens-cropped-tee': s('Cropped, 240 gsm', 'Κοντό, 240 gsm', 'Укороченная, 240 г/м²'),
  'womens-oversized-tee': s('Oversized, heavyweight cotton', 'Oversized, βαρύ βαμβάκι', 'Оверсайз, плотный хлопок'),
  'womens-stripe-tee': s('Breton stripe, organic cotton', 'Ριγέ Breton, οργανικό βαμβάκι', 'Бретонская полоска, органический хлопок'),
  'womens-long-sleeve-top': s('Long sleeve, stretch rib', 'Μακρυμάνικο, ελαστικό ριμπ', 'Длинный рукав, рубчик'),
  'womens-racer-tank': s('Racer back, seamless', 'Πλάτη racer, χωρίς ραφές', 'Спина-борцовка, бесшовная'),
  'womens-sports-bra': s('Medium support, sculpting', 'Μέτρια στήριξη, σμιλεύει', 'Средняя поддержка, моделирует'),
  'womens-square-neck-top': s('Square neck, stretch rib', 'Τετράγωνη λαιμόκοψη, ριμπ', 'Квадратный вырез, рубчик'),
  'womens-cargo-trouser': s('Parachute nylon, toggle hems', 'Νάιλον parachute, κορδόνια στο τελείωμα', 'Парашютный нейлон, кулиски внизу'),
  'womens-jogger': s('Fleece-backed, relaxed', 'Φλις, άνετη γραμμή', 'Флис, свободные'),
  'womens-linen-trouser': s('Pure linen, pull-on', 'Καθαρό λινό, με λάστιχο', 'Чистый лён, на резинке'),
  'womens-tailored-trouser': s('Tailored, wool-blend', 'Ραφτό, μείγμα μαλλιού', 'Классический крой, шерсть'),
  'womens-wide-leg-trouser': s('Wide leg, cotton twill', 'Φαρδύ πόδι, βαμβακερό twill', 'Широкие, хлопковый твил'),
}
