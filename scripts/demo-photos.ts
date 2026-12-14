/* ============================================================================
 * DEMO PHOTOGRAPHY — real photos for showing the shop before the client's
 * own product photography arrives.
 *
 * Every photo here is from Unsplash (unsplash.com) under the Unsplash
 * License: free to use, commercially too, no permission or credit needed.
 * Only free photos are listed — never "Unsplash+". The images are not copied
 * into the project; the browser loads them from Unsplash's own image server,
 * which is how Unsplash asks for its photos to be used.
 *
 * Each product's colours are matched to photos of that garment in that
 * colour, by what the photo shows. A colour with no matching photo keeps its
 * drawing; a product with no match at all keeps its drawings.
 *
 * TAKING THEM OUT, when the client's photos arrive:
 *     set DEMO_PHOTOS=off (in .env.local, or in Render → Environment) and
 *     restart — every one of these is removed; nothing else is touched.
 * Or just link the client's photos to the colours in Admin → Products →
 * Photos: a colour that has its own photos stops showing these.
 * ========================================================================== */

/** The address every demo photo starts with — how they are recognised. */
export const DEMO_PHOTO_PREFIX = 'https://images.unsplash.com/photo-'

/** Portrait 3:4, cropped by Unsplash's image server, sharp enough to zoom. */
export function demoPhotoUrl(id: string): string {
  return `${DEMO_PHOTO_PREFIX}${id}?auto=format&fit=crop&crop=entropy&w=1200&h=1600&q=75`
}

export function demoPhotosEnabled(): boolean {
  const v = (process.env.DEMO_PHOTOS ?? '').trim().toLowerCase()
  return !(v === 'off' || v === '0' || v === 'false' || v === 'no')
}

/** product slug → English colour name → Unsplash photo ids, first one first. */
export const DEMO_PHOTOS: Record<string, Record<string, string[]>> = {
  /* ------------------------------------------------------------- men -- */
  'mens-canvas-tote': {
    Black: ['1572196284554-4e321b0e7e0b'],
    Sand: ['1544816155-12df9643f363', '1684303046791-12f5e66da6aa'],
  },
  'mens-sport-socks-pack': {
    White: ['1773837463640-e615246f7fa4', '1597922316499-ef22f35e0953'],
    Black: ['1695709485973-a831894efdd1'],
  },
  'mens-wool-socks': {
    Charcoal: ['1613151848917-80e67f421fff', '1496389164152-053867affa71'],
    Forest: ['1640026199235-c24aa417b552'],
  },
  'mens-boxy-hoodie': {
    Rust: ['1578768079052-aa76e52ff62e'],
  },
  'mens-tech-fleece-hoodie': {
    Charcoal: ['1677538537484-324385aff147', '1637185766875-b64f2c6fff57'],
  },
  'mens-washed-hoodie': {
    Stone: ['1564557287817-3785e38ec1f5'],
  },
  'mens-zip-hoodie': {
    Black: ['1579572331145-5e53b299c64e', '1610582144787-eda2e6f293b4'],
    'Grey melange': ['1556821840-3a63f95609a7'],
  },
  'mens-coach-jacket': {
    Black: ['1614031679232-0dae776a72ee', '1622567893612-a5345baa5c9a'],
  },
  'mens-denim-jacket': {
    'Washed denim': ['1527016021513-b09758b777bd', '1543076447-215ad9ba6923', '1555583743-991174c11425'],
  },
  'mens-overshirt-jacket': {
    Charcoal: ['1654719796836-62b889d4598d'],
    Chocolate: ['1620228922597-cca58f177310', '1548883354-a3fb8460973f'],
  },
  'mens-quilted-jacket': {
    Black: ['1705514234104-b3cf64c3bf4e'],
  },
  'mens-denim-shirt': {
    'Washed denim': ['1608147152875-b0eb0c53d491', '1580644228275-2b826dbec5bf'],
  },
  'mens-flannel-overshirt': {
    Burgundy: ['1782227286076-4f5153a8cdac', '1760124128502-66d9ceaa418b'],
    Forest: ['1782227282777-31e421d02eaf'],
  },
  'mens-linen-camp-shirt': {
    Olive: ['1774104363794-446a3a7e3812'],
    Sand: ['1776838103951-993ff1ffc916'],
  },
  'mens-oxford-shirt': {
    'Sky blue': ['1602810316693-3667c854239a', '1620012253295-c15cc3e65df4', '1740711152088-88a009e877bb'],
    White: ['1602810318383-e386cc2a3ccf', '1603252109612-24fa03d145c8'],
  },
  'mens-poplin-shirt': {
    Navy: ['1758600588319-fa4097ee5208'],
    White: ['1602810316498-ab67cf68c8e1', '1621072156002-e2fccdc0b176'],
  },
  'mens-canvas-sneaker': {
    White: ['1544441892-794166f1e3be', '1774376455241-c5a1be6fa1d0'],
  },
  'mens-court-leather-sneaker': {
    White: ['1608231387042-66d1773070a5', '1785009736928-be36e6473fec'],
  },
  'mens-retro-runner': {
    Bone: ['1746206673199-5b75dcec1018', '1560769629-975ec94e6a86'],
  },
  'mens-suede-chelsea-boot': {
    Black: ['1788478963160-1c38139e2932', '1534233812932-59b8fa1b780c'],
    Tobacco: ['1777987601423-f350ac29b3e9', '1788478963164-a2eb8fabc3bc', '1777987601677-3059be0e1388'],
  },
  'mens-cargo-short': {
    Olive: ['1621496503717-095a410e1566'],
  },
  'mens-sweat-short': {
    Black: ['1785355064366-68a094d13651', '1591741543032-bf439b4fd46c'],
  },
  'mens-swim-short': {
    Navy: ['1617951907145-53f6eb87a3a3'],
    Terracotta: ['1640943136566-3edeb13e3d3b'],
  },
  'mens-classic-crew': {
    Navy: ['1614975059251-992f11792b9f'],
  },
  'mens-heavy-crew': {
    Black: ['1769636929354-59165ba73c7e', '1618354691229-88d47f285158', '1790802924676-1bd5ff3798c2'],
    Bone: ['1620799140408-edc6dcb6d633'],
  },
  'mens-essential-crew-tee': {
    White: ['1521572163474-6864f9cf17ab', '1581655353564-df123a1eb820', '1574180566232-aaad1b5b8450'],
  },
  'mens-garment-dyed-tee': {
    Rust: ['1575737132307-1fad104f1f67'],
    Sage: ['1759572095329-1dcf9522762b', '1523381294911-8d3cead13475'],
  },
  'mens-heavyweight-pocket-tee': {
    Black: ['1618453292459-53424b66bb6a', '1618354691373-d851c5c3a990'],
    Bone: ['1622445275463-afa2ab738c34', '1620799139652-715e4d5b232d'],
  },
  'mens-longline-tee': {
    Charcoal: ['1610502778270-c5c6f4c7d575'],
  },
  'mens-cargo-trouser': {
    Black: ['1584865288642-42078afe6942'],
  },
  'mens-chino': {
    Sand: ['1623200693945-ec1e9991039a', '1473966968600-fa801b869a1a'],
  },
  'mens-linen-trouser': {
    Bone: ['1661099508870-5f959f1e151a'],
  },

  /* ----------------------------------------------------------- women -- */
  'womens-crew-socks': {
    White: ['1589895869111-cab6bf8354c8', '1773837463666-b40e0290c341'],
  },
  'womens-gym-tote': {
    Chocolate: ['1535981444082-2a5dc0548ef3'],
  },
  'womens-mini-tote': {
    Cream: ['1548863227-3af567fc3b27', '1630381260512-e3fe55c11973', '1574365569389-a10d488ca3fb'],
    Black: ['1578237493287-8d4d2b03591a'],
  },
  'womens-linen-dress': {
    White: ['1766365350371-655edd36e7b8', '1617551307538-c9cdb9d71289', '1766365350485-72904d0529a7'],
  },
  'womens-rib-midi-dress': {
    Black: ['1568251188392-ae32f898cb3b', '1554412933-514a83d2f3c8'],
  },
  'womens-satin-dress': {
    Burgundy: ['1568252542512-9fe8fe9c87bb', '1595777457583-95e059d581b8', '1612336307429-8a898d10e223'],
  },
  'womens-zip-hoodie': {
    Black: ['1647797819874-f51a8a8fc5c0'],
    Blush: ['1565693413579-8ff3fdc1b03b'],
  },
  'womens-cropped-denim-jacket': {
    'Washed denim': ['1577660002965-04865592fc60', '1772985451338-6bbc32aeedf1'],
  },
  'womens-trench-jacket': {
    Sand: ['1648066380643-675d30c3cd17', '1633821879282-0c4e91f96232'],
  },
  'womens-utility-jacket': {
    Olive: ['1589591990984-68a20755020d'],
  },
  'womens-7-8-legging': {
    Black: ['1789110853605-a40828573cda', '1784924176793-7fe9f8cd96e7'],
  },
  'womens-flare-legging': {
    Black: ['1626026397008-3316047db4fc', '1789111161057-90c5ce12dc21'],
    Charcoal: ['1600696491085-19dbbeb4f8c1'],
  },
  'womens-pocket-legging': {
    Navy: ['1768929096134-f45af7839e83', '1541694458248-5aa2101c77df'],
  },
  'womens-seamless-legging': {
    Lilac: ['1594730036615-a0f77497536f', '1606903037631-f09fd0bd74b4'],
  },
  'womens-ballet-sneaker': {
    Blush: ['1595950653106-6c9ebd614d3a'],
  },
  'womens-leather-slide': {
    Black: ['1596523027665-9da35ced2388', '1628375385879-1af64230c2e1'],
    Cognac: ['1603487742131-4160ec999306', '1627388484741-74dcc56ec343'],
  },
  'womens-platform-court-sneaker': {
    White: ['1766869058368-211afc0d6ed7', '1786176951085-06f2c3903145'],
  },
  'womens-biker-short': {
    Black: ['1594381898411-846e7d193883', '1595078475328-1ab05d0a6a0e'],
  },
  'womens-denim-short': {
    'Washed denim': ['1521567097888-2c5fc40a8660', '1617922001439-4a2e6562f328'],
  },
  'womens-sweat-short': {
    Lilac: ['1762744826900-ff6cdf807d79'],
  },
  'womens-boat-neck-sweat': {
    Lilac: ['1781935108662-9299bfb751bb'],
  },
  'womens-crew-sweat': {
    Cream: ['1728507523243-625ed7c61308', '1766056278792-d5b15656b7e8'],
    'Grey melange': ['1606081430924-b6480765d470'],
  },
  'womens-cropped-sweat': {
    Black: ['1576558345433-58e777a5e423', '1769636929388-99eff95d3bf1'],
  },
  'womens-baby-tee': {
    White: ['1622445270936-5dcb604970e7', '1778671394516-8270eac13c42'],
  },
  'womens-boyfriend-tee': {
    Bone: ['1722310752951-4d459d28c678', '1618677603286-0ec56cb6e1b5'],
  },
  'womens-sports-bra': {
    Black: ['1706029831374-e236f69cbe8b', '1584863495140-a320b13a11a8'],
  },
  'womens-racer-tank': {
    White: ['1620158594607-1fc7e23f376e', '1612310480700-e64c5c42dae7'],
  },
  'womens-cargo-trouser': {
    Stone: ['1789110853303-b90571472139'],
  },
  'womens-jogger': {
    Blush: ['1594633312681-425c7b97ccd1'],
  },
  'womens-linen-trouser': {
    White: ['1746729769934-c62c0b54bd25'],
  },
  'womens-tailored-trouser': {
    Charcoal: ['1602573991155-21f0143bb45c'],
  },
  'womens-wide-leg-trouser': {
    Black: ['1789110519554-bdca2e4549e5', '1772987353018-2e46b564e697'],
  },
}
